FROM python:3.11-slim

ENV DEBIAN_FRONTEND=noninteractive
ENV PORT=7860
ENV HOST=0.0.0.0
ENV MODEL_ENDPOINT=http://127.0.0.1:8080/humanize
ENV MODEL_DIR=/app/model-service/trained-humanizer-v2
ENV BASE_MODEL=Qwen/Qwen2.5-0.5B-Instruct
ENV MODEL_TIMEOUT_MS=180000
ENV PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends nodejs npm curl \
  && rm -rf /var/lib/apt/lists/*

COPY model-service/requirements.txt ./model-service/requirements.txt
RUN pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch \
  && grep -v '^torch$' ./model-service/requirements.txt > /tmp/requirements-no-torch.txt \
  && pip install --no-cache-dir -r /tmp/requirements-no-torch.txt

COPY package.json server.js app.js index.html styles.css ./
COPY about.html contact.html privacy.html terms.html ./
COPY articles ./articles
COPY src ./src
COPY model-service ./model-service
COPY deploy/start-production.sh ./deploy/start-production.sh

RUN chmod +x ./deploy/start-production.sh

EXPOSE 7860
CMD ["./deploy/start-production.sh"]
