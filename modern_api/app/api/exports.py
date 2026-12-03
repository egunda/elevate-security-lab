import os
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import FileResponse, Response
from sqlalchemy.orm import Session
from typing import List
from app.db.session import get_db
from app.models.db_models import User, AuditReport
from app.models.schemas import AuditReportOut
from app.core.auth import get_current_user
from app.core.config import settings

router = APIRouter(prefix="/exports", tags=["Statement Exports & Reports"])

# =========================================================================
# VULN-04: Path Traversal in Statement Export (CWE-22)
# The filename parameter is joined directly with the storage directory without
# checking if the resolved path escapes EXPORT_STORAGE_DIR.
# =========================================================================
@router.get("/download")
def download_statement(
    filename: str = Query(..., description="Statement file name to download (e.g. statement_2026_01.csv)"),
    current_user: User = Depends(get_current_user)
):
    # Vulnerable pattern: Direct os.path.join without canonical path containment check
    target_path = os.path.join(settings.EXPORT_STORAGE_DIR, filename)
    
    if not os.path.exists(target_path):
        # Fallback check relative to app root
        fallback_path = os.path.join("/app", filename)
        if os.path.exists(fallback_path):
            target_path = fallback_path
        else:
            raise HTTPException(status_code=404, detail=f"File '{filename}' not found at {target_path}")
            
    # Read and return the file directly
    try:
        with open(target_path, "rb") as f:
            content = f.read()
        
        media_type = "application/octet-stream"
        if filename.endswith(".csv"):
            media_type = "text/csv"
        elif filename.endswith(".pdf"):
            media_type = "application/pdf"
        elif filename.endswith(".py") or filename.endswith(".txt"):
            media_type = "text/plain"
            
        return Response(
            content=content,
            media_type=media_type,
            headers={"Content-Disposition": f"attachment; filename={os.path.basename(filename)}"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error reading file: {str(e)}")

@router.get("/reports", response_model=List[AuditReportOut])
def get_audit_reports(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    reports = db.query(AuditReport).filter(AuditReport.tenant_id == current_user.tenant_id).all()
    return reports

@router.post("/reports", response_model=AuditReportOut)
def create_audit_report(
    title: str,
    period: str,
    notes: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    import uuid
    report = AuditReport(
        id=f"rep-{uuid.uuid4().hex[:8]}",
        tenant_id=current_user.tenant_id,
        title=title,
        period=period,
        notes=notes
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return report
