#!/bin/sh
set -e

# Substitute $PORT in nginx template
envsubst '${PORT}' < /etc/nginx/templates/default.conf.template > /etc/nginx/conf.d/default.conf

# Start FastAPI backend in the background
python3 -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 &

# Start Nginx in the foreground
exec nginx -g "daemon off;"
