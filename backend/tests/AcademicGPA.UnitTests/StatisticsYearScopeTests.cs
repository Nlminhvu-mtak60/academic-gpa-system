using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using AcademicGPA.Application.Common.Exceptions;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Infrastructure.Persistence;
using AcademicGPA.Infrastructure.Services;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace AcademicGPA.UnitTests;

/// <summary>
/// Statistics filtered to one academic year (?academicYearId=) versus the whole program.
/// Fixture: 2023-2024 is an imported year (30 credits, GPA 7.0); 2024-2025 has CS101 (B, 8.0) and CS102 (F, 3.0).
/// </summary>
public class StatisticsYearScopeTests
{
    private readonly ApplicationDbContext _context = new(new DbContextOptionsBuilder<ApplicationDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString())
        .Options);

    private readonly Guid _userId = Guid.NewGuid();
    private readonly AcademicYear _importedYear;
    private readonly AcademicYear _detailedYear;
    private readonly StatisticsService _service;

    public StatisticsYearScopeTests()
    {
        var profile = new StudentProfile
        {
            UserId = _userId, StudentCode = "S1", UniversityName = "U", MajorName = "M", EnrollmentYear = 2023, TotalRequiredCredits = 120
        };
        _importedYear = new AcademicYear
        {
            StudentProfileId = profile.Id, YearName = "2023-2024", StartYear = 2023, EndYear = 2024, SortOrder = 0,
            IsImported = true, ImportedCredits = 30, ImportedGpa10 = 7.0m, ImportedGpa4 = 3.0m
        };
        _detailedYear = new AcademicYear
        {
            StudentProfileId = profile.Id, YearName = "2024-2025", StartYear = 2024, EndYear = 2025, SortOrder = 1, IsCurrent = true
        };
        var semester = new Semester { AcademicYearId = _detailedYear.Id, SemesterName = "HK1", SortOrder = 0 };
        var pass = new Course { SemesterId = semester.Id, CourseCode = "CS101", CourseName = "Intro", Credits = 3 };
        pass.Score = new Score { CourseId = pass.Id, CourseScore = 8.0m, Gpa4Value = 3.5m, IsPass = true, LetterGrade = "B+" };
        var fail = new Course { SemesterId = semester.Id, CourseCode = "CS102", CourseName = "Algo", Credits = 4 };
        fail.Score = new Score { CourseId = fail.Id, CourseScore = 3.0m, Gpa4Value = 0m, IsPass = false, LetterGrade = "F" };

        _context.StudentProfiles.Add(profile);
        _context.AcademicYears.AddRange(_importedYear, _detailedYear);
        _context.Semesters.Add(semester);
        _context.Courses.AddRange(pass, fail);
        _context.SaveChanges();

        _service = new StatisticsService(_context, new GpaCalculator());
    }

    [Fact]
    public async Task CreditProgress_ShouldSplitYearCredits_FromGraduationProgress()
    {
        var whole = await _service.GetCreditProgressAsync(_userId, null, CancellationToken.None);
        var year = await _service.GetCreditProgressAsync(_userId, _detailedYear.Id, CancellationToken.None);
        var imported = await _service.GetCreditProgressAsync(_userId, _importedYear.Id, CancellationToken.None);

        whole.CompletedCredits.Should().Be(33);
        year.CompletedCredits.Should().Be(3);
        year.FailedCredits.Should().Be(4);
        imported.CompletedCredits.Should().Be(30);

        // Graduation progress is the same whatever year is selected
        foreach (var result in new[] { whole, year, imported })
        {
            result.CumulativeCompletedCredits.Should().Be(33);
            result.RemainingCredits.Should().Be(87);
        }
    }

    [Fact]
    public async Task GpaTrend_ShouldOnlyReturnSelectedYear_ButKeepCumulativeFromEarlierYears()
    {
        var trend = await _service.GetGpaTrendAsync(_userId, _detailedYear.Id, CancellationToken.None);

        trend.Should().ContainSingle();
        trend[0].SemesterName.Should().Be("HK1");
        // (8.0*3 + 3.0*4) / 7 = 5.14 for the semester; with the imported year: (36 + 7.0*30) / 37 = 6.65
        trend[0].Gpa10.Should().Be(5.14m);
        trend[0].CumulativeGpa10.Should().Be(6.65m);
    }

    [Fact]
    public async Task GradeDistributionAndStrengths_ShouldOnlyCountCoursesOfSelectedYear()
    {
        var importedDist = await _service.GetGradeDistributionAsync(_userId, _importedYear.Id, CancellationToken.None);
        var yearDist = await _service.GetGradeDistributionAsync(_userId, _detailedYear.Id, CancellationToken.None);
        var importedStrengths = await _service.GetStrengthsWeaknessesAsync(_userId, _importedYear.Id, CancellationToken.None);

        (importedDist.Aplus + importedDist.A + importedDist.Bplus + importedDist.F).Should().Be(0);
        yearDist.Bplus.Should().Be(1);
        yearDist.F.Should().Be(1);
        importedStrengths.StrongestCourses.Should().BeEmpty();
    }

    [Fact]
    public async Task UnknownOrForeignYear_ShouldBeNotFound()
    {
        var act = () => _service.GetGradeDistributionAsync(_userId, Guid.NewGuid(), CancellationToken.None);

        await act.Should().ThrowAsync<NotFoundException>();
    }
}
