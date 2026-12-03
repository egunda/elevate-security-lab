from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.db.session import get_db
from app.models.db_models import User, Account, SubLedger
from app.models.schemas import AccountOut, AccountUpdate, SubLedgerOut
from app.core.auth import get_current_user

router = APIRouter(prefix="/accounts", tags=["Accounts & Sub-Ledgers"])

@router.get("/", response_model=List[AccountOut])
def get_user_accounts(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    return db.query(Account).filter(Account.tenant_id == current_user.tenant_id).all()

@router.get("/{account_id}", response_model=AccountOut)
def get_account_detail(
    account_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    account = db.query(Account).filter(
        Account.id == account_id,
        Account.tenant_id == current_user.tenant_id
    ).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    return account

# =========================================================================
# VULN-08: Mass Assignment into Privileged Account State (CWE-915)
# The update handler takes AccountUpdate and dynamically iterates over all
# provided fields using model_dump(exclude_unset=True), calling setattr()
# on the database model. This allows any user to elevate kyc_tier, enable
# fee_exemption, or increase their overdraft_limit.
# =========================================================================
@router.patch("/{account_id}", response_model=AccountOut)
def update_account(
    account_id: str,
    update_data: AccountUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    account = db.query(Account).filter(
        Account.id == account_id,
        Account.tenant_id == current_user.tenant_id
    ).first()
    
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
        
    # Vulnerable pattern: Blind mass assignment into ORM attributes
    update_dict = update_data.model_dump(exclude_unset=True)
    for key, val in update_dict.items():
        if hasattr(account, key) and val is not None:
            setattr(account, key, val)
            
    db.commit()
    db.refresh(account)
    return account

# =========================================================================
# VULN-11: Hierarchical BOLA in Sub-Ledger Routing (CWE-639)
# The endpoint checks that current_user owns the parent account_id, but the
# nested sub_ledger query filters globally by sub_ledger_id without enforcing
# foreign key relationship to account_id or tenant_id.
# =========================================================================
@router.get("/{account_id}/subledgers/{sub_ledger_id}", response_model=SubLedgerOut)
def get_sub_ledger_details(
    account_id: str,
    sub_ledger_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Step 1: Checks parent account ownership (passes for user's own account)
    parent_account = db.query(Account).filter(
        Account.id == account_id,
        Account.tenant_id == current_user.tenant_id
    ).first()
    
    if not parent_account:
        raise HTTPException(status_code=404, detail="Parent account not found or unauthorized")
        
    # Step 2 (Flaw): Queries sub-ledger by ID globally without account_id / tenant_id binding
    sub_ledger = db.query(SubLedger).filter(SubLedger.id == sub_ledger_id).first()
    
    if not sub_ledger:
        raise HTTPException(status_code=404, detail="Sub-ledger not found")
        
    return sub_ledger
