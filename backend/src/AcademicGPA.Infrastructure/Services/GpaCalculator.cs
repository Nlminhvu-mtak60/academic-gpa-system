using System;
using System.Collections.Generic;
using System.Linq;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Domain.ValueObjects;

namespace AcademicGPA.Infrastructure.Services;

/// <summary>
/// Core implementation of course grade conversions, rounding rules, and GPA aggregation logic.
/// </summary>
public class GpaCalculator : IGpaCalculator
{
    public decimal? CalculateCourseScore(decimal? attendance, decimal? continuous, decimal? final)
        => CalculateCourseScore(attendance, continuous, final, ScoreWeights.Default);

    public decimal? CalculateCourseScore(decimal? attendance, decimal? continuous, decimal? final, ScoreWeights weights)
    {
        // A component is only required when it carries weight
        if ((weights.Attendance > 0 && attendance == null)
            || (weights.Continuous > 0 && continuous == null)
            || (weights.Final > 0 && final == null))
        {
            return null;
        }

        var roundedAttendance = RoundToNearestHalf(attendance ?? 0m);
        var roundedContinuous = RoundToNearestHalf(continuous ?? 0m);
        var roundedFinal = RoundToNearestHalf(final ?? 0m);

        var courseScore = (roundedAttendance * weights.Attendance
            + roundedContinuous * weights.Continuous
            + roundedFinal * weights.Final) / 100m;

        return Math.Round(courseScore, 1, MidpointRounding.AwayFromZero);
    }

    public void ApplyCourseResult(Score score, ScoreWeights weights)
    {
        score.CourseScore = CalculateCourseScore(score.AttendanceScore, score.ContinuousScore, score.FinalExamScore, weights);

        if (score.CourseScore.HasValue)
        {
            var gradeRes = MapToGradeResult(score.CourseScore.Value);
            score.LetterGrade = gradeRes.LetterGrade;
            score.Gpa4Value = gradeRes.Gpa4Value;
            score.AcademicClassification = gradeRes.AcademicClassification;
            score.IsPass = gradeRes.IsPass;
        }
        else
        {
            score.LetterGrade = null;
            score.Gpa4Value = null;
            score.AcademicClassification = null;
            score.IsPass = null;
        }
    }

    public GradeResult MapToGradeResult(decimal courseScore, GradeScale? gradeScale = null)
    {
        if (gradeScale != null && gradeScale.GradeScaleEntries.Any())
        {
            var entry = gradeScale.GradeScaleEntries
                .OrderByDescending(e => e.MinScore)
                .FirstOrDefault(e => courseScore >= e.MinScore && courseScore <= e.MaxScore);
                
            if (entry != null)
            {
                return new GradeResult(entry.LetterGrade, entry.Gpa4Value, entry.Classification, entry.IsPass);
            }
        }

        // Fallback to default logic
        if (courseScore >= 9.0m) return new GradeResult("A+", 4.0m, "Outstanding", true);
        if (courseScore >= 8.5m) return new GradeResult("A", 3.7m, "Excellent", true);
        if (courseScore >= 8.0m) return new GradeResult("B+", 3.5m, "Very Good", true);
        if (courseScore >= 7.0m) return new GradeResult("B", 3.0m, "Good", true);
        if (courseScore >= 6.5m) return new GradeResult("C+", 2.5m, "Average Good", true);
        if (courseScore >= 5.5m) return new GradeResult("C", 2.0m, "Average", true);
        if (courseScore >= 5.0m) return new GradeResult("D+", 1.5m, "Average", true);
        if (courseScore >= 4.0m) return new GradeResult("D", 1.0m, "Weak", true);

        return new GradeResult("F", 0.0m, "Poor", false);
    }

    public decimal? CalculateGpa10(IEnumerable<Course> courses)
    {
        var gradedCourses = courses
            .Where(c => c.CountsTowardGpa)
            .ToList();

        if (gradedCourses.Count == 0)
        {
            return null;
        }

        decimal weightedSum = 0;
        int totalCredits = 0;

        foreach (var course in gradedCourses)
        {
            weightedSum += course.Score!.CourseScore!.Value * course.Credits;
            totalCredits += course.Credits;
        }

        if (totalCredits == 0)
        {
            return null;
        }

        return Math.Round(weightedSum / totalCredits, 2, MidpointRounding.AwayFromZero);
    }

    public decimal? CalculateGpa4(IEnumerable<Course> courses)
    {
        var gradedCourses = courses
            .Where(c => !c.ExcludeFromGpa && c.Score != null && c.Score.Gpa4Value.HasValue)
            .ToList();

        if (gradedCourses.Count == 0)
        {
            return null;
        }

        decimal weightedSum = 0;
        int totalCredits = 0;

        foreach (var course in gradedCourses)
        {
            weightedSum += course.Score!.Gpa4Value!.Value * course.Credits;
            totalCredits += course.Credits;
        }

        if (totalCredits == 0)
        {
            return null;
        }

        return Math.Round(weightedSum / totalCredits, 2, MidpointRounding.AwayFromZero);
    }

