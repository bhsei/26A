# Scheduled PostgreSQL-to-Neo4j sync (REQ-ML-008). Run by the graph-sync
# service in docker-compose.yml; settings come from Compose, not from .env.
FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY graph_sync.py .

CMD ["python", "graph_sync.py", "--loop", "300"]
