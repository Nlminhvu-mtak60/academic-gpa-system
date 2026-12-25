using AcademicGPA.Application.Common;
using AcademicGPA.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace AcademicGPA.Infrastructure.Services;

/// <summary>
/// Daily retention job.
/// - System activity log: kept for DataRetention:ActivityLogMonths (default 24, never below the 12 months
///   required by Decree 333/2026/ND-CP), then deleted. Consent records are kept as proof of consent.
/// - Refresh tokens: deleted 30 days after they expire or are revoked.
/// </summary>
public class DataRetentionService : BackgroundService
{
    private const int MinimumActivityLogMonths = 12;

    private readonly IServiceScopeFactory _scopeFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<DataRetentionService> _logger;

    public DataRetentionService(IServiceScopeFactory scopeFactory, IConfiguration configuration, ILogger<DataRetentionService> logger)
    {
        _scopeFactory = scopeFactory;
        _configuration = configuration;
        _logger = logger;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Let startup (migrations, seeding) finish first
        await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);

        using var timer = new PeriodicTimer(TimeSpan.FromDays(1));
        do
        {
            try
            {
                await PurgeAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                _logger.LogError(ex, "Data retention job failed.");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task PurgeAsync(CancellationToken cancellationToken)
    {
        var months = Math.Max(MinimumActivityLogMonths,
            int.TryParse(_configuration["DataRetention:ActivityLogMonths"], out var configured) ? configured : 24);
        var logCutoff = DateTime.UtcNow.AddMonths(-months);
        var tokenCutoff = DateTime.UtcNow.AddDays(-30);

        using var scope = _scopeFactory.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();

        var oldLogs = await context.UserActivityLogs
            .Where(l => l.Timestamp < logCutoff
                && !l.Activity.StartsWith(AuditActivities.ConsentGrantedPrefix)
                && !l.Activity.StartsWith(AuditActivities.ConsentWithdrawnPrefix))
            .ToListAsync(cancellationToken);
        context.UserActivityLogs.RemoveRange(oldLogs);

        var oldTokens = await context.RefreshTokens
            .Where(t => t.ExpiresAt < tokenCutoff || (t.RevokedAt != null && t.RevokedAt < tokenCutoff))
            .ToListAsync(cancellationToken);
        context.RefreshTokens.RemoveRange(oldTokens);

        await context.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Data retention: removed {Logs} activity log entries older than {Months} months and {Tokens} stale sessions.",
            oldLogs.Count, months, oldTokens.Count);
    }
}
