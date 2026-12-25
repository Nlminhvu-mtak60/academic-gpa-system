using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Privacy;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Settings.Commands.DeleteAccount;

/// <summary>
/// Data subject right to erasure for the whole account. All personal content is deleted; the user row is kept
/// only as an anonymized tombstone so the system activity log (user id, time, IP) can be retained for the
/// period required by the cybersecurity regulations before it is purged.
/// </summary>
public record DeleteAccountCommand(Guid UserId, string IpAddress = "") : IRequest;

public class DeleteAccountCommandHandler : IRequestHandler<DeleteAccountCommand>
{
    private readonly IApplicationDbContext _context;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IAdminService _adminService;
    private readonly IAvatarStorage _avatarStorage;

    public DeleteAccountCommandHandler(IApplicationDbContext context, IPasswordHasher passwordHasher, IAdminService adminService, IAvatarStorage avatarStorage)
    {
        _context = context;
        _passwordHasher = passwordHasher;
        _adminService = adminService;
        _avatarStorage = avatarStorage;
    }

    public async Task Handle(DeleteAccountCommand request, CancellationToken cancellationToken)
    {
        var user = await _context.Users
            .Include(u => u.RefreshTokens)
            .FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken)
            ?? throw new NotFoundException("User", request.UserId);

        // 1. Academic data, goals and the student profile
        var profile = await _context.StudentProfiles.FirstOrDefaultAsync(p => p.UserId == user.Id, cancellationToken);
        if (profile != null)
        {
            await AcademicDataEraser.EraseAsync(_context, profile.Id, cancellationToken);
            _context.AcademicGoals.RemoveRange(_context.AcademicGoals.Where(g => g.StudentProfileId == profile.Id));
            _context.StudentProfiles.Remove(profile);
        }

        // 2. AI conversations (including soft-deleted ones), notifications, settings and sessions
        var conversations = await _context.Conversations
            .IgnoreQueryFilters()
            .Where(c => c.UserId == user.Id)
            .ToListAsync(cancellationToken);
        _context.Conversations.RemoveRange(conversations);
        _context.Notifications.RemoveRange(_context.Notifications.Where(n => n.UserId == user.Id));
        _context.UserSettings.RemoveRange(_context.UserSettings.Where(s => s.UserId == user.Id));
        _context.RefreshTokens.RemoveRange(user.RefreshTokens);

        // 3. Avatar image
        await _avatarStorage.RemoveAsync(user.AvatarUrl, cancellationToken);

        // 4. Anonymized tombstone (cannot log in: random password, no Google link)
        user.Email = $"deleted-{user.Id:N}@deleted.invalid";
        user.FirstName = "Deleted";
        user.LastName = "User";
        user.PasswordHash = _passwordHasher.HashPassword(Guid.NewGuid().ToString("N") + Guid.NewGuid().ToString("N"));
        user.GoogleId = null;
        user.AvatarUrl = null;
        user.LockReason = null;
        user.IsActive = false;
        user.IsDeleted = true;
        user.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync(cancellationToken);
        await _adminService.LogActivityAsync(user.Id, AuditActivities.AccountDeleted, request.IpAddress, cancellationToken);
    }
}
