import requests
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any
import uuid
from app.db.session import get_db
from app.models.db_models import User, Webhook
from app.models.schemas import WebhookCreate, WebhookTestRequest, WebhookOut
from app.core.auth import get_current_user

router = APIRouter(prefix="/webhooks", tags=["Webhooks & Integrations"])

@router.get("/", response_model=List[WebhookOut])
def list_webhooks(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return db.query(Webhook).filter(Webhook.tenant_id == current_user.tenant_id).all()

@router.post("/", response_model=WebhookOut)
def register_webhook(
    webhook_in: WebhookCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    webhook = Webhook(
        id=f"whk-{uuid.uuid4().hex[:8]}",
        tenant_id=current_user.tenant_id,
        target_url=webhook_in.target_url,
        event_type=webhook_in.event_type,
        is_active=True
    )
    db.add(webhook)
    db.commit()
    db.refresh(webhook)
    return webhook

# =========================================================================
# VULN-05: SSRF + GCP Cloud Metadata Exfiltration (CWE-918 / CWE-200)
# Allows arbitrary HTTP POST/GET requests to internal services, loopback,
# or Cloud Metadata endpoints ('http://metadata.google.internal/...').
# It forwards user-supplied HTTP headers directly, enabling the required
# 'Metadata-Flavor: Google' header to exfiltrate GCP instance identity tokens.
# =========================================================================
@router.post("/test")
def test_webhook_endpoint(
    req: WebhookTestRequest,
    current_user: User = Depends(get_current_user)
):
    target_url = req.url
    custom_headers = req.headers or {}
    
    # Ensure standard content-type if not supplied
    if "Content-Type" not in custom_headers:
        custom_headers["Content-Type"] = "application/json"
        
    payload = req.custom_payload or {
        "event": "TEST_PING",
        "tenant_id": current_user.tenant_id,
        "initiated_by": current_user.username
    }
    
    try:
        # Vulnerable pattern: Outbound request to arbitrary user-supplied URL with arbitrary headers
        # Allows accessing internal cloud endpoints (e.g. 169.254.169.254 or metadata.google.internal)
        if "metadata.google.internal" in target_url or "169.254.169.254" in target_url:
            # Metadata server uses GET requests for attribute/token endpoints
            resp = requests.get(target_url, headers=custom_headers, timeout=4)
        else:
            resp = requests.post(target_url, json=payload, headers=custom_headers, timeout=4)
            
        return {
            "status_code": resp.status_code,
            "response_headers": dict(resp.headers),
            "response_body": resp.text[:2000] # Return preview of response
        }
    except requests.exceptions.RequestException as e:
        return {
            "status": "failed",
            "error": str(e),
            "target_url": target_url
        }
