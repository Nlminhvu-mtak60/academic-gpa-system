using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Domain.Interfaces;
using AcademicGPA.Infrastructure.Persistence;
using AcademicGPA.Infrastructure.Persistence.Repositories;
using AcademicGPA.Infrastructure.Services;
using AcademicGPA.Infrastructure.Services.TranscriptImport;
using AcademicGPA.Infrastructure.Services.TranscriptImport.Parsers;
using AcademicGPA.Application.Features.TranscriptImport.Interfaces;
using AcademicGPA.Infrastructure.AI.Gemini;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace AcademicGPA.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        // Register DB Context (supports SQL Server for local dev, PostgreSQL / Render for production)
        var rawConnectionString = Environment.GetEnvironmentVariable("DATABASE_URL")
            ?? configuration.GetConnectionString("DefaultConnection") 
            ?? "Host=localhost;Port=5432;Database=AcademicGPA;Username=postgres;Password=postgres";

        if (IsSqlServer(rawConnectionString))
        {
            services.AddDbContext<ApplicationDbContext>(options =>
                options.UseSqlServer(rawConnectionString, b =>
                {
                    b.MigrationsAssembly(typeof(ApplicationDbContext).Assembly.FullName);
                    b.EnableRetryOnFailure(10, TimeSpan.FromSeconds(5), null);
                }));
        }
        else
        {
            var connectionString = ParsePostgresUri(rawConnectionString);

            services.AddDbContext<ApplicationDbContext>(options =>
                options.UseNpgsql(connectionString, b =>
                {
                    b.MigrationsAssembly(typeof(ApplicationDbContext).Assembly.FullName);
                    b.EnableRetryOnFailure(
                        maxRetryCount: 10,
                        maxRetryDelay: TimeSpan.FromSeconds(5),
                        errorCodesToAdd: null);
                }));
        }

        services.AddScoped<IApplicationDbContext>(provider => provider.GetRequiredService<ApplicationDbContext>());
        services.AddScoped<IUnitOfWork, UnitOfWork>();

        // Register HttpContext Accessor
        services.AddHttpContextAccessor();

        // Register Core Services
        services.AddScoped<IJwtService, JwtService>();
        services.AddScoped<IPasswordHasher, PasswordHasher>();
        services.AddSingleton<IPasswordResetTokenService, PasswordResetTokenService>();
        services.AddSingleton<IAvatarStorage, AvatarStorage>();
        services.AddHostedService<DataRetentionService>();
        services.AddHostedService<LeakedPasswordRemediationService>();
        services.AddScoped<IEmailService, EmailService>();
        services.AddScoped<ICurrentUserService, CurrentUserService>();
        services.AddScoped<IGpaCalculator, GpaCalculator>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IStatisticsService, StatisticsService>();

        // Transcript Import Services
        services.AddScoped<IUniversityDetector, UniversityDetectorService>();
        services.AddScoped<ExcelTranscriptImporter>();
        services.AddScoped<ITranscriptImporter>(sp => sp.GetRequiredService<ExcelTranscriptImporter>());
        services.AddHttpClient<IGeminiVisionService, GeminiVisionService>();
        services.AddScoped<PdfTranscriptImporter>();
        services.AddScoped<ImageOcrTranscriptImporter>();
        services.AddScoped<TextTranscriptImporter>();
        services.AddScoped<IUniversityParser, GenericParser>();
        services.AddScoped<IUniversityParser, BachKhoaParser>();
        services.AddScoped<IExportService, AcademicGPA.Infrastructure.Services.Export.ExportService>();
        
        // Register transcript importers by source type
        services.AddKeyedScoped<ITranscriptImporter>("Excel", (sp, key) => sp.GetRequiredService<ExcelTranscriptImporter>());
        services.AddKeyedScoped<ITranscriptImporter>("Pdf", (sp, key) => sp.GetRequiredService<PdfTranscriptImporter>());
        services.AddKeyedScoped<ITranscriptImporter>("ImageOcr", (sp, key) => sp.GetRequiredService<ImageOcrTranscriptImporter>());
        services.AddKeyedScoped<ITranscriptImporter>("Text", (sp, key) => sp.GetRequiredService<TextTranscriptImporter>());

        services.AddScoped<IPredictionService, PredictionService>();
        services.AddScoped<IGoalPlannerService, GoalPlannerService>();
        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<IUserSettingsService, UserSettingsService>();
        services.AddScoped<IAdminService, AdminService>();

        // Register HttpClient for Google Auth API Calls
        services.AddHttpClient<IGoogleAuthService, GoogleAuthService>();

        // Register HttpClient for AI Advisor Service
        services.AddHttpClient<IAiAdvisorServiceClient, AiAdvisorServiceClient>((sp, client) =>
        {
            var config = sp.GetRequiredService<IConfiguration>();
            var baseUrl = config["AiService:BaseUrl"] ?? "http://localhost:8000";
            var apiKey = config["AiService:ApiKey"] ?? "SuperSecretAiAdvisorApiKey123!";
            
            client.BaseAddress = new Uri(baseUrl);
            client.DefaultRequestHeaders.Add("X-API-Key", apiKey);
            // The AI service caps its own LLM time budget and then falls back to the rule engine
            client.Timeout = TimeSpan.FromSeconds(int.TryParse(config["AiService:TimeoutSeconds"], out var timeout) ? timeout : 75);
        });

        return services;
    }

    private static string ParsePostgresUri(string connectionString)
    {
        if (connectionString.StartsWith("postgres://") || connectionString.StartsWith("postgresql://"))
        {
            var uri = new Uri(connectionString);
            var userInfo = uri.UserInfo.Split(':');
            var username = userInfo[0];
            var password = userInfo.Length > 1 ? userInfo[1] : string.Empty;
            var host = uri.Host;
            var port = uri.Port == -1 ? 5432 : uri.Port;
            var database = uri.AbsolutePath.TrimStart('/');

            // Format into Npgsql-compatible connection string with SSL requirements and connection pooling resilience
            return $"Host={host};Port={port};Database={database};Username={username};Password={password};SSL Mode=Require;Trust Server Certificate=true;KeepAlive=15;Timeout=15;CommandTimeout=30;Pooling=true;MinPoolSize=0;MaxPoolSize=20;Connection Lifetime=120;Connection Idle Lifetime=10;";
        }

        if (!connectionString.Contains("KeepAlive", StringComparison.OrdinalIgnoreCase))
        {
            connectionString += ";KeepAlive=15;Timeout=15;CommandTimeout=30;Pooling=true;MinPoolSize=0;MaxPoolSize=20;Connection Lifetime=120;Connection Idle Lifetime=10;";
        }

        return connectionString;
    }

    private static bool IsSqlServer(string connectionString)
    {
        return connectionString.Contains("Server=", StringComparison.OrdinalIgnoreCase)
            || connectionString.Contains("Data Source=", StringComparison.OrdinalIgnoreCase)
            || connectionString.Contains("Trusted_Connection", StringComparison.OrdinalIgnoreCase);
    }
}
