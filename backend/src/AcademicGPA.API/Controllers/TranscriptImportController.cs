using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using AcademicGPA.Application.Features.TranscriptImport.Commands.ConfirmImport;
using AcademicGPA.Application.Features.TranscriptImport.Commands.ParseTranscript;
using AcademicGPA.Application.Features.TranscriptImport.Commands.UndoImport;
using AcademicGPA.Application.Features.TranscriptImport.DTOs;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AcademicGPA.API.Controllers;

[Authorize]
[ApiController]
[Route("api/v1/semesters/{semesterId}/transcript")]
public class TranscriptImportController : ControllerBase
{
    private readonly IMediator _mediator;

    public TranscriptImportController(IMediator mediator)
    {
        _mediator = mediator;
    }

    private const long MaxTranscriptFileBytes = 10 * 1024 * 1024;

    private static readonly Dictionary<string, string[]> AllowedExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ["excel"] = new[] { ".xlsx", ".xls" },
        ["pdf"] = new[] { ".pdf" },
        ["imageocr"] = new[] { ".jpg", ".jpeg", ".png", ".webp" }
    };

    [HttpPost("parse")]
    [EnableRateLimiting(RateLimitPolicies.AiProcessing)]
    [RequestSizeLimit(MaxTranscriptFileBytes + 64 * 1024)]
    public async Task<IActionResult> ParseTranscript(
        [FromRoute] Guid semesterId,
        IFormFile file,
        [FromForm] string sourceType)
    {
        if (file == null || file.Length == 0)
            return BadRequest("File is empty.");

        if (file.Length > MaxTranscriptFileBytes)
            return BadRequest("File size cannot exceed 10MB.");

        if (!AllowedExtensions.TryGetValue(sourceType ?? string.Empty, out var extensions)
            || !extensions.Contains(Path.GetExtension(file.FileName), StringComparer.OrdinalIgnoreCase))
            return BadRequest("Unsupported file type for the selected source.");

        using var stream = file.OpenReadStream();
        var command = new ParseTranscriptCommand(semesterId, stream, sourceType, file.FileName);
        var result = await _mediator.Send(command);

        return Ok(new { success = true, data = result });
    }

    [HttpPost("parse-text")]
    [EnableRateLimiting(RateLimitPolicies.AiProcessing)]
    public async Task<IActionResult> ParseTextTranscript(
        [FromRoute] Guid semesterId,
        [FromBody] ParseTextRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Text))
            return BadRequest("Text is empty.");

        if (request.Text.Length > 200_000)
            return BadRequest("Text is too long.");

        var stream = new MemoryStream(Encoding.UTF8.GetBytes(request.Text));
        var command = new ParseTranscriptCommand(semesterId, stream, "Text", null);
        var result = await _mediator.Send(command);

        return Ok(new { success = true, data = result });
    }

    [HttpPost("confirm")]
    public async Task<IActionResult> ConfirmImport(
        [FromRoute] Guid semesterId, 
        [FromBody] ConfirmTranscriptImportRequest request)
    {
        var command = new ConfirmTranscriptImportCommand(semesterId, request.Courses, request.SourceType);
        var batchId = await _mediator.Send(command);

        return Ok(new { success = true, data = new { batchId } });
    }
}

public record ParseTextRequest(string Text);

public record ConfirmTranscriptImportRequest(
    string SourceType,
    List<ImportedCourseDto> Courses
);
