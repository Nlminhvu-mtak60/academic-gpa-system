namespace AcademicGPA.Domain.ValueObjects;

/// <summary>
/// Credit-weighted GPA totals over detailed courses plus historically imported years/semesters.
/// </summary>
public record GpaAggregate(
    decimal? Gpa10,
    decimal? Gpa4,
    int GradedCredits,
    int TotalCredits,
    int PassedCredits,
    int FailedCredits
);
