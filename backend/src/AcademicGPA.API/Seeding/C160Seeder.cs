using System.Text.Json;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Domain.Entities;
using AcademicGPA.Domain.Enums;
using AcademicGPA.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Serilog;

namespace AcademicGPA.API.Seeding;

/// <summary>
/// One-off import of the C160 class transcript (prepared as JSON from "Điểm c160.xlsx").
/// Run with: dotnet run -- --seed-c160 path/to/c160.json. Students whose email already exists are skipped.
/// </summary>
public static class C160Seeder
{
    private const int TotalRequiredCredits = 200;

    private record CourseRow(string Name, int Credits, decimal? Score);
    private record SemesterRow(int Semester, decimal? ExcelAvg, List<CourseRow> Courses);
    private record YearRow(int Index, int StartYear, List<SemesterRow> Semesters);
    private record StudentRow(int Stt, string FullName, string FirstName, string LastName, string Email,
        string Password, string StudentCode, List<YearRow> Years);

    public static async Task RunAsync(IServiceProvider rootServices, string jsonPath)
    {
        var students = JsonSerializer.Deserialize<List<StudentRow>>(
            await File.ReadAllTextAsync(jsonPath),
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

        using var scope = rootServices.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        var gpa = scope.ServiceProvider.GetRequiredService<IGpaCalculator>();

        foreach (var s in students)
        {
            var email = s.Email.ToLowerInvariant();
            if (await context.Users.IgnoreQueryFilters().AnyAsync(u => u.Email == email))
            {
                await AddMissingCoursesAsync(context, gpa, s);
                continue;
            }

            // One SaveChanges per student: atomic without an explicit transaction (which the retry strategy forbids)
            var user = new User
            {
                Email = email,
                PasswordHash = hasher.HashPassword(s.Password),
                FirstName = s.FirstName,
                LastName = s.LastName,
                Role = UserRole.Student,
                IsActive = true,
                IsEmailVerified = true,
                ForcePasswordChange = true,
                OnboardingCompletedAt = DateTime.UtcNow
            };
            var profile = new StudentProfile
            {
                UserId = user.Id,
                StudentCode = s.StudentCode,
                EnrollmentYear = s.Years.Min(y => y.StartYear),
                TotalRequiredCredits = TotalRequiredCredits
            };
            context.Users.Add(user);
            context.StudentProfiles.Add(profile);

            var lastYearIndex = s.Years.Max(y => y.Index);
            var courseNo = 0;
            foreach (var y in s.Years.OrderBy(y => y.Index))
            {
                var isCurrent = y.Index == lastYearIndex;
                var year = new AcademicYear
                {
                    StudentProfileId = profile.Id,
                    YearName = $"{y.StartYear}-{y.StartYear + 1}",
                    StartYear = y.StartYear,
                    EndYear = y.StartYear + 1,
                    StartDate = new DateTime(y.StartYear, 9, 1, 0, 0, 0, DateTimeKind.Utc),
                    EndDate = new DateTime(y.StartYear + 1, 6, 30, 0, 0, 0, DateTimeKind.Utc),
                    Status = isCurrent ? "Current" : "Completed",
                    IsCurrent = isCurrent,
                    SortOrder = y.Index - 1
                };
                context.AcademicYears.Add(year);

                foreach (var sem in y.Semesters.OrderBy(x => x.Semester))
                {
                    var semester = new Semester
                    {
                        AcademicYearId = year.Id,
                        SemesterName = $"Học kỳ {sem.Semester}",
                        SortOrder = sem.Semester - 1
                    };
                    context.Semesters.Add(semester);

                    foreach (var c in sem.Courses)
                    {
                        AddCourse(context, gpa, semester.Id, ++courseNo, c);
                    }
                }
            }

            await context.SaveChangesAsync();
            Log.Information("C160: seeded {Email} ({Courses} courses).", email, courseNo);
        }
    }

    /// <summary>
    /// For an already seeded student, adds the transcript courses its semesters do not have yet.
    /// </summary>
    private static async Task AddMissingCoursesAsync(ApplicationDbContext context, IGpaCalculator gpa, StudentRow s)
    {
        var email = s.Email.ToLowerInvariant();
        var semesters = await context.Semesters
            .Where(x => x.AcademicYear.StudentProfile.User.Email == email)
            .Select(x => new { x.Id, x.SemesterName, x.AcademicYear.YearName, Names = x.Courses.Select(c => c.CourseName).ToList() })
            .ToListAsync();
        var codes = await context.Courses.IgnoreQueryFilters()
            .Where(c => c.Semester.AcademicYear.StudentProfile.User.Email == email)
            .Select(c => c.CourseCode)
            .ToListAsync();
        var courseNo = codes.Select(c => int.TryParse(c.Replace("C160-", ""), out var n) ? n : 0).DefaultIfEmpty().Max();

        var added = 0;
        foreach (var y in s.Years)
        {
            foreach (var sem in y.Semesters)
            {
                var target = semesters.FirstOrDefault(x =>
                    x.YearName == $"{y.StartYear}-{y.StartYear + 1}" && x.SemesterName == $"Học kỳ {sem.Semester}");
                if (target == null) continue;

                foreach (var c in sem.Courses.Where(c => !target.Names.Contains(c.Name)))
                {
                    AddCourse(context, gpa, target.Id, ++courseNo, c);
                    added++;
                }
            }
        }

        await context.SaveChangesAsync();
        Log.Information("C160: {Email} already exists, added {Count} missing course(s).", email, added);
    }

    private static void AddCourse(ApplicationDbContext context, IGpaCalculator gpa, Guid semesterId, int courseNo, CourseRow c)
    {
        // Same-named courses in different semesters are distinct courses in the transcript,
        // so every course gets its own code to keep FilterBestAttempts from merging them
        var course = new Course
        {
            SemesterId = semesterId,
            CourseCode = $"C160-{courseNo:D3}",
            CourseName = c.Name,
            Credits = c.Credits,
            AttendanceWeight = 0,
            ContinuousWeight = 0,
            FinalWeight = 100
        };
        context.Courses.Add(course);

        // A course without a score is left blank, like one added from the UI
        if (c.Score is not { } value) return;

        // The transcript holds final course scores: store them as-is, without the half-point rounding
        var grade = gpa.MapToGradeResult(value);
        context.Scores.Add(new Score
        {
            CourseId = course.Id,
            FinalExamScore = value,
            CourseScore = value,
            LetterGrade = grade.LetterGrade,
            Gpa4Value = grade.Gpa4Value,
            AcademicClassification = grade.AcademicClassification,
            IsPass = grade.IsPass
        });
    }
}
