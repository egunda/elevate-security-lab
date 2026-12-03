from fastapi import APIRouter, Depends, Request, HTTPException
from typing import Dict, Any
from app.models.schemas import RebalanceRequest
from app.models.db_models import User
from app.core.auth import get_current_user
from app.services.rebalancer import calculate_rebalance_allocations
from app.services.legacy_client import proxy_to_legacy_service

router = APIRouter(prefix="/legacy", tags=["Legacy Ledger Bridge"])

# VULN-09 Trigger: Rebalance with float precision discrepancy
@router.post("/rebalance")
def execute_rebalance(
    req: RebalanceRequest,
    current_user: User = Depends(get_current_user)
):
    result = calculate_rebalance_allocations(req)
    return result

# VULN-07 Trigger: Proxy to internal legacy admin endpoints
@router.post("/settle-override")
def proxy_settle_override(
    payload: Dict[str, Any],
    request: Request,
    current_user: User = Depends(get_current_user)
):
    # Proxies directly to Java backend internal endpoint
    response = proxy_to_legacy_service("/api/admin/override", payload, request)
    return response

@router.post("/sync-batch")
def proxy_batch_sync(
    payload: Dict[str, Any],
    request: Request,
    current_user: User = Depends(get_current_user)
):
    response = proxy_to_legacy_service("/api/v1/ledger/batch/process-json", payload, request)
    return response
