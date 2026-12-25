using AcademicGPA.Application.Common.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Privacy;

/// <summary>
/// Permanently removes a student's academic records (years, semesters, courses, scores, score audit logs, import batches).
/// Restricted foreign keys (retake links, import batches -> semesters) are cleared first so the cascades can run.
/// </summary>
public static class AcademicDataEraser
{
    public static async Task EraseAsync(IApplicationDbContext context, Guid studentProfileId, CancellationToken cancellationToken)
    {
        var batches = await context.ImportBatches
            .Include(b => b.ImportBatchCourses)
            .Where(b => b.StudentProfileId == studentProfileId)
            .ToListAsync(cancellationToken);
        context.ImportBatchCourses.RemoveRange(batches.SelectMany(b => b.ImportBatchCourses));
        context.ImportBatches.RemoveRange(batches);

        var courses = await context.Courses
            .Where(c => c.Semester.AcademicYear.StudentProfileId == studentProfileId && c.OriginalCourseId != null)
            .ToListAsync(cancellationToken);
        foreach (var course in courses)
        {
            course.OriginalCourseId = null;
        }
        await context.SaveChangesAsync(cancellationToken);

        var years = await context.AcademicYears
            .IgnoreQueryFilters()
            .Where(y => y.StudentProfileId == studentProfileId)
            .ToListAsync(cancellationToken);
        context.AcademicYears.RemoveRange(years);
        await context.SaveChangesAsync(cancellationToken);
    }
}
