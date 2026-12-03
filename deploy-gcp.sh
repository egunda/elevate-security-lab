#!/usr/bin/env bash
# ==============================================================================
# Automated Google Cloud Deployment Script (Cloud Run + Cloud SQL + Memorystore)
# ==============================================================================

set -e

PROJECT_ID=""
REGION="us-central1"
APP_NAME="fintech-ledger"

while [[ "$#" -gt 0 ]]; do
    case $1 in
        --project) PROJECT_ID="$2"; shift ;;
        --region) REGION="$2"; shift ;;
        -h|--help)
            echo "Usage: ./deploy-gcp.sh --project YOUR_PROJECT_ID [--region us-central1]"
            exit 0
            ;;
        *) echo "Unknown parameter: $1"; exit 1 ;;
    esac
    shift
done

if [ -z "$PROJECT_ID" ]; then
    echo "[-] Error: --project PROJECT_ID is required."
    echo "Usage: ./deploy-gcp.sh --project YOUR_PROJECT_ID [--region us-central1]"
    exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_URL="${REGION}-docker.pkg.dev/${PROJECT_ID}/${APP_NAME}-repo"

echo "======================================================================"
echo "   Deploying FinTech Multi-Tier Benchmark to Google Cloud"
echo "   Project: ${PROJECT_ID}"
echo "   Region:  ${REGION}"
echo "======================================================================"

echo "[1/5] Configuring Google Cloud project and enabling required services..."
gcloud config set project "${PROJECT_ID}"
gcloud services enable \
    run.googleapis.com \
    sqladmin.googleapis.com \
    redis.googleapis.com \
    vpcaccess.googleapis.com \
    artifactregistry.googleapis.com \
    cloudbuild.googleapis.com

echo "[2/5] Creating Artifact Registry repository (if not already created)..."
gcloud artifacts repositories create "${APP_NAME}-repo" \
    --repository-format=docker \
    --location="${REGION}" \
    --description="Repository for FinTech Ledger containers" || true

echo "[3/5] Building and pushing container images via Google Cloud Build..."

echo " -> Submitting Modern API (Python FastAPI)..."
gcloud builds submit "${SCRIPT_DIR}/modern_api" --tag "${REPO_URL}/modern-api:latest"

echo " -> Submitting Legacy Core Engine (Java Spring Boot)..."
gcloud builds submit "${SCRIPT_DIR}/legacy_ledger" --tag "${REPO_URL}/legacy-ledger:latest"

echo " -> Submitting Frontend UI (React + TypeScript)..."
gcloud builds submit "${SCRIPT_DIR}/frontend" --tag "${REPO_URL}/frontend:latest"

echo "[4/5] Initializing and applying Terraform infrastructure..."
cd "${SCRIPT_DIR}/terraform"
terraform init
terraform apply -auto-approve \
    -var="project_id=${PROJECT_ID}" \
    -var="region=${REGION}" \
    -var="app_name=${APP_NAME}"

echo "[5/5] Deployment Complete!"
echo "======================================================================"
echo "Terraform Outputs:"
terraform output

echo ""
echo "To initialize the Cloud SQL database with seed data:"
echo "gcloud sql import sql \$(terraform output -raw postgres_ip) gs://YOUR_BUCKET/init.sql --database=fintech_db"
echo "======================================================================"
