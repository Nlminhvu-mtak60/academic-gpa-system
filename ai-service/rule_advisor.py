"""Template-based advisor used when no LLM is configured or the LLM call fails."""
from analyzer import AcademicAnalyzer
from advisor_tools import evaluate_gpa_goal, map_grade_to_score, predict_final_exam_score
from intent_classifier import IntentClassifier
from recommendation import RecommendationEngine
from schemas import ChatRequest
from text_utils import extract_letter_grade, extract_score, normalize

GREETING = {
    "vi": (
        "Xin chào! Tôi là Cố vấn học tập AI của bạn. "
        "Tôi có thể giúp bạn phân tích kết quả GPA, lên kế hoạch mục tiêu học tập, "
        "hoặc dự đoán điểm thi cuối kỳ. Bạn muốn bắt đầu từ đâu?"
    ),
    "en": (
        "Hello! I am your AI Academic Advisor. "
        "I can help you analyze your GPA trend, plan academic goals, "
        "or predict required final exam scores. How can I help you today?"
    ),
}

GPA_RULES = {
    "vi": (
        "### Cách Tính GPA & Quy Định Đào Tạo\n\n"
        "1. **Công thức điểm học phần**:\n\n"
        "$$\\text{Điểm môn} = \\text{Chuyên cần} \\times 0.1 + \\text{Quá trình} \\times 0.3 + \\text{Thi cuối kỳ} \\times 0.6$$\n\n"
        "*Tất cả các điểm thành phần được làm tròn về bước 0.5 trước khi tính toán.*\n\n"
        "2. **Quy đổi thang điểm 4 & Chữ**:\n"
        "- Từ 9.0 đến 10.0: **A+** (4.0)\n"
        "- Từ 8.5 đến 8.9: **A** (3.8)\n"
        "- Từ 8.0 đến 8.4: **B+** (3.5)\n"
        "- Từ 7.0 đến 7.9: **B** (3.0)\n"
        "- Từ 6.5 đến 6.9: **C+** (2.5)\n"
        "- Từ 5.5 đến 6.4: **C** (2.0)\n"
        "- Từ 5.0 đến 5.4: **D+** (1.5)\n"
        "- Từ 4.0 đến 4.9: **D** (1.0)\n"
        "- Dưới 4.0: **F** (0.0 - Trượt môn)\n\n"
        "3. **Xếp loại học lực**:\n"
        "- **Xuất sắc**: GPA từ 9.0 trở lên\n"
        "- **Giỏi**: GPA từ 8.0 đến cận 9.0\n"
        "- **Khá**: GPA từ 7.0 đến cận 8.0\n"
        "- **Trung bình khá**: GPA từ 6.5 đến cận 7.0\n"
        "- **Trung bình**: GPA từ 5.0 đến cận 6.5\n"
        "- **Yếu / Kém**: Dưới 5.0"
    ),
    "en": (
        "### GPA Calculation & Mappings\n\n"
        "1. **Course Score Formula**:\n\n"
        "$$\\text{Course Score} = \\text{Attendance} \\times 0.1 + \\text{Continuous} \\times 0.3 + \\text{Final Exam} \\times 0.6$$\n\n"
        "*Component scores are rounded to the nearest 0.5 prior to calculations.*\n\n"
        "2. **Grade Mapping & GPA Scale**:\n"
        "- 9.0 - 10.0: **A+** (4.0)\n"
        "- 8.5 - 8.9: **A** (3.8)\n"
        "- 8.0 - 8.4: **B+** (3.5)\n"
        "- 7.0 - 7.9: **B** (3.0)\n"
        "- 6.5 - 6.9: **C+** (2.5)\n"
        "- 5.5 - 6.4: **C** (2.0)\n"
        "- 5.0 - 5.4: **D+** (1.5)\n"
        "- 4.0 - 4.9: **D** (1.0)\n"
        "- Under 4.0: **F** (0.0 - Failed)\n\n"
        "3. **Academic Classification**:\n"
        "- **Excellent**: GPA >= 9.0\n"
        "- **Good**: 8.0 <= GPA < 9.0\n"
        "- **Fair**: 7.0 <= GPA < 8.0\n"
        "- **Average Fair**: 6.5 <= GPA < 7.0\n"
        "- **Average**: 5.0 <= GPA < 6.5\n"
        "- **Weak / Poor**: GPA < 5.0"
    ),
}


def _goal_reply(request: ChatRequest, lang: str) -> str:
    ctx = request.academicContext
    target = extract_score(request.message)
    if target is None:
        target = 8.0
    evaluation = evaluate_gpa_goal(ctx, target, lang=lang)
    if "error" in evaluation:
        evaluation = evaluate_gpa_goal(ctx, target, scale=10, lang=lang)

    scale = f"{evaluation['scale']:g}"
    if lang == "vi":
        return (
            f"### Phân Tích Kế Hoạch Mục Tiêu (GPA {target}/{scale})\n\n"
            f"- **GPA hiện tại**: {evaluation['currentGpa']}/{scale}\n"
            f"- **Khả năng đạt**: {evaluation['feasibilityLabel']}\n"
            f"- **Đánh giá & khuyến nghị**: {evaluation['advice']}\n"
            f"- **Mục tiêu đề xuất**: {evaluation['alternativeTarget']}/{scale}\n\n"
            f"Bạn có thể thiết lập mục tiêu chính thức trong mục 'Kế hoạch học tập'."
        )
    return (
        f"### GPA Goal Evaluation (Target {target}/{scale})\n\n"
        f"- **Current GPA**: {evaluation['currentGpa']}/{scale}\n"
        f"- **Feasibility**: {evaluation['feasibilityLabel']}\n"
        f"- **Analysis & advice**: {evaluation['advice']}\n"
        f"- **Recommended target**: {evaluation['alternativeTarget']}/{scale}\n\n"
        f"You can set active goals via the 'Goal Planner' page."
    )


