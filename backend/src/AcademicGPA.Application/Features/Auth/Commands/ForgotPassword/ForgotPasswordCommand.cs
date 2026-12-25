using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Interfaces;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Auth.Commands.ForgotPassword;

public record ForgotPasswordCommand(string Email, string IpAddress = "") : IRequest<Unit>;

public class ForgotPasswordCommandValidator : AbstractValidator<ForgotPasswordCommand>
{
    public ForgotPasswordCommandValidator()
    {
        RuleFor(x => x.Email)
            .NotEmpty().WithMessage("Email is required.")
            .EmailAddress().WithMessage("A valid email address is required.");
    }
}

public class ForgotPasswordCommandHandler : IRequestHandler<ForgotPasswordCommand, Unit>
{
    private readonly IApplicationDbContext _context;
    private readonly IEmailService _emailService;
    private readonly IPasswordResetTokenService _resetTokenService;
    private readonly IAdminService _adminService;

    public ForgotPasswordCommandHandler(
        IApplicationDbContext context,
        IEmailService emailService,
        IPasswordResetTokenService resetTokenService,
        IAdminService adminService)
    {
        _context = context;
        _emailService = emailService;
        _resetTokenService = resetTokenService;
        _adminService = adminService;
    }

    public async Task<Unit> Handle(ForgotPasswordCommand request, CancellationToken cancellationToken)
    {
        // 1. Fetch user by email
        var normalizedEmail = request.Email.Trim().ToLower();
        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.Email.ToLower() == normalizedEmail, cancellationToken);

        // 2. Mitigate user enumeration: If user does not exist, return success immediately
        if (user == null || !user.IsActive)
        {
            return Unit.Value;
        }

        // 3. Signed, 30-minute token bound to the current password hash
        var resetToken = _resetTokenService.CreateToken(user);

        // 4. Send email
        await _emailService.SendPasswordResetEmailAsync(user.Email, resetToken);
        await _adminService.LogActivityAsync(user.Id, AuditActivities.PasswordResetRequested, request.IpAddress, cancellationToken);

        return Unit.Value;
    }
}
