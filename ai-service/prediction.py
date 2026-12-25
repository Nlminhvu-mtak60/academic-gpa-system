import math
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, Any, Optional, Tuple

from goal_evaluator import feasibility_label


def _round_half(value: float) -> float:
    """Component scores are rounded to the nearest 0.5 (same as the backend GpaCalculator)."""
    return float((Decimal(str(value)) * 2).quantize(Decimal("1"), rounding=ROUND_HALF_UP) / 2)


DEFAULT_WEIGHTS: Tuple[int, int, int] = (10, 30, 60)


def course_score(attendance: float, continuous: float, final: float, weights: Tuple[int, int, int] = DEFAULT_WEIGHTS) -> float:
    """Course score from component scores and percentage weights (Attendance, Continuous, Final), as in the backend."""
    w_att, w_cont, w_final = weights
    raw = (Decimal(str(_round_half(attendance))) * w_att
           + Decimal(str(_round_half(continuous))) * w_cont
           + Decimal(str(_round_half(final))) * w_final) / Decimal(100)
    return float(raw.quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


class PredictionHelper:
    @staticmethod
    def minimum_final_score(attendance_score: float, continuous_score: float, target_score: float,
                            weights: Tuple[int, int, int] = DEFAULT_WEIGHTS) -> Optional[float]:
        """Smallest final exam score (0.5 steps) that reaches target_score, or None if even 10 is not enough."""
        steps = [i / 2 for i in range(0, 21)]
        for final in steps:
            if course_score(attendance_score, continuous_score, final, weights) >= target_score:
                return final
        return None

    @staticmethod
    def calculate_required_final_score(
        attendance_score: float,
        continuous_score: float,
        target_score: float,
        lang: str = "vi",
        weights: Tuple[int, int, int] = DEFAULT_WEIGHTS,
    ) -> Dict[str, Any]:
        # Course score = (Attendance*wA + Continuous*wC + FinalExam*wF) / 100, default 10/30/60
        vi = lang == "vi"
        required_final = PredictionHelper.minimum_final_score(attendance_score, continuous_score, target_score, weights)

        if required_final is None:
            feasibility = "Impossible"
            best = course_score(attendance_score, continuous_score, 10.0, weights)
            if vi:
                advice = f"Mục tiêu đạt {target_score} điểm học phần là KHÔNG KHẢ THI: kể cả thi 10 điểm thì điểm học phần tối đa chỉ là {best}."
            else:
                advice = f"Targeting a course score of {target_score} is IMPOSSIBLE: even a perfect final exam only yields {best}."
            required_value = math.inf
        elif required_final == 0.0:
            feasibility = "Achieved"
            if vi:
                advice = f"Mục tiêu đã ĐẠT ĐƯỢC. Với điểm quá trình hiện tại, bạn chắc chắn đạt {target_score} điểm học phần mà không phụ thuộc điểm thi."
            else:
                advice = f"Target already SECURED. With your current assessment scores, you will achieve at least {target_score} regardless of your final exam score."
            required_value = 0.0
        else:
            feasibility = "Achievable"
            if vi:
                advice = f"Để đạt điểm học phần {target_score}, bạn cần đạt tối thiểu {required_final} điểm trong bài thi kết thúc học phần."
            else:
                advice = f"To achieve a course score of {target_score}, you need a minimum of {required_final} on the final exam."
            required_value = required_final

        return {
            "targetScoreThreshold": target_score,
            # Report a value above the scale when impossible so callers can tell it apart
            "requiredFinalExamScore": 10.5 if math.isinf(required_value) else required_value,
            "feasibility": feasibility,
            "feasibilityLabel": feasibility_label("Realistic" if feasibility == "Achievable" else feasibility, lang),
            "advice": advice
        }
