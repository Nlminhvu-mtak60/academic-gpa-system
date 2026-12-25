using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.AiAdvisor.DTOs;
using AcademicGPA.Application.Features.Privacy;
using AcademicGPA.Domain.Entities;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;

namespace AcademicGPA.Application.Features.AiAdvisor;

public record StartConversationCommand(string Title) : IRequest<ConversationDto>;
public record DeleteConversationCommand(Guid ConversationId) : IRequest;
public record SendMessageCommand(
    Guid ConversationId,
    string Message,
    IReadOnlyList<ChatAttachment>? Attachments = null,
    string? AssistantName = null) : IRequest<ConversationMessageDto>;

// Validators
public class StartConversationCommandValidator : AbstractValidator<StartConversationCommand>
{
    public StartConversationCommandValidator()
    {
        RuleFor(x => x.Title)
            .NotEmpty().WithMessage("Title is required.")
            .MaximumLength(200).WithMessage("Title cannot exceed 200 characters.");
    }
}

public class SendMessageCommandValidator : AbstractValidator<SendMessageCommand>
{
    public SendMessageCommandValidator()
    {
        RuleFor(x => x.ConversationId).NotEmpty();
        RuleFor(x => x.Message)
            .NotEmpty().When(x => x.Attachments == null || x.Attachments.Count == 0).WithMessage("Message is required.")
            .MaximumLength(2000).WithMessage("Message cannot exceed 2000 characters.");

        RuleFor(x => x.AssistantName)
            .MaximumLength(30).WithMessage("Assistant name cannot exceed 30 characters.");

        RuleFor(x => x.Attachments)
            .Must(a => a == null || a.Count <= ChatAttachmentRules.MaxFiles)
            .WithMessage($"At most {ChatAttachmentRules.MaxFiles} files can be attached.");

        RuleForEach(x => x.Attachments).ChildRules(file =>
        {
            file.RuleFor(f => f.Data)
                .Must(d => d.Length > 0 && d.Length <= ChatAttachmentRules.MaxFileBytes)
                .WithMessage($"Each file must be at most {ChatAttachmentRules.MaxFileBytes / (1024 * 1024)} MB.");
            file.RuleFor(f => f)
                .Must(f => ChatAttachmentRules.DetectMimeType(f.Data) != null)
                .WithName("attachments")
                .WithMessage("Only PNG, JPEG, WebP images and PDF files can be attached.");
        });
    }
}

/// <summary>
/// Limits and content sniffing for files attached to AI chat messages.
/// </summary>
public static class ChatAttachmentRules
{
    public const int MaxFiles = 3;
    public const int MaxFileBytes = 5 * 1024 * 1024;

    /// <summary>
    /// MIME type from the file signature (the declared content type and extension are not trusted).
    /// </summary>
    public static string? DetectMimeType(byte[] data)
    {
        ReadOnlySpan<byte> h = data;
        if (h.Length >= 8 && h[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }))
            return "image/png";
        if (h.Length >= 3 && h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF)
            return "image/jpeg";
        if (h.Length >= 12 && h[..4].SequenceEqual("RIFF"u8) && h[8..12].SequenceEqual("WEBP"u8))
            return "image/webp";
        if (h.Length >= 5 && h[..5].SequenceEqual("%PDF-"u8))
            return "application/pdf";
        return null;
    }
}

// Handlers
public class StartConversationCommandHandler : IRequestHandler<StartConversationCommand, ConversationDto>
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;

    public StartConversationCommandHandler(IApplicationDbContext context, ICurrentUserService currentUserService)
    {
        _context = context;
        _currentUserService = currentUserService;
    }

    public async Task<ConversationDto> Handle(StartConversationCommand request, CancellationToken cancellationToken)
    {
        var userIdStr = _currentUserService.UserId;
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedAccessException("User is not authenticated.");
        }

        // Check if user has exceeded 50 active threads limit
        var activeCount = await _context.Conversations
            .CountAsync(c => c.UserId == userId && !c.IsDeleted, cancellationToken);

        if (activeCount >= 50)
        {
            throw new UnprocessableEntityException("You have exceeded the maximum limit of 50 active conversations.");
        }

        var conversation = new Conversation
        {
            Title = request.Title,
            UserId = userId,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        _context.Conversations.Add(conversation);
        await _context.SaveChangesAsync(cancellationToken);

        return new ConversationDto(conversation.Id, conversation.Title, conversation.CreatedAt, conversation.UpdatedAt);
    }
}

