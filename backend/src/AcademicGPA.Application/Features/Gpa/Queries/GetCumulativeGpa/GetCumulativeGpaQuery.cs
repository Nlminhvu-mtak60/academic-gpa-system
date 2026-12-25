using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Gpa.DTOs;
using AcademicGPA.Domain.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Gpa.Queries.GetCumulativeGpa;

public record GetCumulativeGpaQuery : IRequest<CumulativeGpaDto>;

public class GetCumulativeGpaQueryHandler : IRequestHandler<GetCumulativeGpaQuery, CumulativeGpaDto>
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IGpaCalculator _gpaCalculator;

    public GetCumulativeGpaQueryHandler(
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IGpaCalculator gpaCalculator)
    {
        _context = context;
        _currentUserService = currentUserService;
        _gpaCalculator = gpaCalculator;
    }

    public async Task<CumulativeGpaDto> Handle(GetCumulativeGpaQuery request, CancellationToken cancellationToken)
    {
        // 1. Get current User ID
        var userIdStr = _currentUserService.UserId;
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedAccessException("User is not authenticated.");
        }

        // 2. Fetch Student Profile
        var profile = await _context.StudentProfiles
            .FirstOrDefaultAsync(sp => sp.UserId == userId, cancellationToken);

        if (profile == null)
        {
            throw new NotFoundException("StudentProfile", userId);
        }

        // 3. Load all Academic Years, Semesters, Courses, and Scores
        var academicYears = await _context.AcademicYears
            .Include(ay => ay.Semesters.Where(s => !s.IsDeleted))
                .ThenInclude(s => s.Courses.Where(c => !c.IsDeleted))
                    .ThenInclude(c => c.Score)
            .Where(ay => ay.StudentProfileId == profile.Id && !ay.IsDeleted)
            .ToListAsync(cancellationToken);

        // 4. Aggregate best attempts plus imported historical years/semesters
        var aggregate = _gpaCalculator.CalculateAggregate(academicYears);
        var cumulativeGpa10 = aggregate.Gpa10;
        var cumulativeGpa4 = aggregate.Gpa4;

        // 5. Calculate credit progress
        int totalCreditsCompleted = aggregate.PassedCredits;

        int totalCreditsRequired = profile.TotalRequiredCredits;
        decimal completionPercentage = 0;
        if (totalCreditsRequired > 0)
        {
            completionPercentage = Math.Round((decimal)totalCreditsCompleted / totalCreditsRequired * 100, 2, MidpointRounding.AwayFromZero);
        }

        return new CumulativeGpaDto(
            cumulativeGpa10,
            cumulativeGpa4,
            totalCreditsCompleted,
            totalCreditsRequired,
            completionPercentage
        );
    }
}
