using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Auth.DTOs;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Domain.Enums;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Auth.Commands.Login;

public record LoginCommand(
    string Email,
    string Password,
    string IpAddress
) : IRequest<AuthResponseDto>;

public class LoginCommandValidator : AbstractValidator<LoginCommand>
{
    public LoginCommandValidator()
    {
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required.")
            .EmailAddress().WithMessage("A valid email address is required.");

        RuleFor(x => x.Password)
            .NotEmpty().WithMessage("Password is required.");
    }
}

public class LoginCommandHandler : IRequestHandler<LoginCommand, AuthResponseDto>
{
    // Any valid BCrypt hash works here: it is only verified to equalize timing for unknown emails, and the result is discarded
    private static readonly Lazy<string> DummyPasswordHash = new(() => "$2a$12$ekQGsGvIMMsFcwUXFB4pkOis8.eHmDgTsL/DBd/6dQA4mSWRt4HcC");

    private readonly IApplicationDbContext _context;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtService _jwtService;
    private readonly IAdminService _adminService;

    public LoginCommandHandler(
        IApplicationDbContext context,
        IPasswordHasher passwordHasher,
        IJwtService jwtService,
        IAdminService adminService)
    {
        _context = context;
        _passwordHasher = passwordHasher;
        _jwtService = jwtService;
        _adminService = adminService;
    }

    public async Task<AuthResponseDto> Handle(LoginCommand request, CancellationToken cancellationToken)
    {
        var normalizedEmail = request.Email.Trim().ToLower();
        AuthResponseDto result = null!;

        var dbContext = _context as DbContext;
        if (dbContext != null)
        {
            var strategy = dbContext.Database.CreateExecutionStrategy();
            await strategy.ExecuteAsync(async () =>
            {
                result = await ProcessLoginInternalAsync(request, normalizedEmail, cancellationToken);
            });
        }
        else
        {
            result = await ProcessLoginInternalAsync(request, normalizedEmail, cancellationToken);
        }

        return result;
    }

    private async Task<AuthResponseDto> ProcessLoginInternalAsync(LoginCommand request, string normalizedEmail, CancellationToken cancellationToken)
    {
        // 1. Single-user targeted query (deleted accounts excluded by the global filter)
        var user = await _context.Users
            .Include(u => u.RefreshTokens)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, cancellationToken);

        // 2. Verify the password; unknown emails still pay the hashing cost so timing does not reveal registered emails
        var isValidPassword = user != null
            ? _passwordHasher.VerifyPassword(request.Password, user.PasswordHash)
            : _passwordHasher.VerifyPassword(request.Password, DummyPasswordHash.Value) && false;

        if (user == null || !isValidPassword)
        {
            if (user != null)
            {
                await TryLogActivityAsync(user.Id, AuditActivities.LoginFailed, request.IpAddress, cancellationToken);
            }
            throw new AcademicGPA.Application.Common.Exceptions.ValidationException("Credentials", "Invalid email or password.");
        }

        // 5. Check if account is active
        if (!user.IsActive)
        {
            throw new ForbiddenException("Your account has been locked. Please contact support.");
        }

        // 6. Generate new tokens
        var accessToken = _jwtService.GenerateAccessToken(user);
        var refreshToken = _jwtService.GenerateRefreshToken(request.IpAddress);

        // 7. Invalidate old tokens
        foreach (var existingToken in user.RefreshTokens.Where(t => t.IsActive))
        {
            existingToken.RevokedAt = DateTime.UtcNow;
        }

        refreshToken.UserId = user.Id;
        _context.RefreshTokens.Add(refreshToken);
        user.LastLoginAt = DateTime.UtcNow;
        user.UpdatedAt = DateTime.UtcNow;

        // 8. Save modifications
        await _context.SaveChangesAsync(cancellationToken);

        await TryLogActivityAsync(user.Id, AuditActivities.Login, request.IpAddress, cancellationToken);

        // 9. Map to DTOs
        var userDto = new UserDto(
            user.Id,
            user.Email,
            user.FirstName,
            user.LastName,
            user.Role.ToString(),
            user.IsActive,
            user.IsEmailVerified,
            user.AvatarUrl,
            user.PreferredLanguage,
            user.PreferredTheme,
            user.ForcePasswordChange,
            user.OnboardingCompletedAt == null
        );

        return new AuthResponseDto(accessToken, refreshToken.Token, userDto);
    }

    private async Task TryLogActivityAsync(Guid userId, string activity, string ipAddress, CancellationToken cancellationToken)
    {
        try
        {
            await _adminService.LogActivityAsync(userId, activity, ipAddress, cancellationToken);
        }
        catch
        {
            // Activity logging must never break the login flow
        }
    }
}
