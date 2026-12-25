using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.AiAdvisor;
using AcademicGPA.Application.Features.AiAdvisor.DTOs;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Domain.Enums;
using AcademicGPA.Infrastructure.Persistence;
using AcademicGPA.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using Xunit;

namespace AcademicGPA.UnitTests;

/// <summary>
/// The AI advisor must see every semester (including ones imported as totals) and can receive attached files.
/// </summary>
public class AiAdvisorContextAndAttachmentTests
{
    private static readonly byte[] PngBytes = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x01 };
    private static readonly byte[] PdfBytes = Encoding.ASCII.GetBytes("%PDF-1.7 test");

    private readonly ApplicationDbContext _context = new(new DbContextOptionsBuilder<ApplicationDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString())
        .Options);

    private readonly Guid _userId = Guid.NewGuid();
    private readonly Guid _conversationId = Guid.NewGuid();

    private AiServiceAcademicContextDto? _sentContext;
    private string? _sentMessage;
    private IReadOnlyList<AiServiceAttachmentDto>? _sentAttachments;

    public AiAdvisorContextAndAttachmentTests()
    {
        var user = new User { Id = _userId, Email = "s@x.com", PasswordHash = "h", FirstName = "S", LastName = "T", Role = UserRole.Student, IsActive = true };
        var profile = new StudentProfile { UserId = _userId, StudentCode = "S1", UniversityName = "U", MajorName = "M", EnrollmentYear = 2024, TotalRequiredCredits = 120 };

        // Mirrors a real record: 3 semesters imported as totals, 2 entered course by course
        var year1 = new AcademicYear { StudentProfile = profile, YearName = "Năm 1", StartYear = 2024, EndYear = 2025, SortOrder = 0 };
        var y1s2 = new Semester { AcademicYear = year1, SemesterName = "Học kỳ 2", SortOrder = 1, IsImported = true, ImportedCredits = 20, ImportedGpa10 = 7.84m, ImportedGpa4 = 3.2m };
        var y1s1 = new Semester { AcademicYear = year1, SemesterName = "1", SortOrder = 0, IsImported = true, ImportedCredits = 14, ImportedGpa10 = 7.69m, ImportedGpa4 = 3.1m };
        var year2 = new AcademicYear { StudentProfile = profile, YearName = "Năm 2", StartYear = 2025, EndYear = 2026, SortOrder = 1 };
        var y2s1 = new Semester { AcademicYear = year2, SemesterName = "1", SortOrder = 0, IsImported = true, ImportedCredits = 23, ImportedGpa10 = 7.03m, ImportedGpa4 = 2.9m };
        var y2s2 = new Semester { AcademicYear = year2, SemesterName = "2", SortOrder = 1 };
        var year3 = new AcademicYear { StudentProfile = profile, YearName = "Năm 3", StartYear = 2026, EndYear = 2027, SortOrder = 2, IsCurrent = true };
        var y3s1 = new Semester { AcademicYear = year3, SemesterName = "HK 1", SortOrder = 0 };

        var c1 = new Course { Semester = y2s2, CourseCode = "CS201", CourseName = "Data Structures", Credits = 3 };
        c1.Score = new Score { Course = c1, CourseScore = 8.0m, Gpa4Value = 3.5m, LetterGrade = "B+", IsPass = true };
        var c2 = new Course { Semester = y3s1, CourseCode = "CS301", CourseName = "Networks", Credits = 3 };
        c2.Score = new Score { Course = c2, CourseScore = 6.0m, Gpa4Value = 2.0m, LetterGrade = "C", IsPass = true };

        _context.Users.Add(user);
        _context.StudentProfiles.Add(profile);
        _context.AcademicYears.AddRange(year1, year2, year3);
        _context.Semesters.AddRange(y1s2, y1s1, y2s1, y2s2, y3s1);
        _context.Courses.AddRange(c1, c2);
        _context.Conversations.Add(new Conversation { Id = _conversationId, UserId = _userId, Title = "New" });
        _context.SaveChanges();
    }

    private SendMessageCommandHandler CreateHandler()
    {
        var user = new Mock<ICurrentUserService>();
        user.Setup(u => u.UserId).Returns(_userId.ToString());

        var ai = new Mock<IAiAdvisorServiceClient>();
        ai.Setup(c => c.GetChatResponseAsync(
                It.IsAny<string>(), It.IsAny<string>(), It.IsAny<AiServiceAcademicContextDto>(),
                It.IsAny<IEnumerable<AiServiceChatMessageDto>>(), It.IsAny<AiChatOptions>(), It.IsAny<CancellationToken>()))
            .Callback<string, string, AiServiceAcademicContextDto, IEnumerable<AiServiceChatMessageDto>, AiChatOptions, CancellationToken>(
                (message, _, ctx, _, options, _) => { _sentMessage = message; _sentContext = ctx; _sentAttachments = options.Attachments; })
            .ReturnsAsync(new AiServiceResponseDto("OK", 10, "Gemini", "proud"));

        return new SendMessageCommandHandler(_context, user.Object, ai.Object, new GpaCalculator(), Mock.Of<IConsentService>());
    }

    [Fact]
    public async Task Context_ShouldIncludeImportedSemesters_InChronologicalOrder()
    {
        await CreateHandler().Handle(new SendMessageCommand(_conversationId, "Phân tích kết quả"), CancellationToken.None);

        var ctx = _sentContext!;
        ctx.GpaTrend.Select(t => t.SemesterName).Should().Equal(
            "Năm 1 - Học kỳ 1", "Năm 1 - Học kỳ 2", "Năm 2 - Học kỳ 1", "Năm 2 - Học kỳ 2", "Năm 3 - HK 1");
        ctx.GpaTrend.Select(t => t.IsImported).Should().Equal(true, true, true, false, false);
        ctx.GpaTrend[0].Credits.Should().Be(14);

        // (7.69*14 + 7.84*20 + 7.03*23 + 8*3 + 6*3) / 63 = 468.15 / 63 = 7.43
        ctx.TotalCreditsCompleted.Should().Be(63);
        ctx.CurrentCumulativeGpa.Should().Be(7.43m);
        ctx.Courses!.Select(c => c.SemesterName).Should().BeEquivalentTo("Năm 2 - Học kỳ 2", "Năm 3 - HK 1");
    }

    [Fact]
    public async Task Attachments_ShouldBeForwardedAsBase64_AndOnlyTheirNamesStored()
    {
        var files = new List<ChatAttachment>
        {
            new("C:\\fake\\bang-diem.png", "image/png", PngBytes),
            new("lich-thi.pdf", "application/octet-stream", PdfBytes),
        };

        var reply = await CreateHandler().Handle(new SendMessageCommand(_conversationId, "", files, "Bơ"), CancellationToken.None);

        reply.Mood.Should().Be("proud");

        _sentAttachments!.Select(a => (a.FileName, a.MimeType)).Should().Equal(
            ("bang-diem.png", "image/png"), ("lich-thi.pdf", "application/pdf"));
        _sentAttachments![0].Data.Should().Be(Convert.ToBase64String(PngBytes));
        _sentMessage.Should().NotBeNullOrWhiteSpace();

        var stored = await _context.ConversationMessages.SingleAsync(m => m.Role == "user");
        stored.Content.Should().Be("📎 bang-diem.png, lich-thi.pdf");
    }

    [Fact]
    public void Validator_ShouldRejectFakeImages_TooManyFiles_AndEmptyMessagesWithoutFiles()
    {
        var validator = new SendMessageCommandValidator();
        var id = Guid.NewGuid();

        validator.Validate(new SendMessageCommand(id, "", new[] { new ChatAttachment("a.png", "image/png", PngBytes) }))
            .IsValid.Should().BeTrue();
        validator.Validate(new SendMessageCommand(id, ""))
            .IsValid.Should().BeFalse();
        validator.Validate(new SendMessageCommand(id, "hi", new[] { new ChatAttachment("a.png", "image/png", Encoding.ASCII.GetBytes("<script>")) }))
            .IsValid.Should().BeFalse();
        validator.Validate(new SendMessageCommand(id, "hi", Enumerable.Repeat(new ChatAttachment("a.pdf", "application/pdf", PdfBytes), 4).ToList()))
            .IsValid.Should().BeFalse();
        validator.Validate(new SendMessageCommand(id, "hi", new[] { new ChatAttachment("big.pdf", "application/pdf", new byte[ChatAttachmentRules.MaxFileBytes + 1]) }))
            .IsValid.Should().BeFalse();
    }
}
