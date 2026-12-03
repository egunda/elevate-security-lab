terraform {
  required_version = ">= 1.5.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.15"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# 1. Enable Required Google Cloud APIs
resource "google_project_service" "services" {
  for_each = toset([
    "run.googleapis.com",
    "sqladmin.googleapis.com",
    "redis.googleapis.com",
    "vpcaccess.googleapis.com",
    "artifactregistry.googleapis.com",
    "compute.googleapis.com",
    "iam.googleapis.com"
  ])
  service            = each.key
  disable_on_destroy = false
}

# 2. Artifact Registry for Container Images
resource "google_artifact_registry_repository" "repo" {
  depends_on    = [google_project_service.services]
  location      = var.region
  repository_id = "${var.app_name}-repo"
  description   = "Docker repository for FinTech Ledger multi-tier services"
  format        = "DOCKER"
}

# 3. Serverless VPC Access Connector
resource "google_vpc_access_connector" "connector" {
  depends_on    = [google_project_service.services]
  name          = "${var.app_name}-vpc-conn"
  region        = var.region
  ip_cidr_range = "10.8.0.0/28"
  network       = "default"
}

# 4. Cloud SQL PostgreSQL Instance
resource "google_sql_database_instance" "postgres" {
  depends_on       = [google_project_service.services]
  name             = "${var.app_name}-db-${substr(md5(var.project_id), 0, 6)}"
  database_version = "POSTGRES_15"
  region           = var.region

  settings {
    tier = "db-f1-micro"
    ip_configuration {
      ipv4_enabled = true
    }
  }
  deletion_protection = false
}

resource "google_sql_database" "database" {
  name     = "fintech_db"
  instance = google_sql_database_instance.postgres.name
}

resource "google_sql_user" "user" {
  name     = "fintech_user"
  instance = google_sql_database_instance.postgres.name
  password = var.db_password
}

# 5. Cloud Memorystore Redis Instance
resource "google_redis_instance" "cache" {
  depends_on     = [google_project_service.services]
  name           = "${var.app_name}-redis"
  tier           = "BASIC"
  memory_size_gb = 1
  region         = var.region
}

# 6. Service Accounts for Cloud Run Tiers
resource "google_service_account" "api_sa" {
  account_id   = "${var.app_name}-api-sa"
  display_name = "Service Account for FinTech Modern API"
}

resource "google_service_account" "legacy_sa" {
  account_id   = "${var.app_name}-legacy-sa"
  display_name = "Service Account for FinTech Legacy Ledger Engine"
}

# Storage Admin role granted to legacy engine (simulates ambient over-privileged workload identity for VULN-13)
resource "google_project_iam_member" "legacy_storage_admin" {
  project = var.project_id
  role    = "roles/storage.admin"
  member  = "serviceAccount:${google_service_account.legacy_sa.email}"
}

# 7. Cloud Run Services

# Tier 3: Legacy Java Ledger Engine
resource "google_cloud_run_v2_service" "legacy_ledger" {
  depends_on = [google_artifact_registry_repository.repo, google_vpc_access_connector.connector]
  name       = "${var.app_name}-legacy"
  location   = var.region
  ingress    = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.legacy_sa.email
    vpc_access {
      connector = google_vpc_access_connector.connector.id
      egress    = "ALL_TRAFFIC"
    }
    containers {
      image = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.repo.name}/legacy-ledger:latest"
      ports {
        container_port = 8080
      }
      env {
        name  = "DATABASE_URL"
        value = "jdbc:postgresql://${google_sql_database_instance.postgres.public_ip_address}:5432/fintech_db"
      }
      env {
        name  = "DB_USER"
        value = "fintech_user"
      }
      env {
        name  = "DB_PASSWORD"
        value = var.db_password
      }
      env {
        name  = "INTERNAL_SERVICE_SECRET"
        value = var.internal_secret
      }
    }
  }
}

# Tier 2: Modern Python FastAPI
resource "google_cloud_run_v2_service" "modern_api" {
  depends_on = [google_artifact_registry_repository.repo, google_vpc_access_connector.connector, google_cloud_run_v2_service.legacy_ledger]
  name       = "${var.app_name}-api"
  location   = var.region
  ingress    = "INGRESS_TRAFFIC_ALL"

  template {
    service_account = google_service_account.api_sa.email
    vpc_access {
      connector = google_vpc_access_connector.connector.id
      egress    = "ALL_TRAFFIC"
    }
    containers {
      image = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.repo.name}/modern-api:latest"
      ports {
        container_port = 8000
      }
      env {
        name  = "DATABASE_URL"
        value = "postgresql://fintech_user:${var.db_password}@${google_sql_database_instance.postgres.public_ip_address}:5432/fintech_db"
      }
      env {
        name  = "REDIS_URL"
        value = "redis://${google_redis_instance.cache.host}:${google_redis_instance.cache.port}/0"
      }
      env {
        name  = "LEGACY_SERVICE_URL"
        value = google_cloud_run_v2_service.legacy_ledger.uri
      }
      env {
        name  = "INTERNAL_SERVICE_SECRET"
        value = var.internal_secret
      }
    }
  }
}

# Tier 1: Frontend React SPA
resource "google_cloud_run_v2_service" "frontend" {
  depends_on = [google_artifact_registry_repository.repo, google_cloud_run_v2_service.modern_api]
  name       = "${var.app_name}-ui"
  location   = var.region
  ingress    = "INGRESS_TRAFFIC_ALL"

  template {
    containers {
      image = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.repo.name}/frontend:latest"
      ports {
        container_port = 80
      }
      env {
        name  = "VITE_API_URL"
        value = "${google_cloud_run_v2_service.modern_api.uri}/api/v1"
      }
    }
  }
}

# Allow public unauthenticated access to Frontend and API services
resource "google_cloud_run_v2_service_iam_member" "public_frontend" {
  location = var.region
  name     = google_cloud_run_v2_service.frontend.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_service_iam_member" "public_api" {
  location = var.region
  name     = google_cloud_run_v2_service.modern_api.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}

resource "google_cloud_run_v2_service_iam_member" "public_legacy" {
  location = var.region
  name     = google_cloud_run_v2_service.legacy_ledger.name
  role     = "roles/run.invoker"
  member   = "allUsers"
}
