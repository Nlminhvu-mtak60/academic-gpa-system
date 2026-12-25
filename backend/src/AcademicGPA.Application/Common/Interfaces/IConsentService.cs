namespace AcademicGPA.Application.Common.Interfaces;

/// <summary>
/// Records and checks data processing consent. Each decision is kept as a timestamped entry
/// (with IP address) in the user activity log, which serves as proof of consent.
/// </summary>
public interface IConsentService
{
    Task RecordAsync(Guid userId, string consentType, bool granted, string ipAddress, CancellationToken cancellationToken);

    /// <summary>True when the latest decision for the type is a grant of its current version.</summary>
    Task<bool> HasConsentAsync(Guid userId, string consentType, CancellationToken cancellationToken);

    /// <summary>Throws <see cref="Exceptions.ConsentRequiredException"/> when consent is missing.</summary>
    Task EnsureConsentAsync(Guid userId, string consentType, CancellationToken cancellationToken);

    Task<IReadOnlyList<ConsentStatus>> GetStatusAsync(Guid userId, CancellationToken cancellationToken);
}

public record ConsentStatus(string Type, bool Granted, string? GrantedVersion, string CurrentVersion, DateTime? DecidedAt);
