import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ["GEMINI_API_KEY"] = ""  # keep tests offline unless a test opts in

import pytest
from fastapi.testclient import TestClient

import config
import llm_advisor
import rule_advisor
from advisor_tools import evaluate_gpa_goal, predict_final_exam_score
from intent_classifier import IntentClassifier
from main import app
from prediction import PredictionHelper, course_score
from schemas import AcademicContext, ChatRequest
from text_utils import extract_letter_grade, extract_score, normalize

API_HEADERS = {"X-API-Key": config.SHARED_API_KEY}


def make_ctx(**overrides) -> AcademicContext:
    data = dict(
        currentCumulativeGpa=7.5,
        currentCumulativeGpa4=3.0,
        totalCreditsCompleted=60,
        totalCreditsRequired=120,
        gpaTrend=[{"semesterName": "HK1", "gpa": 7.0}, {"semesterName": "HK2", "gpa": 8.0}],
        weakCourses=[{"courseCode": "MATH101", "courseName": "Giải tích 1", "score": 5.5}],
        inProgressCourses=[{"courseCode": "CS201", "courseName": "Cấu trúc dữ liệu", "credits": 3,
                            "attendanceScore": 9.0, "continuousScore": 7.0}],
    )
    data.update(overrides)
    return AcademicContext(**data)


# ---- text utils / intent ----

def test_normalize_strips_diacritics():
    assert normalize("Phân Tích  Điểm") == "phan tich diem"


@pytest.mark.parametrize("text,expected", [
    ("tôi muốn đạt GPA 3.2", 3.2),
    ("muc tieu 8,5 nhe", 8.5),
    ("HK2 2025 dat 7", 7.0),
    ("không có số", None),
])
def test_extract_score(text, expected):
    assert extract_score(text) == expected


@pytest.mark.parametrize("text,expected", [
    ("cần thi bao nhiêu để được B+?", "B+"),
    ("can I get an A on the final", "A"),
    ("môn này điểm a", "A"),
    ("tôi muốn đạt GPA 3.2", None),
])
def test_extract_letter_grade(text, expected):
    assert extract_letter_grade(text) == expected


def test_rule_final_exam_uses_letter_grade_and_course_scores():
    request = ChatRequest(message="Cấu trúc dữ liệu cần thi bao nhiêu để được B+? GPA 3.2", academicContext=make_ctx())
    reply = rule_advisor.answer(request)
    assert "Mục tiêu: 8.0/10" in reply
    assert "tối thiểu 8.5" in reply


@pytest.mark.parametrize("message,intent", [
    ("Phân tích kết quả học tập của tôi", "PersonalAnalysis"),
    ("phan tich ket qua hoc tap cua toi", "PersonalAnalysis"),
    ("toi muon dat GPA 3.2", "GoalPlanning"),
    ("Tôi cần thi bao nhiêu để được A", "FinalExamPrediction"),
    ("GPA là gì?", "AcademicQuestion"),
    ("xin chào", "GeneralChat"),
    ("làm sao để học tốt môn toán hơn nữa", "PersonalAnalysis"),
    ("tôi muốn hiểu thêm về tín chỉ", "AcademicQuestion"),  # 'hi' inside 'chi'/'hieu' must not mean greeting
])
def test_intent(message, intent):
    assert IntentClassifier.classify(message) == intent


# ---- calculations ----

def test_course_score_matches_backend_rounding():
    # 9*0.1 + 7*0.3 + 8.5*0.6 = 8.1
    assert course_score(9, 7, 8.5) == 8.1
    # components are rounded to 0.5 first: 8.74 -> 8.5
    assert course_score(10, 10, 8.74) == course_score(10, 10, 8.5)


def test_minimum_final_never_rounds_down_below_target():
    final = PredictionHelper.minimum_final_score(9, 7, 8.0)
    assert final == 8.5
    assert course_score(9, 7, final) >= 8.0
    assert course_score(9, 7, final - 0.5) < 8.0


def test_prediction_impossible_and_achieved():
    assert PredictionHelper.calculate_required_final_score(0, 0, 9.0)["feasibility"] == "Impossible"
    assert PredictionHelper.calculate_required_final_score(10, 10, 4.0)["feasibility"] == "Achieved"
    # 10*0.1 + 10*0.3 + 0.6F >= 6.0  ->  F >= 3.33  ->  3.5
    assert PredictionHelper.calculate_required_final_score(10, 10, 6.0)["requiredFinalExamScore"] == 3.5


