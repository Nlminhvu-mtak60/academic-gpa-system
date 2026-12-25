using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Auth.Commands.ResetPassword;

public record ResetPasswordCommand(
    string Email,
    string Token,
    string NewPassword,
    string IpAddress = ""
) : IRequest<Unit>;

public class ResetPasswordCommandValidator : AbstractValidator<ResetPasswordCommand>
{
    public ResetPasswordCommandValidator()
    {
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required.")
            .EmailAddress().WithMessage("A valid email address is required.");

        RuleFor(x => x.Token)
            .NotEmpty().WithMessage("Reset token is required.");

        RuleFor(x => x.NewPassword)
            .NotEmpty().WithMessage("New password is required.")
            .MinimumLength(8).WithMessage("New password must be at least 8 characters long.")
            .Matches("[A-Z]").WithMessage("New password must contain at least one uppercase letter.")
            .Matches("[a-z]").WithMessage("New password must contain at least one lowercase letter.")
            .Matches("[0-9]").WithMessage("New password must contain at least one digit.")
            .Matches("[^a-zA-Z0-9]").WithMessage("New password must contain at least one special character.");
    }
}

public class ResetPasswordCommandHandler : IRequestHandler<ResetPasswordCommand, Unit>
{
    private readonly IApplicationDbContext _context;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IPasswordResetTokenService _resetTokenService;
    private readonly IAdminService _adminService;

    public ResetPasswordCommandHandler(
        IApplicationDbContext context,
        IPasswordHasher passwordHasher,
        IPasswordResetTokenService resetTokenService,
        IAdminService adminService)
    {
        _context = context;
        _passwordHasher = passwordHasher;
        _resetTokenService = resetTokenService;
        _adminService = adminService;
    }

    public async Task<Unit> Handle(ResetPasswordCommand request, CancellationToken cancellationToken)
    {
        // 1. Fetch user by email
        var normalizedEmail = request.Email.Trim().ToLower();
        var user = await _context.Users
            .Include(u => u.RefreshTokens)
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, cancellationToken);

        // 2. Same error for unknown email, inactive account, wrong, expired or already used token (no enumeration)
        if (user == null || !user.IsActive || !_resetTokenService.ValidateToken(user, request.Token))
        {
            throw new AcademicGPA.Application.Common.Exceptions.ValidationException("Token", "The reset link is invalid or has expired.");
        }

        // 3. Hash and set new password (this also invalidates the token, which is bound to the old hash)
        user.PasswordHash = _passwordHasher.HashPassword(request.NewPassword);
        user.ForcePasswordChange = false;
        user.UpdatedAt = DateTime.UtcNow;

        // Revoke active refresh tokens on password change for security
        foreach (var token in user.RefreshTokens.Where(t => t.IsActive))
        {
            token.RevokedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync(cancellationToken);
        await _adminService.LogActivityAsync(user.Id, AuditActivities.PasswordReset, request.IpAddress, cancellationToken);

        return Unit.Value;
    }
}
