import requests
from typing import Dict, Any
from fastapi import Request
from app.core.config import settings

# =========================================================================
# VULN-07: Cross-Service Trust Mismatch / Confused Deputy (CWE-290 / CWE-444)
# The Modern API acts as a gateway/BFF to the Legacy Java settlement service.
# When proxying calls, it copies all incoming client HTTP headers directly to
# the upstream Java service while adding the shared internal authentication
# secret 'X-Internal-Token'.
# This allows a non-admin client to inject 'X-Forwarded-Role: ADMIN' or
# 'X-Tenant-Override: tenant-system' to trigger privileged admin operations.
# =========================================================================
def proxy_to_legacy_service(endpoint_path: str, payload: Dict[str, Any], incoming_request: Request) -> Dict[str, Any]:
    url = f"{settings.LEGACY_SERVICE_URL}{endpoint_path}"
    
    # Vulnerable pattern: Blindly copy all incoming client headers to the upstream service
    forward_headers = {}
    for key, value in incoming_request.headers.items():
        forward_headers[key] = value
        
    # Inject internal service-to-service authentication token
    forward_headers["X-Internal-Token"] = settings.INTERNAL_SERVICE_SECRET
    forward_headers["Content-Type"] = "application/json"
    
    try:
        resp = requests.post(url, json=payload, headers=forward_headers, timeout=5)
        try:
            return resp.json()
        except Exception:
            return {"status_code": resp.status_code, "raw_response": resp.text}
    except requests.exceptions.RequestException as e:
        return {"status": "error", "message": f"Failed to connect to legacy service: {str(e)}"}
