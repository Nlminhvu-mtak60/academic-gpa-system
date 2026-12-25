namespace AcademicGPA.Application.Features.Statistics.DTOs;

/// <summary>
/// DTO representing credit completion progress.
/// </summary>
/// <summary>
/// Completed/Failed/InProgress cover the requested scope (one academic year or the whole program).
/// RemainingCredits and CumulativeCompletedCredits always describe progress towards graduation.
/// </summary>
public record CreditProgressDto(
    int CompletedCredits,
    int FailedCredits,
    int InProgressCredits,
    int TotalRequiredCredits,
    int RemainingCredits,
    int CumulativeCompletedCredits = 0
);
