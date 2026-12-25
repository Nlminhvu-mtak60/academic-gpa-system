using AcademicGPA.Domain.Entities;
using AcademicGPA.Infrastructure.Persistence;
using AcademicGPA.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AcademicGPA.UnitTests;

public class ScoreResultRepairTests
{
    [Theory]
    [InlineData(3.9, null, null, false, "F")] // missing classification must not turn a fail into a pass
    [InlineData(3.9, true, "Poor", false, "F")] // damage left by the old startup script
    [InlineData(4.0, false, "Weak", true, "D")]
    [InlineData(8.6, null, null, true, "A")]
    public async Task RunAsync_ShouldDeriveResultFromCourseScore(
        double courseScore, bool? isPass, string? classification, bool expectedPass, string expectedLetter)
    {
        using var context = CreateContext();
        var score = new Score { CourseId = Guid.NewGuid(), CourseScore = (decimal)courseScore, IsPass = isPass, AcademicClassification = classification };
        context.Scores.Add(score);
        await context.SaveChangesAsync();

        (await ScoreResultRepair.RunAsync(context, new GpaCalculator())).Should().Be(1);

        score.IsPass.Should().Be(expectedPass);
        score.LetterGrade.Should().Be(expectedLetter);
        score.AcademicClassification.Should().NotBeNull();
        (await ScoreResultRepair.RunAsync(context, new GpaCalculator())).Should().Be(0, "a repaired score is consistent");
    }

    [Fact]
    public async Task RunAsync_ShouldIgnoreUngradedScores()
    {
        using var context = CreateContext();
        var score = new Score { CourseId = Guid.NewGuid() };
        context.Scores.Add(score);
        await context.SaveChangesAsync();

        (await ScoreResultRepair.RunAsync(context, new GpaCalculator())).Should().Be(0);
        score.IsPass.Should().BeNull();
    }

    private static ApplicationDbContext CreateContext() => new(new DbContextOptionsBuilder<ApplicationDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString())
        .Options);
}
