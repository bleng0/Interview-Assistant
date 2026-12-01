FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/app/.cache/huggingface \
    XDG_CACHE_HOME=/app/.cache

RUN apt-get update && apt-get install -y --no-install-recommends \
      default-jre-headless ffmpeg libsndfile1 \
 && rm -rf /var/lib/apt/lists/*

RUN useradd -m app
WORKDIR /app

COPY requirements.txt .
# Install CPU-only PyTorch first to avoid ~2.5 GB CUDA wheel bloat on t3.small
RUN pip install --index-url https://download.pytorch.org/whl/cpu "torch>=2.13.0" \
 && pip install -r requirements.txt

COPY backend/ /app/
RUN mkdir -p /app/.cache /app/uploads && chown -R app:app /app

USER app

# Warm ML model caches at build time so first requests are fast
RUN python -c "from sentence_transformers import SentenceTransformer; SentenceTransformer('all-MiniLM-L6-v2')" \
 && python -c "from faster_whisper import WhisperModel; WhisperModel('base', device='cpu', compute_type='int8')" \
 && python -c "import language_tool_python; t = language_tool_python.LanguageTool('en-US'); t.close()"

EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/api/v1/health')"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
