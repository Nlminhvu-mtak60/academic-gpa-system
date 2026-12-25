using AcademicGPA.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Infrastructure.Persistence;

/// <summary>
/// Recomputes the derived result (letter, GPA 4, classification, pass) of scores where it is missing or contradicts
/// the course score. Also corrects failed courses that an earlier startup script wrongly marked as passed.
/// </summary>
public static class ScoreResultRepair
{
    private const decimal PassThreshold = 4.0m;

    public static async Task<int> RunAsync(ApplicationDbContext context, IGpaCalculator calculator, CancellationToken cancellationToken = default)
    {
        var scores = await context.Scores.IgnoreQueryFilters()
            .Where(s => s.CourseScore != null
                && (s.IsPass == null
                    || s.AcademicClassification == null
                    || (s.IsPass == false && s.CourseScore >= PassThreshold)
                    || (s.IsPass == true && s.CourseScore < PassThreshold)))
            .ToListAsync(cancellationToken);

        foreach (var score in scores)
        {
            var result = calculator.MapToGradeResult(score.CourseScore!.Value);
            score.LetterGrade = result.LetterGrade;
            score.Gpa4Value = result.Gpa4Value;
            score.AcademicClassification = result.AcademicClassification;
            score.IsPass = result.IsPass;
        }

        await context.SaveChangesAsync(cancellationToken);
        return scores.Count;
    }
}
