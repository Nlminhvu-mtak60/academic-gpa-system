using System;
using System.Collections.Generic;
using AcademicGPA.Application.Common.Interfaces;
using AcademicGPA.Application.Features.Prediction.DTOs;
using AcademicGPA.Domain.ValueObjects;

namespace AcademicGPA.Infrastructure.Services;

/// <summary>
/// Implements Final Exam score prediction using BR-PREDICT-001 and BR-PREDICT-002 business rules.
/// </summary>
public class PredictionService : IPredictionService
{
    /// <summary>
    /// Grade thresholds per BR-PREDICT-002.
    /// </summary>
    private static readonly (string Grade, decimal MinScore)[] GradeThresholds =
    {
        ("A+", 9.0m),
        ("A",  8.5m),
        ("B+", 8.0m),
        ("B",  7.0m),
        ("C+", 6.5m),
        ("C",  5.5m),
        ("D+", 5.0m),
        ("D",  4.0m)
    };

    /// <inheritdoc />
    public FinalScorePredictionDto PredictFinalScore(decimal attendanceScore, decimal continuousScore, string targetGrade, ScoreWeights? weights = null)
    {
        // Find the target score threshold for the requested grade
        decimal targetScoreThreshold = 0m;
        foreach (var (grade, minScore) in GradeThresholds)
        {
            if (string.Equals(grade, targetGrade, StringComparison.OrdinalIgnoreCase))
            {
                targetScoreThreshold = minScore;
                break;
            }
        }

        var (requiredFinal, feasibility) = CalculateRequiredFinal(attendanceScore, continuousScore, targetScoreThreshold, weights ?? ScoreWeights.Default);

        string advice = feasibility switch
        {
            "Impossible" => $"It is not possible to achieve {targetGrade} with your current component scores.",
            "Guaranteed" => $"You are guaranteed to achieve {targetGrade} regardless of your Final Exam score.",
            _ => $"You need to score at least {requiredFinal:F1} on the Final Exam to secure a {targetGrade}."
        };

        return new FinalScorePredictionDto(
            attendanceScore,
            continuousScore,
            targetGrade,
            targetScoreThreshold,
            requiredFinal,
            feasibility,
            advice
        );
    }

    /// <inheritdoc />
    public List<ScenarioPredictionDto> PredictAllScenarios(decimal attendanceScore, decimal continuousScore, ScoreWeights? weights = null)
    {
        var results = new List<ScenarioPredictionDto>();

        foreach (var (grade, minScore) in GradeThresholds)
        {
            var (requiredFinal, feasibility) = CalculateRequiredFinal(attendanceScore, continuousScore, minScore, weights ?? ScoreWeights.Default);
            results.Add(new ScenarioPredictionDto(grade, requiredFinal, feasibility));
        }

        return results;
    }

    /// <summary>
    /// Calculates required Final Exam score using BR-PREDICT-001:
    /// The smallest Final Exam score on the 0.5 grid whose course score
    /// (RoundedA×wA + RoundedC×wC + Final×wF) / 100, rounded to 1 decimal, reaches the target.
    /// Rounding the raw requirement to the nearest 0.5 could fall short of the target, so the grid is searched instead.
    /// </summary>
    private static (decimal RequiredFinal, string Feasibility) CalculateRequiredFinal(
        decimal attendance, decimal continuous, decimal targetScore, ScoreWeights weights)
    {
        var roundedA = RoundToNearestHalf(attendance);
        var roundedC = RoundToNearestHalf(continuous);

        for (var final = 0.0m; final <= 10.0m; final += 0.5m)
        {
            var courseScore = Math.Round(
                (roundedA * weights.Attendance + roundedC * weights.Continuous + final * weights.Final) / 100m,
                1, MidpointRounding.AwayFromZero);

            if (courseScore >= targetScore)
            {
                return final == 0.0m ? (0.0m, "Guaranteed") : (final, "Achievable");
            }
        }

        // Report the (unreachable) requirement above the scale
        var rawRequired = (targetScore * 100m - roundedA * weights.Attendance - roundedC * weights.Continuous) / weights.Final;
        return (Math.Max(10.5m, Math.Ceiling(rawRequired * 2) / 2), "Impossible");
    }

    /// <summary>
    /// Rounds a value to the nearest 0.5 (same as BR-CALC-003).
    /// </summary>
    private static decimal RoundToNearestHalf(decimal value)
    {
        return Math.Round(value * 2, MidpointRounding.AwayFromZero) / 2;
    }
}
