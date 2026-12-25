namespace AcademicGPA.Domain.ValueObjects;

/// <summary>
/// Percentage weights of the three score components of a course. They must add up to 100;
/// a component with weight 0 is not required to compute the course score.
/// </summary>
public record ScoreWeights(int Attendance, int Continuous, int Final)
{
    public const int DefaultAttendance = 10;
    public const int DefaultContinuous = 30;
    public const int DefaultFinal = 60;

    public static ScoreWeights Default { get; } = new(DefaultAttendance, DefaultContinuous, DefaultFinal);

    public bool IsValid =>
        Attendance is >= 0 and <= 100 &&
        Continuous is >= 0 and <= 100 &&
        Final is >= 0 and <= 100 &&
        Attendance + Continuous + Final == 100;
}
