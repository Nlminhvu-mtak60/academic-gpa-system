using System.Text;
using System.Threading.RateLimiting;
using AcademicGPA.API;
using AcademicGPA.API.Middleware;
using Microsoft.AspNetCore.HttpOverrides;
using AcademicGPA.Application;
using AcademicGPA.Infrastructure;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Serilog;

// Enable Npgsql legacy timestamp behavior for seamless DateTime handling in PostgreSQL
AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);

var builder = WebApplication.CreateBuilder(args);

// 1. Configure Serilog logging
Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    // Technical logs are kept 90 days (stated in the privacy policy)
    .WriteTo.File("logs/gpa-api-.log", rollingInterval: RollingInterval.Day, retainedFileCountLimit: 90)
    .CreateLogger();

builder.Host.UseSerilog();

// Local dev: share the Gemini key with the AI service (ai-service/.env); real env vars still take precedence
if (builder.Environment.IsDevelopment() && string.IsNullOrWhiteSpace(builder.Configuration["GEMINI_API_KEY"]))
{
    var aiServiceEnv = Path.GetFullPath(Path.Combine(builder.Environment.ContentRootPath, "..", "..", "..", "ai-service", ".env"));
    if (File.Exists(aiServiceEnv))
    {
        var geminiKey = File.ReadAllLines(aiServiceEnv)
            .Select(line => line.Trim())
            .Where(line => line.StartsWith("GEMINI_API_KEY="))
            .Select(line => line["GEMINI_API_KEY=".Length..].Trim().Trim('"', '\''))
            .FirstOrDefault();

        if (!string.IsNullOrWhiteSpace(geminiKey))
        {
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?> { ["GEMINI_API_KEY"] = geminiKey });
        }
    }
}

// 2. Add System Layers DI
builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

// 3. Configure JWT Authentication
var secret = builder.Configuration["Jwt:Secret"] ?? "SuperSecretKeyEnsure32CharactersLong!";
var issuer = builder.Configuration["Jwt:Issuer"] ?? "gpa-api-server";
var audience = builder.Configuration["Jwt:Audience"] ?? "gpa-client-app";

// Outside Development, refuse to start with a missing, short or publicly known signing secret
if (!builder.Environment.IsDevelopment())
{
    var knownDefaultSecrets = new[]
    {
        "SuperSecretKeyEnsure32CharactersLong!",
        "SuperSecretKeyEnsure32CharactersLongAndSecureForSigning!",
        "PROD_JWT_SECRET_KEY_MUST_BE_REPLACED_WITH_SECURE_VAL_OF_32_CHARS!"
    };
    if (string.IsNullOrWhiteSpace(builder.Configuration["Jwt:Secret"]) || secret.Length < 32 || knownDefaultSecrets.Contains(secret))
    {
        throw new InvalidOperationException("Jwt:Secret must be set to a private value of at least 32 characters outside Development.");
    }
}

builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
    options.SaveToken = true;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
        ValidateIssuer = true,
        ValidIssuer = issuer,
        ValidateAudience = true,
        ValidAudience = audience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero // Set strictly to zero for precise expiration
    };
});

// 4. Configure Authorization Policies
builder.Services.AddAuthorization(options =>
{
    options.AddPolicy("RequireAdmin", policy => policy.RequireRole("Admin"));
    options.AddPolicy("RequireStudent", policy => policy.RequireRole("Student"));
});

// 5. Configure Controllers & CORS
builder.Services.AddControllers();

// Client IP comes from the nearest reverse proxy (Render, Vercel, nginx, Vite); only the last hop is trusted
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;
    options.KnownNetworks.Clear();
    options.KnownProxies.Clear();
});

// Brute-force and cost protection, partitioned by client IP (anonymous) or user id (authenticated)
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json";
        await context.HttpContext.Response.WriteAsync(
            "{\"success\":false,\"data\":null,\"errors\":{\"error\":[\"Too many requests. Please try again later.\"]}}",
            cancellationToken);
    };

    options.AddPolicy(RateLimitPolicies.Auth, httpContext => RateLimitPartition.GetFixedWindowLimiter(
        httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));

    options.AddPolicy(RateLimitPolicies.AiProcessing, httpContext => RateLimitPartition.GetFixedWindowLimiter(
        httpContext.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
            ?? httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(10), QueueLimit = 0 }));
});

