using System.Security.Claims;
using System.Text;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Settings.Commands.DeleteAcademicHistory;
using AcademicGPA.Application.Features.Settings.Commands.DeleteAccount;
using AcademicGPA.Application.Features.Settings.Queries.ExportPersonalData;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AcademicGPA.API.Controllers;

/// <summary>
/// Data subject rights under the Law on Personal Data Protection: consent management, access/portability, erasure.
/// </summary>
[Authorize]
[ApiController]
[Route("api/v1/privacy")]
public class PrivacyController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly IConsentService _consentService;

    public PrivacyController(IMediator mediator, IConsentService consentService)
    {
        _mediator = mediator;
        _consentService = consentService;
    }

    [HttpGet("consents")]
    public async Task<IActionResult> GetConsents(CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();

        var status = await _consentService.GetStatusAsync(userId, cancellationToken);
        return Ok(new { success = true, data = status });
    }

    [HttpPost("consents")]
    public async Task<IActionResult> UpdateConsent([FromBody] ConsentDecisionRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();

        await _consentService.RecordAsync(userId, request.Type, request.Granted, ClientIp, cancellationToken);
        var status = await _consentService.GetStatusAsync(userId, cancellationToken);
        return Ok(new { success = true, data = status });
    }

    [HttpDelete("account")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> DeleteAccount()
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();

        await _mediator.Send(new DeleteAccountCommand(userId, ClientIp));

        Response.Cookies.Delete("refreshToken", new CookieOptions { Path = "/api/v1/auth" });
        return Ok(new { success = true, message = "Account deleted successfully." });
    }

    [HttpDelete("academic-history")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> DeleteAcademicHistory()
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();

        await _mediator.Send(new DeleteAcademicHistoryCommand(userId, ClientIp));
        return Ok(new { success = true, message = "Academic history deleted successfully." });
    }

    [HttpGet("data-export")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    public async Task<IActionResult> ExportPersonalData()
    {
        if (!TryGetUserId(out var userId)) return Unauthorized();

        var json = await _mediator.Send(new ExportPersonalDataQuery(userId, ClientIp));
        return File(Encoding.UTF8.GetBytes(json), "application/json", $"PersonalData_{DateTime.UtcNow:yyyyMMdd}.json");
    }

    private string ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";

    private bool TryGetUserId(out Guid userId) =>
        Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? User.FindFirst("sub")?.Value, out userId);

    public record ConsentDecisionRequest(string Type, bool Granted);
}
