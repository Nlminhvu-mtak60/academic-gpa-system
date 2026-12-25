import re

from text_utils import normalize


class IntentClassifier:
    # Patterns are matched against diacritic-free lowercase text (see text_utils.normalize),
    # so each Vietnamese phrase is written without accents.

    # Keywords relating to final exams, target course grades, scores required to get A/B
    FINAL_EXAM = [
        r"diem thi", r"cuoi ky", r"cuoi khoa", r"thi cuoi", r"thi duoc", r"thi bao nhieu",
        r"thi may", r"final exam", r"score.*final", r"need on.*final", r"\bget an? [ab]\b",
        r"dat diem [ab]\b", r"duoc diem [ab]\b", r"duoc [ab]\+? khong",
    ]

    # Target GPA, graduation honors, semester target requirements
    GOAL = [
        r"muc tieu", r"\btarget\b", r"dat (duoc )?gpa", r"gpa bao nhieu", r"tot nghiep loai",
        r"bang (gioi|kha|xuat sac)", r"graduat\w* with", r"distinction", r"points do i need",
        r"can bao nhieu diem de", r"\bgpa \d", r"\blen \d",
    ]

    # Analyze current GPA, semester review, study advice
    ANALYSIS = [
        r"phan tich", r"danh gia", r"loi khuyen", r"\badvice\b", r"hoc tap", r"co van",
        r"tinh hinh", r"nhan xet", r"\bsemester\b", r"hoc ky", r"gpa cua (toi|minh|em)",
        r"\bmy gpa\b", r"analy[sz]e", r"cai thien", r"\bimprove\b", r"mon (yeu|kem)",
        r"ket qua",
    ]

    # General definitions of GPA, graduation requirements, calculation logic
    ACADEMIC = [
        r"la gi", r"what is", r"how is", r"cach tinh", r"tinh gpa", r"tinh diem",
        r"how.*calculated", r"definition", r"dinh nghia", r"thang diem", r"grade scale",
        r"\bcredits?\b", r"tin chi", r"quy dinh", r"quy che", r"xep loai",
    ]

    # Hello, how are you, who are you
    GREETING = [
        r"\bhello\b", r"\bhi\b", r"\bhey\b", r"\bchao\b", r"khoe khong", r"ban la ai",
        r"who are you", r"how are you", r"nice to meet",
    ]

    @staticmethod
    def _matches(msg: str, patterns) -> bool:
        return any(re.search(pattern, msg) for pattern in patterns)

    @classmethod
    def classify(cls, message: str) -> str:
        msg = normalize(message)

        if cls._matches(msg, cls.FINAL_EXAM):
            return "FinalExamPrediction"
        if cls._matches(msg, cls.GOAL):
            return "GoalPlanning"
        if cls._matches(msg, cls.ANALYSIS):
            return "PersonalAnalysis"
        if cls._matches(msg, cls.ACADEMIC):
            return "AcademicQuestion"
        if cls._matches(msg, cls.GREETING) or len(msg.split()) <= 2:
            return "GeneralChat"

        # Unrecognized questions get a personalised analysis rather than a canned greeting
        return "PersonalAnalysis"
