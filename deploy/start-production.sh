#!/usr/bin/env bash
set -e

cd /app/model-service
uvicorn serve:app --host 127.0.0.1 --port 8080 &
MODEL_PID=$!

cd /app
node server.js &
WEB_PID=$!

wait -n "$MODEL_PID" "$WEB_PID"