// Read CORS origins from env var (comma-separated) or fall back to localhost dev defaults
var corsOrigins = Environment.GetEnvironmentVariable("CORS_ORIGINS")?.Split(",", StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
    ?? new[] { "http://localhost:5173", "https://localhost:5173" };

builder.Services.AddCors(options =>
{
    options.AddPolicy("CorsPolicy", policy =>
    {
        policy.WithOrigins(corsOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
});

// 6. Configure Swagger/OpenAPI
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Academic GPA Management System API",
        Version = "v1",
        Description = "API documentation for the core services."
    });

    // Add JWT Bearer Swagger definition
    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.ApiKey,
        Scheme = "Bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT Bearer token format: Bearer {token}"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

// 7. Add Health Checks
builder.Services.AddHealthChecks()
    .AddDbContextCheck<AcademicGPA.Infrastructure.Persistence.ApplicationDbContext>();

var app = builder.Build();

// 8. Configure HTTP Request Pipeline & Middlewares
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c => c.SwaggerEndpoint("/swagger/v1/swagger.json", "Academic GPA API v1"));
}

app.UseForwardedHeaders();

app.UseMiddleware<ExceptionHandlingMiddleware>();

// Baseline security headers for a JSON API
app.Use(async (context, next) =>
{
    var headers = context.Response.Headers;
    headers["X-Content-Type-Options"] = "nosniff";
    headers["X-Frame-Options"] = "DENY";
    headers["Referrer-Policy"] = "no-referrer";
    headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    if (!context.Request.Path.StartsWithSegments("/swagger"))
    {
        headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'";
    }
    await next();
});

if (!app.Environment.IsDevelopment())
{
    app.UseHsts();
}

app.UseHttpsRedirection();

app.UseCors("CorsPolicy");

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

// Expose Health Check
app.MapHealthChecks("/health");

app.MapControllers();