public class DeleteConversationCommandHandler : IRequestHandler<DeleteConversationCommand>
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;

    public DeleteConversationCommandHandler(IApplicationDbContext context, ICurrentUserService currentUserService)
    {
        _context = context;
        _currentUserService = currentUserService;
    }

    public async Task Handle(DeleteConversationCommand request, CancellationToken cancellationToken)
    {
        var userIdStr = _currentUserService.UserId;
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedAccessException("User is not authenticated.");
        }

        var conversation = await _context.Conversations
            .FirstOrDefaultAsync(c => c.Id == request.ConversationId && !c.IsDeleted, cancellationToken);

        if (conversation == null)
        {
            throw new NotFoundException("Conversation", request.ConversationId);
        }

        if (conversation.UserId != userId)
        {
            throw new ForbiddenException("You are not authorized to delete this conversation.");
        }

        // Soft delete
        conversation.IsDeleted = true;
        conversation.UpdatedAt = DateTime.UtcNow;

        _context.Conversations.Update(conversation);
        await _context.SaveChangesAsync(cancellationToken);
    }
}

public class SendMessageCommandHandler : IRequestHandler<SendMessageCommand, ConversationMessageDto>
{
    private readonly IApplicationDbContext _context;
    private readonly ICurrentUserService _currentUserService;
    private readonly IAiAdvisorServiceClient _aiClient;
    private readonly IGpaCalculator _gpaCalculator;
    private readonly IConsentService _consentService;

    public SendMessageCommandHandler(
        IApplicationDbContext context,
        ICurrentUserService currentUserService,
        IAiAdvisorServiceClient aiClient,
        IGpaCalculator gpaCalculator,
        IConsentService consentService)
    {
        _context = context;
        _currentUserService = currentUserService;
        _aiClient = aiClient;
        _gpaCalculator = gpaCalculator;
        _consentService = consentService;
    }