def test_course_score_with_custom_weights():
    # 8*0.2 + 7*0.3 + 6*0.5 = 6.7
    assert course_score(8, 7, 6, (20, 30, 50)) == 6.7
    assert course_score(0, 0, 7.5, (0, 0, 100)) == 7.5


def test_predict_final_uses_course_weights():
    ctx = make_ctx(inProgressCourses=[{"courseCode": "CS301", "courseName": "Mạng máy tính", "credits": 3,
                                       "continuousScore": 6.0, "attendanceWeight": 0,
                                       "continuousWeight": 40, "finalWeight": 60}])
    # Attendance has no weight, so it is not required: 6*0.4 + 0.6F >= 7.0 -> F >= 7.67 -> 8.0
    result = predict_final_exam_score(ctx, "B", course="CS301")
    assert "error" not in result
    assert result["requiredFinalExamScore"] == 8.0
    assert result["weights"] == {"attendance": 0, "continuous": 40, "final": 60}


def test_goal_on_4_scale_uses_4_scale_gpa():
    result = evaluate_gpa_goal(make_ctx(), 3.2)
    assert result["scale"] == 4.0
    assert result["currentGpa"] == 3.0
    assert result["requiredRemainingGpa"] == 3.4  # (3.2*120 - 3.0*60) / 60
    assert result["feasibilityLabel"] == "Khả thi"


def test_goal_impossible_suggests_max():
    result = evaluate_gpa_goal(make_ctx(), 9.8, lang="en")
    assert result["feasibility"] == "Impossible"
    assert result["alternativeTarget"] == 8.75


def test_goal_without_gpa4_reports_error():
    assert "error" in evaluate_gpa_goal(make_ctx(currentCumulativeGpa4=None), 3.2)


def test_predict_uses_in_progress_course_scores():
    result = predict_final_exam_score(make_ctx(), "B+", course="cấu trúc dữ liệu")
    assert result["requiredFinalExamScore"] == 8.5
    assert result["course"] == "Cấu trúc dữ liệu"


def test_predict_missing_scores_asks_for_them():
    result = predict_final_exam_score(make_ctx(), "8", course="Unknown course")
    assert set(result["missing"]) == {"attendance_score", "continuous_score"}


# ---- API ----

def chat_payload(message, **ctx_overrides):
    return {"message": message, "preferredLanguage": "vi",
            "academicContext": make_ctx(**ctx_overrides).model_dump(), "chatHistory": []}


def test_chat_requires_api_key():
    client = TestClient(app)
    assert client.post("/ai/advisor/chat", json=chat_payload("hi")).status_code == 401


def test_chat_falls_back_to_rule_engine_without_key():
    client = TestClient(app)
    res = client.post("/ai/advisor/chat", json=chat_payload("tôi muốn đạt GPA 3.2"), headers=API_HEADERS)
    body = res.json()
    assert res.status_code == 200
    assert body["provider"] == "RuleEngine-V3"
    assert "3.4/4" in body["response"]
    assert "Realistic" not in body["response"]


def test_chat_accepts_legacy_context_without_new_fields():
    client = TestClient(app)
    payload = chat_payload("phan tich")
    for key in ("currentCumulativeGpa4", "courses", "inProgressCourses"):
        payload["academicContext"].pop(key)
    assert client.post("/ai/advisor/chat", json=payload, headers=API_HEADERS).status_code == 200


