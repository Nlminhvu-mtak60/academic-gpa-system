using System;
using System.Collections.Generic;

namespace AcademicGPA.Application.Features.AiAdvisor.DTOs;

public record AiServiceGpaTrendItemDto(
    string SemesterName,
    decimal Gpa,
    decimal? Gpa4 = null,
    int? Credits = null,
    bool IsImported = false
);

public record AiServiceCourseItemDto(
    string CourseCode,
    string CourseName,
    decimal Score
);

public record AiServiceCourseRecordDto(
    string CourseCode,
    string CourseName,
    int Credits,
    string SemesterName,
    decimal? Score,
    string? LetterGrade,
    decimal? Gpa4,
    bool? IsPass
);

public record AiServiceInProgressCourseDto(
    string CourseCode,
    string CourseName,
    int Credits,
    string SemesterName,
    decimal? AttendanceScore,
    decimal? ContinuousScore,
    int AttendanceWeight = 10,
    int ContinuousWeight = 30,
    int FinalWeight = 60
);

public record AiServiceAcademicContextDto(
    decimal CurrentCumulativeGpa,
    int TotalCreditsCompleted,
    int TotalCreditsRequired,
    List<AiServiceGpaTrendItemDto> GpaTrend,
    List<AiServiceCourseItemDto> WeakCourses,
    decimal? CurrentCumulativeGpa4 = null,
    List<AiServiceCourseRecordDto>? Courses = null,
    List<AiServiceInProgressCourseDto>? InProgressCourses = null
);

/// <summary>
/// A file sent with a chat message (image or PDF). Forwarded to the AI service, never stored.
/// </summary>
public record ChatAttachment(string FileName, string ContentType, byte[] Data);

/// <summary>
/// Attachment as sent to the AI service (base64 payload).
/// </summary>
public record AiServiceAttachmentDto(string FileName, string MimeType, string Data);

/// <summary>
/// Optional extras for a chat call: attached files and the name the student gave their owl companion.
/// </summary>
public record AiChatOptions(IReadOnlyList<AiServiceAttachmentDto> Attachments, string? AssistantName = null);

public record AiServiceChatMessageDto(
    string Role,
    string Content
);

public record AiServiceResponseDto(
    string Response,
    int TokensUsed,
    string Provider,
    string? Mood = null
);

public record AiPredictResponseDto(
    decimal TargetScoreThreshold,
    decimal RequiredFinalExamScore,
    string Feasibility,
    string Advice
);

public record ConversationDto(
    Guid Id,
    string Title,
    DateTime CreatedAt,
    DateTime UpdatedAt
);

public record ConversationMessageDto(
    string Role,
    string Content,
    DateTime CreatedAt,
    string? Mood = null
);

public record StartConversationRequest(
    string Title
);

public record SendMessageRequest(
    string Message,
    string? AssistantName = null
);
