"""Deterministic calculations shared by the rule-based advisor and the LLM (exposed to Gemini as tools)."""
from typing import Any, Dict, Optional

from goal_evaluator import GoalEvaluationEngine
from prediction import DEFAULT_WEIGHTS, PredictionHelper
from schemas import AcademicContext
from text_utils import normalize

GRADE_TO_SCORE = {
    "A+": 9.0, "A": 8.5, "B+": 8.0, "B": 7.0, "C+": 6.5,
    "C": 5.5, "D+": 5.0, "D": 4.0, "F": 0.0,
}


def map_grade_to_score(grade: str) -> float:
    try:
        return float(grade)
    except ValueError:
        pass
    return GRADE_TO_SCORE.get(grade.upper().strip(), 8.0)


def evaluate_gpa_goal(ctx: AcademicContext, target_gpa: float, scale: Optional[float] = None, lang: str = "vi") -> Dict[str, Any]:
    """Evaluate a cumulative GPA target. Scale is inferred from the target when not given (<= 4 means 4-scale)."""
    is_scale_4 = (scale == 4) if scale in (4, 10) else target_gpa <= 4.0
    current = ctx.currentCumulativeGpa4 if is_scale_4 else ctx.currentCumulativeGpa
    if current is None:
        return {"error": "4-scale GPA is not available for this student; evaluate on the 10-scale instead."}

    result = GoalEvaluationEngine.evaluate_goal(
        current,
        ctx.totalCreditsCompleted,
        ctx.totalCreditsRequired,
        target_gpa,
        is_scale_4,
        lang,
    )
    result["currentGpa"] = current
    result["targetGpa"] = target_gpa
    return result


def find_in_progress_course(ctx: AcademicContext, query: str):
    q = normalize(query)
    for course in ctx.inProgressCourses:
        if q in (normalize(course.courseCode), normalize(course.courseName)) or q in normalize(course.courseName):
            return course
    return None


def predict_final_exam_score(
    ctx: AcademicContext,
    target: str,
    course: Optional[str] = None,
    attendance_score: Optional[float] = None,
    continuous_score: Optional[float] = None,
    lang: str = "vi",
) -> Dict[str, Any]:
    """Required final exam score for a target course score/letter grade.
    Component scores come from the arguments, else from the matching in-progress course."""
    matched = find_in_progress_course(ctx, course) if course else None
    weights = DEFAULT_WEIGHTS
    if matched:
        attendance_score = attendance_score if attendance_score is not None else matched.attendanceScore
        continuous_score = continuous_score if continuous_score is not None else matched.continuousScore
        weights = (matched.attendanceWeight, matched.continuousWeight, matched.finalWeight)

    if weights[2] <= 0:
        return {"error": "This course has no final exam weight, so there is no final exam score to predict.",
                "course": matched.courseName if matched else course}

    # Components without weight do not affect the course score
    missing = [name for name, value, weight in (("attendance_score", attendance_score, weights[0]),
                                                 ("continuous_score", continuous_score, weights[1]))
               if value is None and weight > 0]
    if missing:
        return {
            "error": "Missing component scores; ask the student for them.",
            "missing": missing,
            "course": matched.courseName if matched else course,
        }

    target_score = map_grade_to_score(str(target))
    result = PredictionHelper.calculate_required_final_score(
        attendance_score or 0.0, continuous_score or 0.0, target_score, lang, weights)
    result.update({
        "course": matched.courseName if matched else course,
        "attendanceScore": attendance_score,
        "continuousScore": continuous_score,
        "weights": {"attendance": weights[0], "continuous": weights[1], "final": weights[2]},
    })
    return result
