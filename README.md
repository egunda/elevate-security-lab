# FinTech Asset & Payment Ledger

Credits to **Daniel Lees** (leesd@google.com) original repo: 
https://github.com/cloud-gtm/leesd/tree/main/fintech_ledger

An enterprise multi-tier FinTech application for asset portfolio management, real-time payments, double-entry ledger accounting, and legacy batch settlement processing.

---

## Key Capabilities

- **Portfolio & Account Management**: Multi-role web dashboard for viewing account balances, portfolio positions, and account settings (`TRADER`, `PARTNER`, `ADMIN`).
- **Real-Time Transfers & Rebalancing**: Peer-to-peer and inter-account fund transfers with automated portfolio rebalancing workflows.
- **Legacy Batch Settlement Engine**: XML-based settlement batch ingestion and double-entry reconciliation backed by PostgreSQL.
- **Analytics, Reporting & Exports**: Transaction analytics, audit report views, and downloadable CSV financial statements.
- **Partner Integrations**: JWT-authenticated REST APIs, webhook event delivery, and an internal service bridge to the core settlement tier.

---

## Architecture Overview

The platform uses a hybrid multi-tier architecture combining a modern API/UI layer with a core Java settlement engine:

- **Frontend Tier (`frontend/`)**: React 18 + TypeScript SPA built with Vite and TailwindCSS, served via Nginx (Port `3000`).
- **Modern API Tier (`modern_api/`)**: Python 3.11 FastAPI service with SQLAlchemy, Pydantic, JWT authentication, and Redis integration (Port `8000`).
- **Legacy Core Settlement Tier (`legacy_ledger/`)**: Java 17 Spring Boot service with JDBC ledger persistence and XML batch settlement processing (Port `8080`).
- **Database & Cache**: PostgreSQL 15 (double-entry ledger & seed data, Port `5432`) and Redis 7 (caching & async job coordination, Port `6379`).

```text
                       ┌─────────────────────────────────┐
                       │   React + TypeScript SPA (UI)   │
                       │          (Port 3000)            │
                       └────────────────┬────────────────┘
                                        │
                                        │ REST / JWT
                                        ▼
                       ┌─────────────────────────────────┐
                       │    Modern Python FastAPI API    │
                       │          (Port 8000)            │
                       └───────┬───────────────┬─────────┘
                               │               │
            Internal HTTP/REST │               │ Cache / Async Jobs
                               ▼               ▼
    ┌──────────────────────────────┐    ┌──────────────┐
    │  Legacy Java Spring Boot     │    │   Redis 7    │
    │  Settlement Engine (8080)    │    │ (Port 6379)  │
    └──────────────┬───────────────┘    └──────────────┘
                   │
                   └───────────┬───────────────┐
                               ▼
                    ┌─────────────────────┐
                    │   PostgreSQL 15     │
                    │     (Port 5432)     │
                    └─────────────────────┘
```

---

## Repository Structure

```text
.
├── frontend/          # React 18 + TypeScript + TailwindCSS SPA (Vite + Nginx)
├── modern_api/        # Python 3.11 FastAPI service (auth, accounts, transfers, analytics, exports, webhooks)
├── legacy_ledger/     # Java 17 Spring Boot core ledger & XML batch settlement engine
├── seed_data/         # PostgreSQL schema & seed SQL, sample settlement XML, and CSV statements
├── terraform/         # Google Cloud Infrastructure as Code (Cloud Run, Cloud SQL, Memorystore, VPC)
├── docker-compose.yml # Local multi-container development stack
└── deploy-gcp.sh      # Automated container build and Terraform deployment script for GCP
```

---

## Quick Start (Local Development via Docker Compose)

### Prerequisites
- Docker & Docker Compose v2+

### 1. Start All Services
```bash
docker compose up --build
```

Docker Compose initializes PostgreSQL with the double-entry ledger schema and seed data (`seed_data/init.sql`) and starts all services:

| Service | URL |
| :--- | :--- |
| **Frontend Web UI** | http://localhost:3000 |
| **Modern API (Swagger Docs)** | http://localhost:8000/docs |
| **Modern API Health Check** | http://localhost:8000/health |
| **Legacy Settlement Engine** | http://localhost:8080 |

### 2. Local Development Accounts
The local database seed creates three sample accounts for development:

| Username | Password | Role | Description |
| :--- | :--- | :--- | :--- |
| `alice_trader` | `TraderPass123!` | `TRADER` | Standard trader account (Portfolio A) |
| `bob_partner` | `PartnerPass456!` | `PARTNER` | External partner account (Portfolio B) |
| `admin_ops` | `AdminMaster789!` | `ADMIN` | Operations administrator |

---

## API Overview

The Modern API (`modern_api`) exposes versioned REST endpoints (documented interactively at `/docs`):

- **Auth (`auth`)**: Login and JWT token issuance.
- **Accounts (`accounts`)**: Account profiles, balances, and portfolio holdings.
- **Transfers (`transfers`)**: Fund transfers and portfolio rebalancing operations.
- **Analytics (`analytics`)**: Account and ledger transaction summaries.
- **Exports (`exports`)**: Financial statement downloads.
- **Webhooks (`webhooks`)**: Partner webhook registration and delivery.
- **Legacy Bridge (`legacy_bridge`)**: Proxied settlement and batch submission endpoints backed by `legacy_ledger`.

---

## Google Cloud Deployment

Serverless Google Cloud infrastructure (Cloud Run services, Cloud SQL for PostgreSQL, Memorystore for Redis, Artifact Registry, and Serverless VPC Access) is defined under [terraform/](./terraform/).

### Prerequisites
- Authenticated `gcloud` CLI with access to the target GCP project
- Terraform CLI installed

### Deploy
```bash
./deploy-gcp.sh --project YOUR_GCP_PROJECT_ID --region us-central1
```

This enables the required GCP APIs, builds and pushes the three container images via Cloud Build, and applies the Terraform configuration.
