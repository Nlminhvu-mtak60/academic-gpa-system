from typing import Dict, Any

FEASIBILITY_LABELS = {
    "vi": {"Realistic": "Khả thi", "Challenging": "Thử thách", "Impossible": "Không khả thi", "Achieved": "Đã đạt"},
    "en": {"Realistic": "Realistic", "Challenging": "Challenging", "Impossible": "Impossible", "Achieved": "Achieved"},
}


def feasibility_label(code: str, lang: str = "vi") -> str:
    return FEASIBILITY_LABELS.get(lang, FEASIBILITY_LABELS["en"]).get(code, code)


class GoalEvaluationEngine:
    @staticmethod
    def evaluate_goal(
        current_gpa: float,
        completed_credits: int,
        total_required_credits: int,
        target_gpa: float,
        is_scale_4: bool = False,
        lang: str = "vi"
    ) -> Dict[str, Any]:
        """current_gpa and target_gpa must be on the same scale (4 when is_scale_4, otherwise 10)."""
        max_scale = 4.0 if is_scale_4 else 10.0
        vi = lang == "vi"

        # Calculate remaining credits
        remaining_credits = max(total_required_credits - completed_credits, 0)

        if remaining_credits == 0:
            # No credits remaining, goal is evaluated solely on current GPA
            achieved = current_gpa >= target_gpa
            feasibility = "Achieved" if achieved else "Impossible"
            if vi:
                advice = "Bạn đã hoàn thành chương trình. Mục tiêu đạt được!" if achieved else "Bạn đã hoàn thành chương trình nhưng chưa đạt mục tiêu."
            else:
                advice = "Program completed. Goal achieved!" if achieved else "Program completed but target was not reached."
            return {
                "scale": max_scale,
                "remainingCredits": 0,
                "requiredRemainingGpa": 0.0,
                "feasibility": feasibility,
                "feasibilityLabel": feasibility_label(feasibility, lang),
                "advice": advice,
                "alternativeTarget": current_gpa
            }

        # Formula: R = (Target * Total - Current * Completed) / Remaining
        total_credits = completed_credits + remaining_credits
        required_gpa = ((target_gpa * total_credits) - (current_gpa * completed_credits)) / remaining_credits
        required_gpa = round(required_gpa, 2)

        # Max achievable GPA if scoring perfect in all remaining credits
        max_achievable = ((max_scale * remaining_credits) + (current_gpa * completed_credits)) / total_credits
        max_achievable = round(max_achievable, 2)

        if required_gpa > max_scale:
            feasibility = "Impossible"
            alternative = max_achievable
            if vi:
                advice = f"Mục tiêu này không khả thi vì điểm trung bình yêu cầu cho phần còn lại ({required_gpa}) vượt quá thang điểm {max_scale:g}. GPA tối đa bạn có thể đạt được là {max_achievable}."
            else:
                advice = f"This goal is not achievable because the required remaining GPA ({required_gpa}) exceeds the scale maximum of {max_scale:g}. The maximum GPA you can reach is {max_achievable}."
        elif required_gpa <= current_gpa or required_gpa <= 0.0:
            # Holding the current average (or less) is enough
            feasibility = "Achieved" if required_gpa <= 0.0 else "Realistic"
            alternative = target_gpa
            if vi:
                advice = (
                    "Bạn đã chắc chắn đạt mục tiêu này. Hãy duy trì kết quả hiện tại."
                    if required_gpa <= 0.0 else
                    f"Mục tiêu khả thi: chỉ cần giữ trung bình {required_gpa} cho {remaining_credits} tín chỉ còn lại (thấp hơn GPA hiện tại)."
                )
            else:
                advice = (
                    "You have already secured this goal. Keep maintaining your current performance."
                    if required_gpa <= 0.0 else
                    f"Achievable: you only need to average {required_gpa} across your remaining {remaining_credits} credits (below your current GPA)."
                )
        else:
            # Needs improvement; flag as challenging when the required average sits in the top 15% of the scale
            feasibility = "Challenging" if required_gpa > max_scale * 0.85 else "Realistic"
            alternative = target_gpa
            if vi:
                advice = f"Bạn cần đạt trung bình {required_gpa}/{max_scale:g} cho {remaining_credits} tín chỉ còn lại."
            else:
                advice = f"You need to average {required_gpa}/{max_scale:g} across your remaining {remaining_credits} credits."

        return {
            "scale": max_scale,
            "remainingCredits": remaining_credits,
            "requiredRemainingGpa": max(required_gpa, 0.0),
            "feasibility": feasibility,
            "feasibilityLabel": feasibility_label(feasibility, lang),
            "advice": advice,
            "alternativeTarget": alternative
        }
