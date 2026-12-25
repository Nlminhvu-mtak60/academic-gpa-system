using System;
using System.Linq;
using AcademicGPA.Application.Features.Courses.Commands.CreateCourse;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Domain.ValueObjects;
using AcademicGPA.Infrastructure.Persistence;
using AcademicGPA.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AcademicGPA.UnitTests;

/// <summary>
/// Custom component weights, courses excluded from GPA, and retake suggestions.
/// </summary>
public class CourseWeightsAndRetakeTests
{
    private readonly GpaCalculator _calculator = new();

    [Fact]
    public void CalculateCourseScore_ShouldUseCustomWeights()
    {
        // 8*0.2 + 7*0.3 + 6*0.5 = 1.6 + 2.1 + 3.0 = 6.7
        _calculator.CalculateCourseScore(8m, 7m, 6m, new ScoreWeights(20, 30, 50)).Should().Be(6.7m);

        // Default overload keeps 10/30/60
        _calculator.CalculateCourseScore(8m, 7m, 6m).Should().Be(6.5m);
    }

    [Fact]
    public void CalculateCourseScore_ShouldNotRequireComponentsWithZeroWeight()
    {
        var finalOnly = new ScoreWeights(0, 0, 100);

        _calculator.CalculateCourseScore(null, null, 7.5m, finalOnly).Should().Be(7.5m);
        _calculator.CalculateCourseScore(null, null, null, finalOnly).Should().BeNull();
        _calculator.CalculateCourseScore(null, 8m, 7m, new ScoreWeights(10, 30, 60)).Should().BeNull();
    }

    [Fact]
    public void ApplyCourseResult_ShouldRegradeWhenWeightsChange()
    {
        var score = new Score { AttendanceScore = 10m, ContinuousScore = 10m, FinalExamScore = 3m };

        _calculator.ApplyCourseResult(score, ScoreWeights.Default);
        score.CourseScore.Should().Be(5.8m); // 1 + 3 + 1.8
        score.LetterGrade.Should().Be("C");

        _calculator.ApplyCourseResult(score, new ScoreWeights(0, 0, 100));
        score.CourseScore.Should().Be(3.0m);
        score.LetterGrade.Should().Be("F");
        score.IsPass.Should().BeFalse();
    }

    [Theory]
    [InlineData(10, 30, 60, true)]
    [InlineData(0, 0, 100, true)]
    [InlineData(20, 30, 40, false)] // sum 90
    [InlineData(-10, 50, 60, false)]
    public void CreateCourseValidator_ShouldRequireWeightsAddingUpTo100(int a, int c, int f, bool expectedValid)
    {
        var command = new CreateCourseCommand(Guid.NewGuid(), "CS101", "Intro", 3, false, null, false, a, c, f);

        new CreateCourseCommandValidator().Validate(command).IsValid.Should().Be(expectedValid);
    }

    [Fact]
    public void Aggregate_ShouldIgnoreExcludedCoursesForGpa_ButCountTheirCredits()
    {
        var year = YearWith(
            Graded("CS101", 3, 8.0m, 3.5m),
            Graded("PE101", 2, 4.0m, 1.0m, excluded: true));

        var aggregate = _calculator.CalculateAggregate(new[] { year });

        aggregate.Gpa10.Should().Be(8.0m);
        aggregate.Gpa4.Should().Be(3.5m);
        aggregate.GradedCredits.Should().Be(3);
        aggregate.PassedCredits.Should().Be(5);
    }

    [Fact]
    public void RankRetakeImpact_ShouldRankByGpaGain_AndSkipExcludedOrAlreadyGoodCourses()
    {
        var year = YearWith(
            Graded("MATH1", 4, 5.0m, 1.5m),  // gain (8-5)*4 = 12
            Graded("PHYS1", 2, 3.0m, 0m),    // gain (8-3)*2 = 10, failed
            Graded("CS101", 3, 9.0m, 4.0m),  // already above target
            Graded("PE101", 2, 4.0m, 1.0m, excluded: true));

        // Current: (20 + 6 + 27) / 9 = 5.89
        var impacts = _calculator.RankRetakeImpact(new[] { year }, 8.0m);

        impacts.Select(i => i.CourseCode).Should().Equal("MATH1", "PHYS1");
        impacts[0].NewGpa10.Should().Be(7.22m);     // (53 + 12) / 9
        impacts[0].Gpa10Gain.Should().Be(1.33m);    // 7.22 - 5.89
        impacts[0].NewGpa4.Should().Be(2.89m);      // (6 + 0 + 12 + (3.5-1.5)*4) / 9 = 26 / 9
        impacts[1].IsFailed.Should().BeTrue();
        impacts[1].NewGpa10.Should().Be(7.0m);      // (53 + 10) / 9
    }

    [Fact]
    public void RankRetakeImpact_ShouldBeEmpty_WhenNothingIsGraded()
    {
        _calculator.RankRetakeImpact(new[] { YearWith() }, 8.0m).Should().BeEmpty();
    }

    [Fact]
    public void PostgresModelSnapshot_ShouldMatchTheModel()
    {
        // Migrations are applied in production; a model change without a matching migration would fail at startup
        using var context = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseNpgsql("Host=localhost;Database=unused")
            .Options);

        context.Database.HasPendingModelChanges().Should().BeFalse();
    }

    [Theory]
    [InlineData(nameof(Course.AttendanceWeight))]
    [InlineData(nameof(Course.ContinuousWeight))]
    [InlineData(nameof(Course.FinalWeight))]
    public void WeightColumns_ShouldHaveNoStoreDefault_SoAZeroWeightIsSaved(string propertyName)
    {
        // With a store default EF skips CLR-default values (0) on insert and the database writes its default instead
        using var context = new ApplicationDbContext(new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseNpgsql("Host=localhost;Database=unused")
            .Options);

        var property = context.Model.FindEntityType(typeof(Course))!.FindProperty(propertyName)!;

        property.ValueGenerated.Should().Be(Microsoft.EntityFrameworkCore.Metadata.ValueGenerated.Never);
    }

    [Fact]
    public void PredictFinalScore_ShouldUseWeights_AndNeverFallShortOfTheTarget()
    {
        // 6*0.4 + F*0.6 >= 7.0 -> F >= 7.67; a final of 7.5 only gives 6.9, so 8.0 is required
        var result = new PredictionService().PredictFinalScore(0m, 6m, "B", new ScoreWeights(0, 40, 60));

        result.RequiredFinalExamScore.Should().Be(8.0m);
        result.Feasibility.Should().Be("Achievable");
    }

    private static AcademicYear YearWith(params Course[] courses)
    {
        var year = new AcademicYear { YearName = "2024-2025", StartYear = 2024, EndYear = 2025 };
        var semester = new Semester { AcademicYearId = year.Id, SemesterName = "HK1", AcademicYear = year };
        foreach (var course in courses)
        {
            course.SemesterId = semester.Id;
            semester.Courses.Add(course);
        }

        year.Semesters.Add(semester);
        return year;
    }

    private static Course Graded(string code, int credits, decimal score, decimal gpa4, bool excluded = false)
    {
        var course = new Course { CourseCode = code, CourseName = code, Credits = credits, ExcludeFromGpa = excluded };
        course.Score = new Score
        {
            CourseId = course.Id,
            CourseScore = score,
            Gpa4Value = gpa4,
            IsPass = score >= 4.0m,
            LetterGrade = new GpaCalculator().MapToGradeResult(score).LetterGrade
        };
        return course;
    }
}
