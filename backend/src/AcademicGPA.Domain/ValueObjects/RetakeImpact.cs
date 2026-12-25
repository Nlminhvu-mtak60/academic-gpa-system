using System;

namespace AcademicGPA.Domain.ValueObjects;

/// <summary>
/// Cumulative GPA after retaking one course and reaching a target score, compared with the current GPA.
/// </summary>
public record RetakeImpact(
    Guid CourseId,
    string CourseCode,
    string CourseName,
    int Credits,
    decimal CurrentScore,
    string? CurrentLetterGrade,
    bool IsFailed,
    decimal NewGpa10,
    decimal Gpa10Gain,
    decimal NewGpa4,
    decimal Gpa4Gain
);
