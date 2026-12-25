using System;
using System.Collections.Generic;
using AcademicGPA.Domain.ValueObjects;

namespace AcademicGPA.Domain.Entities;

/// <summary>
/// Represents an academic course belonging to a semester.
/// </summary>
public class Course
{
    /// <summary>
    /// Unique identifier for the course.
    /// </summary>
    public Guid Id { get; set; } = Guid.NewGuid();

    /// <summary>
    /// Foreign key referencing the parent Semester.
    /// </summary>
    public Guid SemesterId { get; set; }

    /// <summary>
    /// Unique identifier code of the course (e.g. "CS101").
    /// </summary>
    public string CourseCode { get; set; } = string.Empty;

    /// <summary>
    /// Display name of the course.
    /// </summary>
    public string CourseName { get; set; } = string.Empty;

    /// <summary>
    /// Number of credits assigned to this course (1 to 6).
    /// </summary>
    public int Credits { get; set; } = 3;

    /// <summary>
    /// Flag indicating if this course is a retake of a previous attempt.
    /// </summary>
    public bool IsRetake { get; set; }

    /// <summary>
    /// Foreign key pointing to the original attempt course if this is a retake.
    /// </summary>
    public Guid? OriginalCourseId { get; set; }

    /// <summary>
    /// Course does not count towards GPA (e.g. Physical Education, National Defense, certificates)
    /// but its credits still count towards graduation when passed.
    /// </summary>
    public bool ExcludeFromGpa { get; set; }

    /// <summary>
    /// Component weights in percent (Attendance + Continuous + Final = 100). Default 10/30/60.
    /// </summary>
    public int AttendanceWeight { get; set; } = ScoreWeights.DefaultAttendance;
    public int ContinuousWeight { get; set; } = ScoreWeights.DefaultContinuous;
    public int FinalWeight { get; set; } = ScoreWeights.DefaultFinal;

    /// <summary>
    /// Component weights of this course.
    /// </summary>
    public ScoreWeights Weights => new(AttendanceWeight, ContinuousWeight, FinalWeight);

    /// <summary>
    /// True when the course has a final score and is included in GPA (in-memory use only, not translatable to SQL).
    /// </summary>
    public bool CountsTowardGpa => !ExcludeFromGpa && Score?.CourseScore != null;

    /// <summary>
    /// Soft-delete indicator.
    /// </summary>
    public bool IsDeleted { get; set; }

    /// <summary>
    /// Creation timestamp (UTC).
    /// </summary>
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Update timestamp (UTC).
    /// </summary>
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Navigation property to the parent Semester.
    /// </summary>
    public Semester Semester { get; set; } = null!;

    /// <summary>
    /// Self-referencing navigation property to the original course attempt.
    /// </summary>
    public Course? OriginalCourse { get; set; }

    /// <summary>
    /// Collection of child retake attempts of this course.
    /// </summary>
    public ICollection<Course> Retakes { get; set; } = new List<Course>();

    /// <summary>
    /// Navigation property to the associated Score record.
    /// </summary>
    public Score? Score { get; set; }
}
