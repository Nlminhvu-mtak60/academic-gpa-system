using System.Collections.Generic;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Infrastructure.Services;
using FluentAssertions;
using Xunit;

namespace AcademicGPA.UnitTests;

public class GpaAggregateTests
{
    private readonly GpaCalculator _calculator = new();

    [Fact]
    public void CalculateAggregate_ShouldUseImportedYearTotals_WhenOnlyHistoricalYearExists()
    {
        var year = new AcademicYear { YearName = "2023-2024", IsImported = true, ImportedCredits = 30, ImportedGpa10 = 8.0m, ImportedGpa4 = 3.2m };

        var result = _calculator.CalculateAggregate(new[] { year });

        result.Gpa10.Should().Be(8.0m);
        result.Gpa4.Should().Be(3.2m);
        result.PassedCredits.Should().Be(30);
        result.TotalCredits.Should().Be(30);
    }

    [Fact]
    public void CalculateAggregate_ShouldWeightImportedSemestersWithDetailedCourses()
    {
        var importedSemester = new Semester { SemesterName = "HK1", IsImported = true, ImportedCredits = 15, ImportedGpa10 = 8.0m, ImportedGpa4 = 3.5m };
        var detailedSemester = new Semester
        {
            SemesterName = "HK2",
            Courses = new List<Course>
            {
                new() { CourseCode = "CS101", Credits = 5, Score = new Score { CourseScore = 6.0m, Gpa4Value = 2.0m, IsPass = true } }
            }
        };
        var year = new AcademicYear { YearName = "2023-2024", Semesters = new List<Semester> { importedSemester, detailedSemester } };

        var result = _calculator.CalculateAggregate(new[] { year });

        // (8.0*15 + 6.0*5) / 20 = 7.5 ; (3.5*15 + 2.0*5) / 20 = 3.125 -> 3.13
        result.Gpa10.Should().Be(7.5m);
        result.Gpa4.Should().Be(3.13m);
        result.PassedCredits.Should().Be(20);
    }

    [Fact]
    public void CalculateAggregate_ShouldNotDoubleCountSemestersOfImportedYear()
    {
        var year = new AcademicYear
        {
            YearName = "2023-2024",
            IsImported = true,
            ImportedCredits = 30,
            ImportedGpa10 = 8.0m,
            ImportedGpa4 = 3.2m,
            Semesters = new List<Semester> { new() { SemesterName = "HK1", IsImported = true, ImportedCredits = 15, ImportedGpa10 = 5.0m, ImportedGpa4 = 1.5m } }
        };

        var result = _calculator.CalculateAggregate(new[] { year });

        result.Gpa10.Should().Be(8.0m);
        result.PassedCredits.Should().Be(30);
    }

    [Fact]
    public void CalculateAggregate_ShouldReturnNullGpa_WhenNoData()
    {
        var result = _calculator.CalculateAggregate(new[] { new AcademicYear { YearName = "2024-2025" } });

        result.Gpa10.Should().BeNull();
        result.Gpa4.Should().BeNull();
        result.PassedCredits.Should().Be(0);
    }
}
