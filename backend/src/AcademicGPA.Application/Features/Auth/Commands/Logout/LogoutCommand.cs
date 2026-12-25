using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Auth.Commands.Logout;

public record LogoutCommand(string RefreshToken, string IpAddress = "") : IRequest<Unit>;

public class LogoutCommandValidator : AbstractValidator<LogoutCommand>
{
    public LogoutCommandValidator()
    {
        RuleFor(x => x.RefreshToken)
            .NotEmpty().WithMessage("Refresh token is required.");
    }
}

public class LogoutCommandHandler : IRequestHandler<LogoutCommand, Unit>
{
    private readonly IApplicationDbContext _context;
    private readonly IAdminService _adminService;

    public LogoutCommandHandler(IApplicationDbContext context, IAdminService adminService)
    {
        _context = context;
        _adminService = adminService;
    }

    public async Task<Unit> Handle(LogoutCommand request, CancellationToken cancellationToken)
    {
        // 1. Locate refresh token record
        var tokenRecord = await _context.RefreshTokens
            .FirstOrDefaultAsync(t => t.Token == request.RefreshToken, cancellationToken);

        if (tokenRecord == null)
        {
            // If token not found, return Unit (idempotent logout)
            return Unit.Value;
        }

        // 2. Revoke it if active
        if (tokenRecord.IsActive)
        {
            tokenRecord.RevokedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync(cancellationToken);
            await _adminService.LogActivityAsync(tokenRecord.UserId, AuditActivities.Logout, request.IpAddress, cancellationToken);
        }

        return Unit.Value;
    }
}
