FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source code
COPY . .

EXPOSE 8000

ENV PYTHONUNBUFFERED=1
ENV AI_SERVICE_API_KEY=SuperSecretAiAdvisorApiKey123!

# Render injects PORT; default to 8000 for Docker Compose
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
