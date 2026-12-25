using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Domain.ValueObjects;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Gpa.Queries.GetRetakeSuggestions;

/// <summary>
/// Courses that raise the cumulative GPA the most when retaken and scored at <see cref="TargetScore"/>.
/// </summary>
public record GetRetakeSuggestionsQuery(decimal TargetScore = 8.0m, int Limit = 10) : IRequest<RetakeSuggestionsDto>;

public record RetakeSuggestionsDto(
    decimal? CurrentGpa10,
    decimal? CurrentGpa4,
    decimal TargetScore,
    string TargetLetterGrade,
    IReadOnlyList<RetakeImpact> Suggestions
);

public class GetRetakeSuggestionsQueryValidator : AbstractValidator<GetRetakeSuggestionsQuery>
{
    public GetRetakeSuggestionsQueryValidator()
    {
        RuleFor(x => x.TargetScore)
            .InclusiveBetween(4.0m, 10.0m)
            .WithMessage("Target score must be between 4.0 and 10.0.");

        RuleFor(x => x.Limit)
            .InclusiveBetween(1, 50)
            .WithMessage("Limit must be between 1 and 50.");
    }
}

public class GetRetakeSuggestionsQueryHandler : IRequestHandler<GetRetakeSuggestionsQuery, RetakeSuggestionsDto>
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IGpaCalculator _gpaCalculator;

    public GetRetakeSuggestionsQueryHandler(
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IGpaCalculator gpaCalculator)
    {
        _context = context;
        _currentUserService = currentUserService;
        _gpaCalculator = gpaCalculator;
    }

    public async Task<RetakeSuggestionsDto> Handle(GetRetakeSuggestionsQuery request, CancellationToken cancellationToken)
    {
        var userIdStr = _currentUserService.UserId;
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedAccessException("User is not authenticated.");
        }

        var profile = await _context.StudentProfiles
            .FirstOrDefaultAsync(sp => sp.UserId == userId, cancellationToken);

        if (profile == null)
        {
            throw new NotFoundException("StudentProfile", userId);
        }

        var academicYears = await _context.AcademicYears
            .AsNoTracking()
            .Include(ay => ay.Semesters.Where(s => !s.IsDeleted))
                .ThenInclude(s => s.Courses.Where(c => !c.IsDeleted))
                    .ThenInclude(c => c.Score)
            .Where(ay => ay.StudentProfileId == profile.Id && !ay.IsDeleted)
            .ToListAsync(cancellationToken);

        var aggregate = _gpaCalculator.CalculateAggregate(academicYears);
        var suggestions = _gpaCalculator.RankRetakeImpact(academicYears, request.TargetScore)
            .Take(request.Limit)
            .ToList();

        return new RetakeSuggestionsDto(
            aggregate.Gpa10,
            aggregate.Gpa4,
            request.TargetScore,
            _gpaCalculator.MapToGradeResult(request.TargetScore).LetterGrade,
            suggestions
        );
    }
}
