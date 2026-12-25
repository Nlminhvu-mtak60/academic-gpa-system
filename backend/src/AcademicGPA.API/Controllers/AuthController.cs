using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Auth.Commands.ForgotPassword;
using AcademicGPA.Application.Features.Auth.Commands.GoogleLogin;
using AcademicGPA.Application.Features.Auth.Commands.Login;
using AcademicGPA.Application.Features.Auth.Commands.Logout;
using AcademicGPA.Application.Features.Auth.Commands.RefreshToken;
using AcademicGPA.Application.Features.Auth.Commands.Register;
using AcademicGPA.Application.Features.Auth.Commands.ResetPassword;
using AcademicGPA.Application.Features.Auth.DTOs;
using AcademicGPA.Application.Features.Privacy;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace AcademicGPA.API.Controllers;

[ApiController]
[Route("api/v1/auth")]
[EnableRateLimiting(RateLimitPolicies.Auth)]
public class AuthController : ControllerBase
{
    private const string RefreshCookieName = "refreshToken";
    private const string RefreshCookiePath = "/api/v1/auth";

    private readonly IMediator _mediator;
    private readonly IConsentService _consentService;
    private readonly IAdminService _adminService;

    public AuthController(IMediator mediator, IConsentService consentService, IAdminService adminService)
    {
        _mediator = mediator;
        _consentService = consentService;
        _adminService = adminService;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        // Consent to the personal data processing policy must be given before any data is collected
        if (!request.AcceptPrivacyPolicy)
        {
            throw new ValidationException("acceptPrivacyPolicy", "You must accept the privacy policy and terms of use to create an account.");
        }

        var command = new RegisterCommand(
            request.Email,
            request.Password,
            request.FirstName,
            request.LastName,
            ClientIp
        );

        var result = await _mediator.Send(command);

        await _adminService.LogActivityAsync(result.User.Id, AuditActivities.Register, ClientIp, HttpContext.RequestAborted);
        await _consentService.RecordAsync(result.User.Id, ConsentTypes.PrivacyPolicy, true, ClientIp, HttpContext.RequestAborted);
        if (request.AcceptAiProcessing)
        {
            await _consentService.RecordAsync(result.User.Id, ConsentTypes.AiProcessing, true, ClientIp, HttpContext.RequestAborted);
        }

        return Ok(new ApiResponse(true, WithSessionCookie(result), null));
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        var command = new LoginCommand(request.Email, request.Password, ClientIp);
        var result = await _mediator.Send(command);

        return Ok(new ApiResponse(true, WithSessionCookie(result), null));
    }

    [HttpPost("refresh-token")]
    public async Task<IActionResult> RefreshToken([FromBody] RefreshTokenRequest? request)
    {
        // The refresh token only travels in the HttpOnly cookie
        var refreshToken = Request.Cookies[RefreshCookieName];

        if (string.IsNullOrEmpty(refreshToken))
        {
            return Unauthorized(new ApiResponse(false, null, new { error = new[] { "No active session." } }));
        }

        var command = new RefreshTokenCommand(request?.AccessToken, refreshToken, ClientIp);
        var result = await _mediator.Send(command);

        return Ok(new ApiResponse(true, WithSessionCookie(result), null));
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        var refreshToken = Request.Cookies[RefreshCookieName];

        if (!string.IsNullOrEmpty(refreshToken))
        {
            await _mediator.Send(new LogoutCommand(refreshToken, ClientIp));
        }

        Response.Cookies.Delete(RefreshCookieName, new CookieOptions { Path = RefreshCookiePath });
        return Ok(new ApiResponse(true, "Logged out successfully", null));
    }

    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordRequest request)
    {
        await _mediator.Send(new ForgotPasswordCommand(request.Email, ClientIp));

        return Ok(new ApiResponse(true, "If the email is registered, a password recovery link has been sent.", null));
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest request)
    {
        await _mediator.Send(new ResetPasswordCommand(request.Email, request.Token, request.NewPassword, ClientIp));

        return Ok(new ApiResponse(true, "Password has been reset successfully.", null));
    }

    [HttpPost("google-login")]
    public async Task<IActionResult> GoogleLogin([FromBody] GoogleLoginRequest request)
    {
        var command = new GoogleLoginCommand(request.IdToken, ClientIp);
        var result = await _mediator.Send(command);

        return Ok(new ApiResponse(true, WithSessionCookie(result), null));
    }

    // Resolved by the forwarded headers middleware (only the nearest proxy is trusted), never read from raw headers
    private string ClientIp
    {
        get
        {
            var ip = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
            return ip.Length > 45 ? ip[..45] : ip;
        }
    }

    /// <summary>
    /// Moves the refresh token into an HttpOnly cookie and strips it from the JSON body,
    /// so scripts running in the page can never read it.
    /// </summary>
    private AuthResponseDto WithSessionCookie(AuthResponseDto result)
    {
        Response.Cookies.Append(RefreshCookieName, result.RefreshToken, new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            // The SPA reaches the API through a same-origin proxy (Vite, nginx, Vercel rewrites)
            SameSite = SameSiteMode.Strict,
            Expires = DateTime.UtcNow.AddDays(7),
            Path = RefreshCookiePath
        });

        return result with { RefreshToken = string.Empty };
    }

    // Helper API Response classes
    private record ApiResponse(bool Success, object? Data, object? Errors)
    {
        public DateTime Timestamp { get; } = DateTime.UtcNow;
    }

    public record RegisterRequest(string Email, string Password, string FirstName, string LastName, bool AcceptPrivacyPolicy = false, bool AcceptAiProcessing = false);
    public record LoginRequest(string Email, string Password);
    public record RefreshTokenRequest(string? AccessToken);
    public record ForgotPasswordRequest(string Email);
    public record ResetPasswordRequest(string Email, string Token, string NewPassword);
    public record GoogleLoginRequest(string IdToken);
}
