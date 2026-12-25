using System;
using System.Threading.Tasks;
using AcademicGPA.Application.Features.Statistics.Queries.GetCreditProgress;
using AcademicGPA.Application.Features.Statistics.Queries.GetGpaTrend;
using AcademicGPA.Application.Features.Statistics.Queries.GetGradeDistribution;
using AcademicGPA.Application.Features.Statistics.Queries.GetStrengthsWeaknesses;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace AcademicGPA.API.Controllers;

[ApiController]
[Route("api/v1/statistics")]
[Authorize]
public class StatisticsController : ControllerBase
{
    private readonly IMediator _mediator;

    public StatisticsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>
    /// Retrieves GPA metrics organized chronologically by semester.
    /// </summary>
    [HttpGet("gpa-trend")]
    public async Task<IActionResult> GetGpaTrend([FromQuery] Guid? academicYearId)
    {
        var query = new GetGpaTrendQuery(academicYearId);
        var result = await _mediator.Send(query);
        return Ok(new ApiResponse(true, result));
    }

    /// <summary>
    /// Retrieves the total count of earned letter grades.
    /// </summary>
    [HttpGet("grade-distribution")]
    public async Task<IActionResult> GetGradeDistribution([FromQuery] Guid? academicYearId)
    {
        var query = new GetGradeDistributionQuery(academicYearId);
        var result = await _mediator.Send(query);
        return Ok(new ApiResponse(true, result));
    }

    /// <summary>
    /// Retrieves credit completion progress data.
    /// </summary>
    [HttpGet("credit-progress")]
    public async Task<IActionResult> GetCreditProgress([FromQuery] Guid? academicYearId)
    {
        var query = new GetCreditProgressQuery(academicYearId);
        var result = await _mediator.Send(query);
        return Ok(new ApiResponse(true, result));
    }

    /// <summary>
    /// Analyzes historical performance to identify the student's strongest and weakest courses.
    /// </summary>
    [HttpGet("strengths-weaknesses")]
    public async Task<IActionResult> GetStrengthsWeaknesses([FromQuery] Guid? academicYearId)
    {
        var query = new GetStrengthsWeaknessesQuery(academicYearId);
        var result = await _mediator.Send(query);
        return Ok(new ApiResponse(true, result));
    }

    private record ApiResponse(bool Success, object? Data, object? Errors = null, string? Message = null)
    {
        public DateTime Timestamp { get; } = DateTime.UtcNow;
    }
}
