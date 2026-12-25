using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Domain.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Infrastructure.Persistence.Repositories;

public class AcademicYearRepository : GenericRepository<AcademicYear>, IAcademicYearRepository
{
    public AcademicYearRepository(ApplicationDbContext dbContext)
        : base(dbContext)
    {
    }

    public async Task<IReadOnlyList<AcademicYear>> GetByStudentProfileIdAsync(Guid studentProfileId, CancellationToken cancellationToken = default)
    {
        // Three small queries, linked by EF relationship fix-up and sorted in memory. A single query with nested
        // Includes makes the database sort wide joined rows, and on a machine low on RAM SQL Server can queue
        // that sort for up to 25 seconds waiting for a memory grant.
        var academicYears = await DbContext.AcademicYears
            .Where(ay => ay.StudentProfileId == studentProfileId && !ay.IsDeleted)
            .ToListAsync(cancellationToken);

        await DbContext.Semesters
            .Where(s => s.AcademicYear.StudentProfileId == studentProfileId
                && !s.AcademicYear.IsDeleted
                && !s.IsDeleted)
            .LoadAsync(cancellationToken);

        await DbContext.Courses
            .Include(c => c.Score)
            .Where(c => c.Semester.AcademicYear.StudentProfileId == studentProfileId
                && !c.Semester.AcademicYear.IsDeleted
                && !c.Semester.IsDeleted
                && !c.IsDeleted)
            .LoadAsync(cancellationToken);

        return academicYears
            .OrderBy(ay => ay.SortOrder)
            .ThenBy(ay => ay.StartYear)
            .ToList();
    }

    public async Task<AcademicYear?> GetByIdWithOwnerAsync(Guid id, Guid studentProfileId, CancellationToken cancellationToken = default)
    {
        return await DbContext.AcademicYears
            .FirstOrDefaultAsync(ay => ay.Id == id && ay.StudentProfileId == studentProfileId && !ay.IsDeleted, cancellationToken);
    }

    public async Task<bool> IsYearNameUniqueAsync(Guid studentProfileId, string yearName, Guid? excludeId = null, CancellationToken cancellationToken = default)
    {
        var query = DbContext.AcademicYears
            .Where(ay => ay.StudentProfileId == studentProfileId && ay.YearName.ToLower() == yearName.ToLower() && !ay.IsDeleted);

        if (excludeId.HasValue)
        {
            query = query.Where(ay => ay.Id != excludeId.Value);
        }

        var exists = await query.AnyAsync(cancellationToken);
        return !exists;
    }

    public async Task<AcademicYear?> GetCurrentYearAsync(Guid studentProfileId, CancellationToken cancellationToken = default)
    {
        return await DbContext.AcademicYears
            .FirstOrDefaultAsync(ay => ay.StudentProfileId == studentProfileId && ay.IsCurrent && !ay.IsDeleted, cancellationToken);
    }

    public async Task<bool> HasSemestersAsync(Guid id, CancellationToken cancellationToken = default)
    {
        return await DbContext.Semesters.AnyAsync(s => s.AcademicYearId == id && !s.IsDeleted, cancellationToken);
    }
}
