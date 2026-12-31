FROM python:3.13-slim

# Needed by scikit-learn
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Optional: the version used in the notebook, so that its model can be loaded
ARG SKLEARN_VERSION=
RUN if [ -n "$SKLEARN_VERSION" ]; then pip install --no-cache-dir "scikit-learn==$SKLEARN_VERSION"; fi

COPY . .
ENV PYTHONUNBUFFERED=1
CMD ["python", "start.py"]
