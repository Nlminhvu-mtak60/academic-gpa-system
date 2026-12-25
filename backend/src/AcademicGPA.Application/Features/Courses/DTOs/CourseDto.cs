using System;
using AcademicGPA.Application.Features.Scores.DTOs;
using AcademicGPA.Domain.ValueObjects;

namespace AcademicGPA.Application.Features.Courses.DTOs;

public record CourseDto(
    Guid Id,
    string CourseCode,
    string CourseName,
    int Credits,
    bool IsRetake,
    Guid? OriginalCourseId,
    ScoreDto? Score = null,
    bool ExcludeFromGpa = false,
    int AttendanceWeight = ScoreWeights.DefaultAttendance,
    int ContinuousWeight = ScoreWeights.DefaultContinuous,
    int FinalWeight = ScoreWeights.DefaultFinal
);