    public IEnumerable<Course> FilterBestAttempts(IEnumerable<Course> courses)
    {
        var result = new List<Course>();
        var grouped = courses.GroupBy(c => c.CourseCode.ToUpperInvariant());

        foreach (var group in grouped)
        {
            var best = group
                .OrderByDescending(c => c.Score?.CourseScore ?? -1m)
                .ThenByDescending(c => c.CreatedAt)
                .First();

            result.Add(best);
        }

        return result;
    }

    public GpaAggregate CalculateAggregate(IEnumerable<AcademicYear> academicYears)
    {
        var totals = SumTotals(academicYears.ToList());

        return new GpaAggregate(
            Average(totals.Gpa10Weight, totals.GradedCredits),
            Average(totals.Gpa4Weight, totals.GradedCredits),
            totals.GradedCredits,
            totals.TotalCredits,
            totals.PassedCredits,
            totals.FailedCredits);
    }

    public IReadOnlyList<RetakeImpact> RankRetakeImpact(IEnumerable<AcademicYear> academicYears, decimal targetScore)
    {
        var totals = SumTotals(academicYears.ToList());
        if (totals.GradedCredits == 0)
        {
            return Array.Empty<RetakeImpact>();
        }

        var target = MapToGradeResult(targetScore);

        // Replacing one course's best score s by the target t changes the weighted sums by (t - s) * credits;
        // graded credits stay the same because the course is already graded
        return totals.BestAttempts
            .Where(c => c.CountsTowardGpa && c.Score!.CourseScore!.Value < targetScore)
            .Select(c =>
            {
                var score = c.Score!;
                var newGpa10 = Average(totals.Gpa10Weight + (targetScore - score.CourseScore!.Value) * c.Credits, totals.GradedCredits)!.Value;
                var newGpa4 = Average(totals.Gpa4Weight + (target.Gpa4Value - (score.Gpa4Value ?? 0m)) * c.Credits, totals.GradedCredits)!.Value;

                return new RetakeImpact(
                    c.Id,
                    c.CourseCode,
                    c.CourseName,
                    c.Credits,
                    score.CourseScore.Value,
                    score.LetterGrade,
                    score.IsPass == false,
                    newGpa10,
                    newGpa10 - Average(totals.Gpa10Weight, totals.GradedCredits)!.Value,
                    newGpa4,
                    newGpa4 - Average(totals.Gpa4Weight, totals.GradedCredits)!.Value);
            })
            .OrderByDescending(r => r.Gpa10Gain)
            .ThenByDescending(r => r.IsFailed)
            .ThenBy(r => r.CurrentScore)
            .ToList();
    }

    private static decimal? Average(decimal weight, int credits)
        => credits > 0 ? Math.Round(weight / credits, 2, MidpointRounding.AwayFromZero) : null;

    private sealed record Totals(
        List<Course> BestAttempts,
        decimal Gpa10Weight,
        decimal Gpa4Weight,
        int GradedCredits,
        int TotalCredits,
        int PassedCredits,
        int FailedCredits);

    private Totals SumTotals(List<AcademicYear> years)
    {

        // Detailed courses only come from years/semesters that are not imported
        var detailedCourses = years
            .Where(ay => !ay.IsImported)
            .SelectMany(ay => ay.Semesters)
            .Where(s => !s.IsImported)
            .SelectMany(s => s.Courses)
            .ToList();

        var bestAttempts = FilterBestAttempts(detailedCourses).ToList();
        var graded = bestAttempts.Where(c => c.CountsTowardGpa).ToList();

        decimal gpa10Weight = graded.Sum(c => c.Score!.CourseScore!.Value * c.Credits);
        decimal gpa4Weight = graded.Sum(c => (c.Score!.Gpa4Value ?? 0m) * c.Credits);
        int gradedCredits = graded.Sum(c => c.Credits);
        int totalCredits = bestAttempts.Sum(c => c.Credits);
        int passedCredits = bestAttempts.Where(c => c.Score != null && c.Score.IsPass == true).Sum(c => c.Credits);
        int failedCredits = bestAttempts.Where(c => c.Score != null && c.Score.IsPass == false).Sum(c => c.Credits);

        // Imported years count as a whole; imported semesters only when their year is not imported (no double counting)
        var importedTotals = years
            .Where(ay => ay.IsImported)
            .Select(ay => (ay.ImportedCredits, ay.ImportedGpa10, ay.ImportedGpa4))
            .Concat(years
                .Where(ay => !ay.IsImported)
                .SelectMany(ay => ay.Semesters)
                .Where(s => s.IsImported)
                .Select(s => (s.ImportedCredits, s.ImportedGpa10, s.ImportedGpa4)));

        foreach (var (credits, importedGpa10, importedGpa4) in importedTotals)
        {
            gpa10Weight += importedGpa10 * credits;
            gpa4Weight += importedGpa4 * credits;
            gradedCredits += credits;
            totalCredits += credits;
            passedCredits += credits;
        }

        return new Totals(bestAttempts, gpa10Weight, gpa4Weight, gradedCredits, totalCredits, passedCredits, failedCredits);
    }

    private decimal RoundToNearestHalf(decimal value)
    {
        return Math.Round(value * 2, MidpointRounding.AwayFromZero) / 2;
    }
}
