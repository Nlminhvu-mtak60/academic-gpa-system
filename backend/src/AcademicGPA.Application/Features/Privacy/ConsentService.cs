using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Privacy;

public class ConsentService : IConsentService
{
    private readonly IApplicationDbContext _context;

    public ConsentService(IApplicationDbContext context)
    {
        _context = context;
    }

    public async Task RecordAsync(Guid userId, string consentType, bool granted, string ipAddress, CancellationToken cancellationToken)
    {
        if (!ConsentTypes.IsKnown(consentType))
        {
            throw new ValidationException("type", $"Unknown consent type '{consentType}'.");
        }

        var activity = granted
            ? $"{AuditActivities.ConsentGrantedPrefix}{consentType} v{ConsentTypes.CurrentVersions[consentType]}"
            : $"{AuditActivities.ConsentWithdrawnPrefix}{consentType}";

        _context.UserActivityLogs.Add(new UserActivityLog
        {
            UserId = userId,
            Activity = activity,
            IpAddress = ipAddress.Length > 45 ? ipAddress[..45] : ipAddress,
            Timestamp = DateTime.UtcNow
        });
        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task<bool> HasConsentAsync(Guid userId, string consentType, CancellationToken cancellationToken)
    {
        var status = await GetStatusForTypeAsync(userId, consentType, cancellationToken);
        return status.Granted;
    }

    public async Task EnsureConsentAsync(Guid userId, string consentType, CancellationToken cancellationToken)
    {
        if (!await HasConsentAsync(userId, consentType, cancellationToken))
        {
            throw new ConsentRequiredException(consentType);
        }
    }

    public async Task<IReadOnlyList<ConsentStatus>> GetStatusAsync(Guid userId, CancellationToken cancellationToken)
    {
        var result = new List<ConsentStatus>();
        foreach (var type in ConsentTypes.CurrentVersions.Keys)
        {
            result.Add(await GetStatusForTypeAsync(userId, type, cancellationToken));
        }
        return result;
    }

    private async Task<ConsentStatus> GetStatusForTypeAsync(Guid userId, string consentType, CancellationToken cancellationToken)
    {
        var currentVersion = ConsentTypes.CurrentVersions[consentType];
        var grantedPrefix = $"{AuditActivities.ConsentGrantedPrefix}{consentType} v";
        var withdrawnEntry = $"{AuditActivities.ConsentWithdrawnPrefix}{consentType}";

        var latest = await _context.UserActivityLogs
            .Where(l => l.UserId == userId && (l.Activity.StartsWith(grantedPrefix) || l.Activity == withdrawnEntry))
            .OrderByDescending(l => l.Timestamp)
            .Select(l => new { l.Activity, l.Timestamp })
            .FirstOrDefaultAsync(cancellationToken);

        if (latest == null || latest.Activity == withdrawnEntry)
        {
            return new ConsentStatus(consentType, false, null, currentVersion, latest?.Timestamp);
        }

        var grantedVersion = latest.Activity[grantedPrefix.Length..];
        return new ConsentStatus(consentType, grantedVersion == currentVersion, grantedVersion, currentVersion, latest.Timestamp);
    }
}
