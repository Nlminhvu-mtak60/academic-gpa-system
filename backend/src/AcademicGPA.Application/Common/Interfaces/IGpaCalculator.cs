using System.Collections.Generic;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Domain.ValueObjects;

namespace AcademicGPA.Application.Common.Interfaces;

/// <summary>
/// Core service contract for course and overall GPA calculations.
/// </summary>
public interface IGpaCalculator
{
    /// <summary>
    /// Calculates the weighted course score based on Attendance (10%), Continuous (30%), and Final (60%) component scores.
    /// Applies nearest 0.5 rounding to components first, and standard 1 decimal place rounding to the result.
    /// Returns null if any component is missing.
    /// </summary>
    decimal? CalculateCourseScore(decimal? attendance, decimal? continuous, decimal? final);

    /// <summary>
    /// Calculates the course score with custom component weights (percent, summing to 100).
    /// Components with weight 0 are optional. Returns null if a weighted component is missing.
    /// </summary>
    decimal? CalculateCourseScore(decimal? attendance, decimal? continuous, decimal? final, ScoreWeights weights);

    /// <summary>
    /// Recomputes CourseScore, letter grade, GPA-4 value, classification and pass flag of a score
    /// from its component scores and the course weights (all cleared when a weighted component is missing).
    /// </summary>
    void ApplyCourseResult(Score score, ScoreWeights weights);

    /// <summary>
    /// Maps a raw course score to a GradeResult (e.g. 8.5 -> A, 3.7).
    /// </summary>
    GradeResult MapToGradeResult(decimal courseScore, AcademicGPA.Domain.Entities.GradeScale? gradeScale = null);

    /// <summary>
    /// Calculates the weighted GPA on 10-scale for a collection of courses.
    /// </summary>
    decimal? CalculateGpa10(IEnumerable<Course> courses);

    /// <summary>
    /// Calculates the weighted GPA on 4-scale for a collection of courses.
    /// </summary>
    decimal? CalculateGpa4(IEnumerable<Course> courses);

    /// <summary>
    /// Filters out original attempts if retakes are present, keeping only the highest graded attempt.
    /// </summary>
    IEnumerable<Course> FilterBestAttempts(IEnumerable<Course> courses);

    /// <summary>
    /// Aggregates GPA and credits over academic years, counting imported years/semesters
    /// by their imported totals and detailed courses by best attempt.
    /// </summary>
    GpaAggregate CalculateAggregate(IEnumerable<AcademicYear> academicYears);

    /// <summary>
    /// For every GPA course whose best score is below <paramref name="targetScore"/>, the cumulative GPA
    /// reached by retaking it and scoring the target. Ordered by largest GPA gain first.
    /// </summary>
    IReadOnlyList<RetakeImpact> RankRetakeImpact(IEnumerable<AcademicYear> academicYears, decimal targetScore);
}
