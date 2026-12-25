from typing import List, Optional

from pydantic import BaseModel, Field, field_validator


class StatusResponse(BaseModel):
    status: str
    service: str
    llmEnabled: bool = False
    model: Optional[str] = None


class GpaTrendItem(BaseModel):
    semesterName: str  # "<year> - <semester>", or "<year> (cả năm)" for a year imported as a whole
    gpa: float
    gpa4: Optional[float] = None
    credits: Optional[int] = None
    # True when only the semester/year totals were imported (no per-course scores)
    isImported: bool = False


class CourseItem(BaseModel):
    courseCode: str
    courseName: str
    score: float


class CourseRecord(BaseModel):
    courseCode: str
    courseName: str
    credits: int = 0
    semesterName: str = ""
    score: Optional[float] = None
    letterGrade: Optional[str] = None
    gpa4: Optional[float] = None
    isPass: Optional[bool] = None


class InProgressCourse(BaseModel):
    courseCode: str
    courseName: str
    credits: int = 0
    semesterName: str = ""
    attendanceScore: Optional[float] = None
    continuousScore: Optional[float] = None
    # Component weights in percent (default 10/30/60)
    attendanceWeight: int = 10
    continuousWeight: int = 30
    finalWeight: int = 60


class AcademicContext(BaseModel):
    currentCumulativeGpa: float
    totalCreditsCompleted: int
    totalCreditsRequired: int
    gpaTrend: List[GpaTrendItem]
    weakCourses: List[CourseItem]
    # Optional richer context (older backends omit these)
    currentCumulativeGpa4: Optional[float] = None
    courses: List[CourseRecord] = []
    inProgressCourses: List[InProgressCourse] = []


class ChatMessage(BaseModel):
    role: str
    content: str


ALLOWED_ATTACHMENT_TYPES = {"image/png", "image/jpeg", "image/webp", "application/pdf"}


class Attachment(BaseModel):
    fileName: str
    mimeType: str
    data: str  # base64; the backend has already checked the type and size

    @field_validator("mimeType")
    @classmethod
    def _allowed_type(cls, value: str) -> str:
        if value not in ALLOWED_ATTACHMENT_TYPES:
            raise ValueError(f"Unsupported attachment type: {value}")
        return value


class ChatRequest(BaseModel):
    message: str
    preferredLanguage: str = "vi"
    academicContext: AcademicContext
    chatHistory: List[ChatMessage] = []
    attachments: List[Attachment] = Field(default_factory=list, max_length=3)
    # Display name the student gave their owl companion (persona only)
    assistantName: Optional[str] = Field(default=None, max_length=30)


class ChatResponse(BaseModel):
    response: str
    tokensUsed: int
    provider: str
    # Emotion for the owl companion: happy | proud | concerned | encouraging | thinking | neutral
    mood: str = "neutral"


class PredictRequest(BaseModel):
    attendanceScore: float
    continuousScore: float
    targetGrade: str


class PredictResponse(BaseModel):
    targetScoreThreshold: float
    requiredFinalExamScore: float
    feasibility: str
    advice: str
