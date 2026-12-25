using System;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Privacy;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Settings.Commands.DeleteAcademicHistory;

/// <summary>
/// Data subject right to erasure, limited to academic records (the account stays).
/// </summary>
public record DeleteAcademicHistoryCommand(Guid UserId, string IpAddress = "") : IRequest;

public class DeleteAcademicHistoryCommandHandler : IRequestHandler<DeleteAcademicHistoryCommand>
{
    private readonly IApplicationDbContext _context;
    private readonly IAdminService _adminService;

    public DeleteAcademicHistoryCommandHandler(IApplicationDbContext context, IAdminService adminService)
    {
        _context = context;
        _adminService = adminService;
    }

    public async Task Handle(DeleteAcademicHistoryCommand request, CancellationToken cancellationToken)
    {
        var profile = await _context.StudentProfiles
            .FirstOrDefaultAsync(p => p.UserId == request.UserId, cancellationToken);

        if (profile != null)
        {
            await AcademicDataEraser.EraseAsync(_context, profile.Id, cancellationToken);
        }

        await _adminService.LogActivityAsync(request.UserId, AuditActivities.AcademicHistoryDeleted, request.IpAddress, cancellationToken);
    }
}