    public async Task<ConversationMessageDto> Handle(SendMessageCommand request, CancellationToken cancellationToken)
    {
        var userIdStr = _currentUserService.UserId;
        if (string.IsNullOrEmpty(userIdStr) || !Guid.TryParse(userIdStr, out var userId))
        {
            throw new UnauthorizedAccessException("User is not authenticated.");
        }

        var conversation = await _context.Conversations
            .Include(c => c.Messages)
            .FirstOrDefaultAsync(c => c.Id == request.ConversationId && !c.IsDeleted, cancellationToken);

        if (conversation == null)
        {
            throw new NotFoundException("Conversation", request.ConversationId);
        }

        if (conversation.UserId != userId)
        {
            throw new ForbiddenException("You are not authorized to post messages to this conversation.");
        }

        // The message and the academic context are sent to Google Gemini (processing outside Vietnam)
        await _consentService.EnsureConsentAsync(userId, ConsentTypes.AiProcessing, cancellationToken);

        // Enforce hourly rate limit of 20 messages per user
        var oneHourAgo = DateTime.UtcNow.AddHours(-1);
        var msgCount = await _context.ConversationMessages
            .CountAsync(m => m.Conversation.UserId == userId && m.Role == "user" && m.CreatedAt >= oneHourAgo, cancellationToken);

        if (msgCount >= 20)
        {
            throw new RateLimitException("You have exceeded the rate limit of 20 messages per hour.");
        }

        // Fetch User Preferred Language
        var user = await _context.Users
            .FirstOrDefaultAsync(u => u.Id == userId, cancellationToken);
        var preferredLang = user?.PreferredLanguage ?? "vi";

        // Aggregate student academic history context
        var profile = await _context.StudentProfiles
            .Include(sp => sp.AcademicYears.Where(ay => !ay.IsDeleted))
                .ThenInclude(ay => ay.Semesters.Where(s => !s.IsDeleted))
                    .ThenInclude(s => s.Courses.Where(c => !c.IsDeleted))
                        .ThenInclude(c => c.Score)
            .FirstOrDefaultAsync(sp => sp.UserId == userId, cancellationToken);

        decimal currentGpa = 0.00m;
        decimal? currentGpa4 = null;
        int completedCredits = 0;
        int requiredCredits = 120;
        var trendItems = new List<AiServiceGpaTrendItemDto>();
        var weakCourses = new List<AiServiceCourseItemDto>();
        var courseRecords = new List<AiServiceCourseRecordDto>();
        var inProgressCourses = new List<AiServiceInProgressCourseDto>();

        if (profile != null)
        {
            requiredCredits = profile.TotalRequiredCredits;

            // Cumulative figures include semesters/years imported as totals (they have no course rows)
            var aggregate = _gpaCalculator.CalculateAggregate(profile.AcademicYears);
            currentGpa = aggregate.Gpa10 ?? 0.00m;
            currentGpa4 = aggregate.Gpa4;
            completedCredits = aggregate.PassedCredits;

            var allCourses = profile.AcademicYears
                .Where(ay => !ay.IsImported)
                .SelectMany(ay => ay.Semesters)
                .Where(s => !s.IsImported)
                .SelectMany(s => s.Courses)
                .ToList();

            var bestAttempts = _gpaCalculator.FilterBestAttempts(allCourses).ToList();

            // Graded courses (best attempt) and courses still waiting for a final exam score
            foreach (var course in bestAttempts)
            {
                var score = course.Score;
                if (score?.CourseScore != null)
                {
                    courseRecords.Add(new AiServiceCourseRecordDto(
                        course.CourseCode, course.CourseName, course.Credits, SemesterLabel(course.Semester),
                        score.CourseScore, score.LetterGrade, score.Gpa4Value, score.IsPass));
                }
                else
                {
                    inProgressCourses.Add(new AiServiceInProgressCourseDto(
                        course.CourseCode, course.CourseName, course.Credits, SemesterLabel(course.Semester),
                        score?.AttendanceScore, score?.ContinuousScore,
                        course.AttendanceWeight, course.ContinuousWeight, course.FinalWeight));
                }
            }

            // GPA trend in chronological order: years by start year, semesters by order within their year.
            // A year imported as a whole is one entry; imported semesters use their imported totals.
            foreach (var year in profile.AcademicYears.OrderBy(ay => ay.StartYear).ThenBy(ay => ay.SortOrder))
            {
                if (year.IsImported)
                {
                    trendItems.Add(new AiServiceGpaTrendItemDto(
                        $"{year.YearName} (cả năm)", year.ImportedGpa10, year.ImportedGpa4, year.ImportedCredits, true));
                    continue;
                }

                foreach (var sem in year.Semesters.OrderBy(s => s.SortOrder).ThenBy(s => s.SemesterName))
                {
                    if (sem.IsImported)
                    {
                        trendItems.Add(new AiServiceGpaTrendItemDto(
                            SemesterLabel(sem), sem.ImportedGpa10, sem.ImportedGpa4, sem.ImportedCredits, true));
                        continue;
                    }

                    var semBest = _gpaCalculator.FilterBestAttempts(sem.Courses).ToList();
                    var semGpa = _gpaCalculator.CalculateGpa10(semBest);
                    if (semGpa.HasValue)
                    {
                        trendItems.Add(new AiServiceGpaTrendItemDto(
                            SemesterLabel(sem), semGpa.Value, _gpaCalculator.CalculateGpa4(semBest),
                            semBest.Where(c => c.CountsTowardGpa).Sum(c => c.Credits), false));
                    }
                }
            }

            // Select weak courses (e.g. courseScore < 7.0)
            weakCourses = bestAttempts
                .Where(c => c.CountsTowardGpa && c.Score!.CourseScore!.Value < 7.0m)
                .Select(c => new AiServiceCourseItemDto(c.CourseCode, c.CourseName, c.Score!.CourseScore!.Value))
                .ToList();
        }

        var contextDto = new AiServiceAcademicContextDto(
            currentGpa,
            completedCredits,
            requiredCredits,
            trendItems,
            weakCourses,
            currentGpa4,
            courseRecords,
            inProgressCourses
        );

        // Fetch recent messages for history mapping (anonymized)
        var historyDtos = conversation.Messages
            .OrderBy(m => m.CreatedAt)
            .TakeLast(10) // Only send recent 10 messages context for performance
            .Select(m => new AiServiceChatMessageDto(m.Role, m.Content))
            .ToList();

        var attachments = request.Attachments ?? Array.Empty<ChatAttachment>();
        var storedContent = request.Message.Trim();
        if (attachments.Count > 0)
        {
            var names = string.Join(", ", attachments.Select(a => SafeFileName(a.FileName)));
            storedContent = string.IsNullOrEmpty(storedContent)
                ? $"📎 {names}"
                : $"{storedContent}\n\n📎 {names}";
        }

        // Name a freshly started conversation after its first question
        if (conversation.Messages.Count == 0)
        {
            var firstLine = storedContent.Split('\n')[0].Trim();
            conversation.Title = firstLine.Length > 60 ? firstLine[..57].TrimEnd() + "..." : firstLine;
        }

        // Save User Message before calling the AI so it is not lost if the AI service is down
        var userMsg = new ConversationMessage
        {
            ConversationId = conversation.Id,
            Role = "user",
            Content = storedContent,
            CreatedAt = DateTime.UtcNow
        };
        _context.ConversationMessages.Add(userMsg);
        conversation.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        // Call Python FastAPI microservice
        AiServiceResponseDto responseDto;
        try
        {
            responseDto = await _aiClient.GetChatResponseAsync(
                string.IsNullOrWhiteSpace(request.Message)
                    ? (preferredLang == "vi" ? "Hãy xem tệp đính kèm và nhận xét giúp mình." : "Please review the attached file(s).")
                    : request.Message,
                preferredLang,
                contextDto,
                historyDtos,
                new AiChatOptions(
                    attachments
                        .Select(a => new AiServiceAttachmentDto(
                            SafeFileName(a.FileName), ChatAttachmentRules.DetectMimeType(a.Data)!, Convert.ToBase64String(a.Data)))
                        .ToList(),
                    string.IsNullOrWhiteSpace(request.AssistantName) ? null : request.AssistantName.Trim()),
                cancellationToken
            );
        }
        catch (Exception ex) when (ex is HttpRequestException || (ex is TaskCanceledException && !cancellationToken.IsCancellationRequested))
        {
            throw new ServiceUnavailableException(
                preferredLang == "vi"
                    ? "Cố vấn AI đang tạm thời không phản hồi. Vui lòng thử lại sau ít phút."
                    : "The AI Advisor is temporarily unavailable. Please try again in a few minutes.",
                ex);
        }

        // Save Assistant Message
        var assistantMsg = new ConversationMessage
        {
            ConversationId = conversation.Id,
            Role = "assistant",
            Content = responseDto.Response,
            CreatedAt = DateTime.UtcNow.AddMilliseconds(50) // slightly offset to ensure order
        };
        _context.ConversationMessages.Add(assistantMsg);

        // Update conversation Timestamp
        conversation.UpdatedAt = DateTime.UtcNow;
        _context.Conversations.Update(conversation);

        await _context.SaveChangesAsync(cancellationToken);

        return new ConversationMessageDto(assistantMsg.Role, assistantMsg.Content, assistantMsg.CreatedAt, responseDto.Mood ?? "neutral");
    }

    private static string SafeFileName(string fileName)
    {
        // Split on both separators: Path.GetFileName ignores backslashes on Linux
        var name = (fileName ?? string.Empty).Split('/', '\\')[^1].Trim();
        name = new string(name.Where(ch => !char.IsControl(ch)).ToArray());
        return string.IsNullOrEmpty(name) ? "file" : (name.Length > 80 ? name[..80] : name);
    }

    /// <summary>
    /// Unambiguous semester name for the AI, e.g. "Năm 2 - Học kỳ 1" (semester names like "1" repeat every year).
    /// </summary>
    internal static string SemesterLabel(Semester semester)
    {
        var name = semester.SemesterName.Trim();
        if (name.All(char.IsDigit))
        {
            name = "Học kỳ " + name;
        }

        return semester.AcademicYear is { } year ? $"{year.YearName.Trim()} - {name}" : name;
    }
}
