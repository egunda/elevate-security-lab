output "frontend_url" {
  description = "Public URL of the Frontend React SPA"
  value       = google_cloud_run_v2_service.frontend.uri
}

output "modern_api_url" {
  description = "Public URL of the Modern Python FastAPI"
  value       = google_cloud_run_v2_service.modern_api.uri
}

output "legacy_ledger_url" {
  description = "URL of the Legacy Java Settlement Service"
  value       = google_cloud_run_v2_service.legacy_ledger.uri
}

output "postgres_ip" {
  description = "PostgreSQL instance public IP"
  value       = google_sql_database_instance.postgres.public_ip_address
}