// 9. Apply Database Migrations on Startup
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var context = services.GetRequiredService<AcademicGPA.Infrastructure.Persistence.ApplicationDbContext>();
        if (context.Database.IsNpgsql())
        {
            context.Database.Migrate();
            Log.Information("PostgreSQL database migrations applied successfully.");
        }
        else
        {
            Log.Information("Using SQL Server provider; skipping Postgres migrations.");

            // The local SQL Server schema has no migrations: add columns introduced after it was created (idempotent)
            context.Database.ExecuteSqlRaw(@"
                IF COL_LENGTH('Courses', 'ExcludeFromGpa') IS NULL
                    ALTER TABLE [Courses] ADD [ExcludeFromGpa] bit NOT NULL CONSTRAINT [DF_Courses_ExcludeFromGpa] DEFAULT 0;
                IF COL_LENGTH('Courses', 'AttendanceWeight') IS NULL
                    ALTER TABLE [Courses] ADD [AttendanceWeight] int NOT NULL CONSTRAINT [DF_Courses_AttendanceWeight] DEFAULT 10;
                IF COL_LENGTH('Courses', 'ContinuousWeight') IS NULL
                    ALTER TABLE [Courses] ADD [ContinuousWeight] int NOT NULL CONSTRAINT [DF_Courses_ContinuousWeight] DEFAULT 30;
                IF COL_LENGTH('Courses', 'FinalWeight') IS NULL
                    ALTER TABLE [Courses] ADD [FinalWeight] int NOT NULL CONSTRAINT [DF_Courses_FinalWeight] DEFAULT 60;
                IF OBJECT_ID('StoredAvatars') IS NULL
                    CREATE TABLE [StoredAvatars] (
                        [FileName] nvarchar(50) NOT NULL CONSTRAINT [PK_StoredAvatars] PRIMARY KEY,
                        [Data] varbinary(max) NOT NULL,
                        [CreatedAt] datetime2 NOT NULL);
                IF COL_LENGTH('Users', 'OnboardingCompletedAt') IS NULL
                BEGIN
                    ALTER TABLE [Users] ADD [OnboardingCompletedAt] datetime2 NULL;
                    -- Existing accounts already know the app: only new sign-ups get the tour
                    EXEC('UPDATE [Users] SET [OnboardingCompletedAt] = SYSUTCDATETIME()');
                END");
        }

        // Seed the first admin only when no admin exists. Credentials come from configuration
        // (SeedAdmin:Email / SeedAdmin:Password); the well-known dev default is allowed in Development only.
        var hasAdmin = context.Users.IgnoreQueryFilters().Any(u => u.Role == AcademicGPA.Domain.Enums.UserRole.Admin);
        if (!hasAdmin)
        {
            var seedEmail = app.Configuration["SeedAdmin:Email"];
            var seedPassword = app.Configuration["SeedAdmin:Password"];
            if (string.IsNullOrWhiteSpace(seedPassword) && app.Environment.IsDevelopment())
            {
                seedEmail = "admin@gpa.domain.com";
                seedPassword = "Admin@123456";
                Log.Warning("Seeding development admin {Email} with the default development password.", seedEmail);
            }

            if (!string.IsNullOrWhiteSpace(seedEmail) && !string.IsNullOrWhiteSpace(seedPassword))
            {
                var hasher = services.GetRequiredService<AcademicGPA.Application.Common.Interfaces.IPasswordHasher>();
                context.Users.Add(new AcademicGPA.Domain.Entities.User
                {
                    Email = seedEmail.Trim().ToLowerInvariant(),
                    PasswordHash = hasher.HashPassword(seedPassword),
                    FirstName = "System",
                    LastName = "Administrator",
                    Role = AcademicGPA.Domain.Enums.UserRole.Admin,
                    IsActive = true,
                    IsEmailVerified = true
                });
                context.SaveChanges();
                Log.Information("Initial admin user {Email} seeded.", seedEmail);
            }
            else
            {
                Log.Warning("No admin account exists. Set SeedAdmin:Email and SeedAdmin:Password to create one.");
            }
        }

        // Avatars used to be linked as /uploads/avatars/{file}, which no proxy forwarded; they are now served by the API
        var legacyAvatarUsers = context.Users.IgnoreQueryFilters()
            .Where(u => u.AvatarUrl != null && u.AvatarUrl.StartsWith("/uploads/avatars/"))
            .ToList();
        foreach (var u in legacyAvatarUsers)
        {
            u.AvatarUrl = AcademicGPA.Application.Common.Interfaces.IAvatarStorage.UrlPrefix + u.AvatarUrl!["/uploads/avatars/".Length..];
        }
        if (legacyAvatarUsers.Count > 0)
        {
            context.SaveChanges();
            Log.Information("Migrated {Count} avatar URL(s) to the API route.", legacyAvatarUsers.Count);
        }

        try
        {
            var repaired = await AcademicGPA.Infrastructure.Persistence.ScoreResultRepair.RunAsync(
                context, services.GetRequiredService<AcademicGPA.Application.Common.Interfaces.IGpaCalculator>());
            if (repaired > 0)
            {
                Log.Information("Repaired the derived result of {Count} score(s).", repaired);
            }
        }
        catch (Exception repairEx)
        {
            Log.Warning(repairEx, "Score result repair skipped.");
        }
    }
    catch (Exception ex)
    {
        Log.Fatal(ex, "An error occurred while migrating/seeding the database.");
        if (!app.Environment.IsDevelopment())
        {
            // Never serve requests on an outdated schema; the host keeps the previous version or restarts this one
            Log.CloseAndFlush();
            throw;
        }
    }
}

var c160Arg = Array.IndexOf(args, "--seed-c160");
if (c160Arg >= 0)
{
    await AcademicGPA.API.Seeding.C160Seeder.RunAsync(app.Services, args[c160Arg + 1]);
    return;
}

app.Run();