def _final_exam_reply(request: ChatRequest, lang: str) -> str:
    ctx = request.academicContext
    msg = normalize(request.message)
    letter = extract_letter_grade(request.message)
    target = map_grade_to_score(letter) if letter else (extract_score(request.message) or 8.0)
    course = next(
        (c for c in ctx.inProgressCourses if normalize(c.courseCode) in msg or normalize(c.courseName) in msg),
        None,
    )

    assumed = False
    if course and course.attendanceScore is not None and course.continuousScore is not None:
        result = predict_final_exam_score(ctx, str(target), course=course.courseCode, lang=lang)
    else:
        assumed = True
        result = predict_final_exam_score(ctx, str(target), attendance_score=8.0, continuous_score=8.0, lang=lang)

    if lang == "vi":
        header = f"### Dự Đoán Điểm Thi Kết Thúc Học Phần (Mục tiêu: {target}/10)\n\n"
        basis = (
            "- *Giả định*: Điểm chuyên cần = 8.0 và Điểm quá trình = 8.0\n" if assumed else
            f"- *Môn*: {result['course']} (chuyên cần {result['attendanceScore']}, quá trình {result['continuousScore']})\n"
        )
        note = "\n*Hãy cho tôi biết tên môn và điểm chuyên cần, quá trình để có kết quả chính xác.*" if assumed else ""
        return header + basis + f"- **Khả năng đạt**: {result['feasibilityLabel']}\n- **Khuyến nghị**: {result['advice']}\n" + note

    header = f"### Final Exam Score Prediction (Target Course Score: {target}/10)\n\n"
    basis = (
        "- *Assumption*: Attendance score = 8.0 and Continuous assessment = 8.0\n" if assumed else
        f"- *Course*: {result['course']} (attendance {result['attendanceScore']}, continuous {result['continuousScore']})\n"
    )
    note = "\n*Tell me the course and its attendance/continuous scores for an exact answer.*" if assumed else ""
    return header + basis + f"- **Feasibility**: {result['feasibilityLabel']}\n- **Advice**: {result['advice']}\n" + note


def _analysis_reply(request: ChatRequest, lang: str) -> str:
    ctx = request.academicContext
    trend = [{"semesterName": item.semesterName, "gpa": item.gpa} for item in ctx.gpaTrend]
    weak = [{"courseCode": item.courseCode, "courseName": item.courseName, "score": item.score} for item in ctx.weakCourses]

    trend_analysis = AcademicAnalyzer.analyze_gpa_trend(trend, lang)
    sw_analysis = AcademicAnalyzer.analyze_strengths_and_weaknesses(weak, lang)
    credit_analysis = AcademicAnalyzer.analyze_credit_progress(ctx.totalCreditsCompleted, ctx.totalCreditsRequired, lang)
    learning_pattern = AcademicAnalyzer.analyze_learning_pattern(trend, weak, lang)
    recs = RecommendationEngine.get_recommendations(weak, ctx.currentCumulativeGpa, credit_analysis["remainingCredits"], lang)

    vi = lang == "vi"
    text = "Dựa trên hồ sơ học tập của bạn, sau đây là phân tích chi tiết:\n\n" if vi else "Based on your academic profile, here is a detailed analysis:\n\n"
    text += "### 1. Phân Tích Kết Quả GPA\n" if vi else "### 1. GPA Performance Analysis\n"
    if vi:
        text += f"- **Điểm tích lũy hiện tại**: **{ctx.currentCumulativeGpa}/10**\n"
        text += f"- **Xu hướng điểm**: {trend_analysis['message']}\n"
        text += f"- **Tiến độ tín chỉ**: Bạn đã hoàn thành {ctx.totalCreditsCompleted}/{ctx.totalCreditsRequired} tín chỉ ({credit_analysis['percent']}%). Trạng thái: {credit_analysis['status']}.\n\n"
    else:
        text += f"- **Current Cumulative GPA**: **{ctx.currentCumulativeGpa}/10**\n"
        text += f"- **GPA Trend**: {trend_analysis['message']}\n"
        text += f"- **Credit Progress**: Completed {ctx.totalCreditsCompleted}/{ctx.totalCreditsRequired} credits ({credit_analysis['percent']}%). Status: {credit_analysis['status']}.\n\n"

    if sw_analysis["weaknesses"]:
        text += "### 2. Môn Học Cần Cải Thiện\n" if vi else "### 2. Areas for Improvement\n"
        for w in sw_analysis["weaknesses"]:
            text += f"- {w}\n"
        text += "\n"

    text += "### 3. Nhận Xét & Đề Xuất Học Tập\n" if vi else "### 3. Study Recommendations & Priorities\n"
    text += f"- *{'Đánh giá' if vi else 'Observation'}*: {learning_pattern}\n"
    for r in recs:
        text += f"- {r}\n"
    text += "\n*Lưu ý: Các phân tích và dự báo này chỉ mang tính chất tham khảo học tập.*" if vi else "\n*Note: All analyses and forecasts are advisory estimates only.*"
    return text


def answer(request: ChatRequest) -> str:
    lang = "vi" if request.preferredLanguage == "vi" else "en"
    intent = IntentClassifier.classify(request.message)

    if intent == "GeneralChat":
        return GREETING[lang]
    if intent == "AcademicQuestion":
        return GPA_RULES[lang]
    if intent == "GoalPlanning":
        return _goal_reply(request, lang)
    if intent == "FinalExamPrediction":
        return _final_exam_reply(request, lang)
    return _analysis_reply(request, lang)
