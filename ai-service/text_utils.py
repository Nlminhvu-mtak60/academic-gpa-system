import re
import unicodedata
from typing import Optional


def normalize(text: str) -> str:
    """Lowercase and strip Vietnamese diacritics so 'Phân tích' and 'phan tich' match the same pattern."""
    text = text.lower().replace("đ", "d")
    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    return re.sub(r"\s+", " ", text).strip()


_NUMBER = re.compile(r"(?<![\w.,])(\d{1,2}(?:[.,]\d{1,2})?)(?![\d.,])")


_LETTER_GRADE = re.compile(r"(?:duoc|dat|diem|len|get an?|grade)\s+([abcdf]\+?)(?![\w+])")


def extract_letter_grade(text: str) -> Optional[str]:
    """Letter grade the student is aiming for, e.g. 'được B+' -> 'B+'."""
    match = _LETTER_GRADE.search(normalize(text))
    return match.group(1).upper() if match else None


def extract_score(text: str, max_value: float = 10.0) -> Optional[float]:
    """Return the first number in the text that fits a GPA/score range (0..max_value)."""
    for match in _NUMBER.finditer(text):
        value = float(match.group(1).replace(",", "."))
        if 0.0 < value <= max_value:
            return value
    return None
