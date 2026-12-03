FROM python:3.11-slim

WORKDIR /app

# Install system dependencies for psycopg2 and curl health checks
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Create storage directory for exports (VULN-04)
RUN mkdir -p /var/data/exports && mkdir -p /app/exports
COPY app /app/app

# Pre-populate sample export file
RUN echo "Date,TransactionId,Type,Amount,Currency,Status\n2026-01-05,tx-1001,INTERNAL_TRANSFER,1500.00,USD,SETTLED\n2026-01-18,tx-1002,SETTLEMENT,3200.50,USD,AUTHORIZED" > /var/data/exports/statement_2026_01.csv

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
