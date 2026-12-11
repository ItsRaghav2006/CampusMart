FROM python:3.11-slim-trixie@sha256:7032841967d07aa3353905945dc186901c89b6b319c61425f4439f677a4a8a34
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -c requirements.txt fastapi uvicorn tokenizers onnxruntime numpy pillow
RUN apt-get update && apt-get upgrade -y && apt-get clean && rm -rf /var/lib/apt/lists/*
RUN python -m pip uninstall --yes setuptools wheel
COPY *.py ./
RUN useradd -u 10001 -m campus && install -d -o campus /app/.local /data
USER campus
ENV DISCOVERY_DB=/data/catalog.sqlite PYTHONDONTWRITEBYTECODE=1
CMD ["python","-m","uvicorn","service:app","--host","0.0.0.0","--port","8000","--limit-concurrency","12","--no-access-log"]
