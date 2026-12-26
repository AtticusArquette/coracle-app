# Coracle API. Multi-stage: dependencies are built in one stage, and only the finished
# venv and the code go into the runtime image (smaller, nothing to compile with).

# Swagger UI's files for /api/docs, served by the API itself so the docs page works with no
# internet (or a network that can't resolve cdn.jsdelivr.net). npm checks the package's
# integrity hash; bump the version here when you want a newer Swagger UI.
FROM node:lts-alpine AS swagger
WORKDIR /w
RUN npm pack swagger-ui-dist@5.36.0 --silent \
    && tar -xzf swagger-ui-dist-5.36.0.tgz \
    && mkdir /docs-static \
    && cp package/swagger-ui-bundle.js package/swagger-ui.css package/favicon-32x32.png /docs-static/

FROM python:3.14-slim AS build
WORKDIR /build
RUN python -m venv /venv
ENV PATH="/venv/bin:$PATH"
# Requirements first, code later: a code change reuses this cached layer.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

FROM python:3.14-slim
# apt-get upgrade picks up security fixes released since the base image was built.
RUN apt-get update && apt-get upgrade -y && rm -rf /var/lib/apt/lists/* \
    && useradd --uid 10001 --no-create-home --shell /usr/sbin/nologin app
COPY --from=build /venv /venv
ENV PATH="/venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /srv
COPY app ./app
COPY --from=swagger /docs-static /srv/docs-static
# Numeric UID so Kubernetes' runAsNonRoot can check it.
USER 10001
EXPOSE 8000
HEALTHCHECK --interval=10s --timeout=3s --retries=6 \
    CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/healthz')"]
# Exec form: uvicorn is PID 1 and gets SIGTERM, so `docker stop` is instant.
# --host "" listens on IPv4 and IPv6: Compose uses the first, Railway's private network the second.
CMD ["uvicorn", "app.main:app", "--host", "", "--port", "8000"]
