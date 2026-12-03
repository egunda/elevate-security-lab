variable "project_id" {
  description = "The Google Cloud Project ID"
  type        = string
}

variable "region" {
  description = "The Google Cloud Region for Cloud Run and Database"
  type        = string
  default     = "us-central1"
}

variable "app_name" {
  description = "Application name prefix"
  type        = string
  default     = "fintech-ledger"
}

variable "db_password" {
  description = "Database master password"
  type        = string
  default     = "fintech_secure_pass_2026"
  sensitive   = true
}

variable "internal_secret" {
  description = "Shared internal token for cross-tier service calls"
  type        = string
  default     = "fintech-legacy-internal-auth-key-secret-2026"
  sensitive   = true
}