def test_chat_uses_llm_and_tools(monkeypatch):
    """Simulate Gemini asking for a tool call, then answering with the tool result."""
    monkeypatch.setattr(config, "GEMINI_API_KEY", "fake-key")
    calls = []

    def fake_generate(client, model, body, timeout):
        calls.append(body)
        if len(calls) == 1:
            return {"candidates": [{"content": {"role": "model", "parts": [
                {"functionCall": {"id": "c1", "name": "evaluate_gpa_goal", "args": {"target_gpa": 3.2}},
                 "thoughtSignature": "sig"}]}}],
                "usageMetadata": {"totalTokenCount": 100}}
        tool_result = body["contents"][-1]["parts"][0]["functionResponse"]
        assert tool_result["id"] == "c1"
        assert tool_result["response"]["requiredRemainingGpa"] == 3.4
        # thought signature must be echoed back unchanged
        assert body["contents"][-2]["parts"][0]["thoughtSignature"] == "sig"
        return {"candidates": [{"content": {"role": "model", "parts": [{"text": "Bạn cần trung bình **3.4**."}]}}],
                "usageMetadata": {"totalTokenCount": 50}}

    monkeypatch.setattr(llm_advisor, "_generate", fake_generate)
    client = TestClient(app)
    body = client.post("/ai/advisor/chat", json=chat_payload("muc tieu 3.2"), headers=API_HEADERS).json()
    assert body["response"] == "Bạn cần trung bình **3.4**."
    assert body["tokensUsed"] == 150
    assert body["provider"] == f"Gemini/{config.GEMINI_MODEL}"


def test_mood_tag_is_stripped_and_returned(monkeypatch):
    monkeypatch.setattr(config, "GEMINI_API_KEY", "fake-key")
    seen = {}

    def fake_generate(client, model, body, timeout):
        seen["prompt"] = body["systemInstruction"]["parts"][0]["text"]
        return {"candidates": [{"content": {"role": "model", "parts": [{"text": "Giỏi lắm, GPA tăng rồi!\n<<mood:proud>>"}]}}]}

    monkeypatch.setattr(llm_advisor, "_generate", fake_generate)
    payload = chat_payload("GPA mình sao rồi")
    payload["assistantName"] = "Bơ"
    body = TestClient(app).post("/ai/advisor/chat", json=payload, headers=API_HEADERS).json()
    assert body["response"] == "Giỏi lắm, GPA tăng rồi!"
    assert body["mood"] == "proud"
    assert "You are Bơ" in seen["prompt"]


@pytest.mark.parametrize("text,mood", [("ok <<mood:HAPPY>>", "happy"), ("ok <<mood:angry>>", "neutral"), ("ok", "neutral")])
def test_split_mood(text, mood):
    assert llm_advisor.split_mood(text) == ("ok", mood)


def test_chat_falls_back_when_all_models_fail(monkeypatch):
    monkeypatch.setattr(config, "GEMINI_API_KEY", "fake-key")

    def failing_generate(client, model, body, timeout):
        raise llm_advisor.LlmUnavailableError("quota")

    monkeypatch.setattr(llm_advisor, "_generate", failing_generate)
    client = TestClient(app)
    body = client.post("/ai/advisor/chat", json=chat_payload("xin chào"), headers=API_HEADERS).json()
    assert body["provider"] == "RuleEngine-V3"


def test_attachments_sent_inline_with_current_question_only():
    request = ChatRequest(message="xem bảng điểm", academicContext=make_ctx(),
                          chatHistory=[{"role": "user", "content": "a"}],
                          attachments=[{"fileName": "bd.png", "mimeType": "image/png", "data": "iVBORw0K"}])
    contents = llm_advisor._history_contents(request)
    assert contents[0]["parts"] == [{"text": "a"}]
    last = contents[-1]["parts"]
    assert last[0] == {"inlineData": {"mimeType": "image/png", "data": "iVBORw0K"}}
    assert "bd.png" in last[1]["text"] and "xem bảng điểm" in last[1]["text"]


def test_attachment_type_is_restricted_and_fallback_says_files_unread():
    client = TestClient(app)
    payload = chat_payload("xem file")
    payload["attachments"] = [{"fileName": "x.exe", "mimeType": "application/x-msdownload", "data": "AA=="}]
    assert client.post("/ai/advisor/chat", json=payload, headers=API_HEADERS).status_code == 422

    payload["attachments"] = [{"fileName": "bd.pdf", "mimeType": "application/pdf", "data": "JVBERi0="}]
    body = client.post("/ai/advisor/chat", json=payload, headers=API_HEADERS).json()
    assert body["provider"] == "RuleEngine-V3"
    assert "chưa đọc được tệp" in body["response"]


def test_history_roles_mapped_for_gemini():
    request = ChatRequest(message="tiếp", academicContext=make_ctx(),
                          chatHistory=[{"role": "user", "content": "a"}, {"role": "assistant", "content": "b"}])
    roles = [c["role"] for c in llm_advisor._history_contents(request)]
    assert roles == ["user", "model", "user"]
