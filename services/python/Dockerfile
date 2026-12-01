FROM python:3.11-slim
WORKDIR /app
COPY services/python/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --uid 10001 app
COPY services/python/ /app/services/python/
USER app
CMD ["uvicorn","services.python.main:app","--host","0.0.0.0","--port","8111"]
