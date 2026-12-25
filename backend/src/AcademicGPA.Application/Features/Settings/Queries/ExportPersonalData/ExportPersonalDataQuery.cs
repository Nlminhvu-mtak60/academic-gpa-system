using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.Settings.Queries.ExportPersonalData;

/// <summary>
/// Data subject right of access / portability: every piece of personal data held about the user, as JSON.
/// </summary>
public record ExportPersonalDataQuery(Guid UserId, string IpAddress = "") : IRequest<string>;

public class ExportPersonalDataQueryHandler : IRequestHandler<ExportPersonalDataQuery, string>
{
    private readonly IApplicationDbContext _context;
    private readonly IConsentService _consentService;
    private readonly IAdminService _adminService;

    public ExportPersonalDataQueryHandler(IApplicationDbContext context, IConsentService consentService, IAdminService adminService)
    {
        _context = context;
        _consentService = consentService;
        _adminService = adminService;
    }

    public async Task<string> Handle(ExportPersonalDataQuery request, CancellationToken cancellationToken)
    {
        var user = await _context.Users.AsNoTracking()
            .FirstOrDefaultAsync(u => u.Id == request.UserId, cancellationToken)
            ?? throw new NotFoundException("User", request.UserId);

        var profile = await _context.StudentProfiles.AsNoTracking()
            .Include(p => p.AcademicYears.Where(ay => !ay.IsDeleted))
                .ThenInclude(ay => ay.Semesters.Where(s => !s.IsDeleted))
                    .ThenInclude(s => s.Courses.Where(c => !c.IsDeleted))
                        .ThenInclude(c => c.Score)
            .Include(p => p.AcademicGoals)
            .FirstOrDefaultAsync(p => p.UserId == user.Id, cancellationToken);

        var settings = await _context.UserSettings.AsNoTracking()
            .FirstOrDefaultAsync(s => s.UserId == user.Id, cancellationToken);

        var conversations = await _context.Conversations.AsNoTracking()
            .Include(c => c.Messages)
            .Where(c => c.UserId == user.Id)
            .ToListAsync(cancellationToken);

        var notifications = await _context.Notifications.AsNoTracking()
            .Where(n => n.UserId == user.Id)
            .OrderBy(n => n.CreatedAt)
            .ToListAsync(cancellationToken);

        var activityLog = await _context.UserActivityLogs.AsNoTracking()
            .Where(l => l.UserId == user.Id)
            .OrderBy(l => l.Timestamp)
            .Select(l => new { l.Timestamp, l.Activity, l.IpAddress })
            .ToListAsync(cancellationToken);

        var data = new
        {
            ExportedAt = DateTime.UtcNow,
            Account = new
            {
                user.Email,
                user.FirstName,
                user.LastName,
                Role = user.Role.ToString(),
                user.IsEmailVerified,
                SignedInWithGoogle = user.GoogleId != null,
                user.AvatarUrl,
                user.PreferredLanguage,
                user.PreferredTheme,
                user.CreatedAt,
                user.LastLoginAt
            },
            Consents = await _consentService.GetStatusAsync(user.Id, cancellationToken),
            Settings = settings == null ? null : new
            {
                settings.PreferredLanguage,
                settings.PreferredTheme,
                settings.ReceiveSystem,
                settings.ReceiveAcademic,
                settings.ReceiveGoal,
                settings.ReceiveGpaMilestone
            },
            Profile = profile == null ? null : new
            {
                profile.StudentCode,
                profile.UniversityName,
                profile.MajorName,
                profile.EnrollmentYear,
                profile.TotalRequiredCredits
            },
            Goals = profile?.AcademicGoals.Select(g => new { g.TargetCumulativeGpa10, g.TargetCumulativeGpa4, g.Notes, g.IsAchieved, g.IsActive, g.CreatedAt }),
            AcademicYears = profile?.AcademicYears.OrderBy(ay => ay.StartYear).Select(ay => new
            {
                ay.YearName,
                ay.StartYear,
                ay.EndYear,
                ay.IsImported,
                ImportedCredits = ay.IsImported ? ay.ImportedCredits : (int?)null,
                ImportedGpa10 = ay.IsImported ? ay.ImportedGpa10 : (decimal?)null,
                ImportedGpa4 = ay.IsImported ? ay.ImportedGpa4 : (decimal?)null,
                Semesters = ay.Semesters.OrderBy(s => s.SortOrder).Select(s => new
                {
                    s.SemesterName,
                    s.IsImported,
                    ImportedCredits = s.IsImported ? s.ImportedCredits : (int?)null,
                    ImportedGpa10 = s.IsImported ? s.ImportedGpa10 : (decimal?)null,
                    ImportedGpa4 = s.IsImported ? s.ImportedGpa4 : (decimal?)null,
                    Courses = s.Courses.Select(c => new
                    {
                        c.CourseCode,
                        c.CourseName,
                        c.Credits,
                        c.IsRetake,
                        Score = c.Score == null ? null : new
                        {
                            c.Score.AttendanceScore,
                            c.Score.ContinuousScore,
                            c.Score.FinalExamScore,
                            c.Score.CourseScore,
                            c.Score.LetterGrade,
                            c.Score.Gpa4Value,
                            c.Score.IsPass
                        }
                    })
                })
            }),
            AiConversations = conversations.Select(c => new
            {
                c.Title,
                c.CreatedAt,
                Messages = c.Messages.OrderBy(m => m.CreatedAt).Select(m => new { m.Role, m.Content, m.CreatedAt })
            }),
            Notifications = notifications.Select(n => new { n.Title, n.Message, n.Type, n.IsRead, n.CreatedAt }),
            ActivityLog = activityLog
        };

        await _adminService.LogActivityAsync(user.Id, AuditActivities.PersonalDataExported, request.IpAddress, cancellationToken);

        return System.Text.Json.JsonSerializer.Serialize(data, new System.Text.Json.JsonSerializerOptions
        {
            WriteIndented = true,
            Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping
        });
    }
}
