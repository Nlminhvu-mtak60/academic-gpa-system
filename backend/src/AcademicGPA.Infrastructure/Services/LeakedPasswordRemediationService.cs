using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace AcademicGPA.Infrastructure.Services;

/// <summary>
/// Earlier builds reset every account to the publicly known password "Admin@123456" on startup.
/// Outside Development this job replaces any password that still matches it with a random one and ends all sessions;
/// users recover through "forgot password" (email) or Google sign-in. The configured SeedAdmin account gets
/// SeedAdmin:Password instead so the operator is not locked out.
/// </summary>
public class LeakedPasswordRemediationService : BackgroundService
{
    private static readonly string[] LeakedPasswords = { "Admin@123456" };

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly IHostEnvironment _environment;
    private readonly ILogger<LeakedPasswordRemediationService> _logger;

    public LeakedPasswordRemediationService(
        IServiceScopeFactory scopeFactory,
        IConfiguration configuration,
        IHostEnvironment environment,
        ILogger<LeakedPasswordRemediationService> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _environment = environment;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (_environment.IsDevelopment())
        {
            return;
        }

        try
        {
            using var scope = _scopeFactory.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();

            var seedEmail = _configuration["SeedAdmin:Email"]?.Trim().ToLowerInvariant();
            var seedPassword = _configuration["SeedAdmin:Password"];
            var remediated = 0;

            var users = await context.Users.IgnoreQueryFilters().Include(u => u.RefreshTokens).ToListAsync(stoppingToken);
            foreach (var user in users)
            {
                stoppingToken.ThrowIfCancellationRequested();
                if (!LeakedPasswords.Any(p => SafeVerify(hasher, p, user.PasswordHash)))
                {
                    continue;
                }

                var isSeedAdmin = !string.IsNullOrWhiteSpace(seedPassword) && user.Email.ToLowerInvariant() == seedEmail
                    && !LeakedPasswords.Contains(seedPassword);
                user.PasswordHash = hasher.HashPassword(isSeedAdmin ? seedPassword! : Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N"));
                user.UpdatedAt = DateTime.UtcNow;
                foreach (var token in user.RefreshTokens.Where(t => t.IsActive))
                {
                    token.RevokedAt = DateTime.UtcNow;
                }

                context.UserActivityLogs.Add(new Domain.Entities.UserActivityLog
                {
                    UserId = user.Id,
                    Activity = "Leaked default password invalidated",
                    IpAddress = "system"
                });
                remediated++;
            }

            await context.SaveChangesAsync(stoppingToken);
            if (remediated > 0)
            {
                _logger.LogWarning("Invalidated {Count} account password(s) that still used a publicly known default.", remediated);
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "Leaked password remediation failed.");
        }
    }

    private static bool SafeVerify(IPasswordHasher hasher, string password, string hash)
    {
        try
        {
            return !string.IsNullOrEmpty(hash) && hasher.VerifyPassword(password, hash);
        }
        catch
        {
            return false;
        }
    }
}
