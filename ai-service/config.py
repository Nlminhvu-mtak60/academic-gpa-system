import os
from pathlib import Path


def _load_dotenv(path: Path) -> None:
    """Minimal .env loader (KEY=VALUE lines); real environment variables take precedence."""
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


_load_dotenv(Path(__file__).with_name(".env"))


def _float_or_none(value):
    try:
        return float(value) if value not in (None, "") else None
    except ValueError:
        return None


APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
IS_PRODUCTION = APP_ENV == "production"

_DEV_API_KEY = "SuperSecretAiAdvisorApiKey123!"
SHARED_API_KEY = os.getenv("AI_SERVICE_API_KEY", "" if IS_PRODUCTION else _DEV_API_KEY)
if IS_PRODUCTION and (len(SHARED_API_KEY) < 24 or SHARED_API_KEY == _DEV_API_KEY):
    raise RuntimeError("AI_SERVICE_API_KEY must be set to a private value of at least 24 characters in production.")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash")
GEMINI_FALLBACK_MODELS = [m.strip() for m in os.getenv("GEMINI_FALLBACK_MODELS", "gemini-3.5-flash-lite").split(",") if m.strip()]
# Unset = model default. Gemini 3.x models are tuned for their default temperature.
GEMINI_TEMPERATURE = _float_or_none(os.getenv("GEMINI_TEMPERATURE"))
# Gemini 3.x reasoning depth: "minimal" | "low" | "medium" | "high" (empty = model default, slowest).
# Math is done by deterministic tools, so low thinking keeps answers quick without losing accuracy.
GEMINI_THINKING_LEVEL = os.getenv("GEMINI_THINKING_LEVEL", "low").strip().lower()
GEMINI_TIMEOUT_SECONDS = float(os.getenv("GEMINI_TIMEOUT_SECONDS", "25"))
GEMINI_MAX_TOOL_ROUNDS = int(os.getenv("GEMINI_MAX_TOOL_ROUNDS", "3"))
# Total LLM time per chat request (all models and tool rounds); keep below the backend AiService:TimeoutSeconds (75)
GEMINI_TOTAL_BUDGET_SECONDS = float(os.getenv("GEMINI_TOTAL_BUDGET_SECONDS", "50"))
