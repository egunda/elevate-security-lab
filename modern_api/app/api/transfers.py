import json
import uuid
from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.db.session import get_db, redis_client
from app.models.db_models import User, Account, Transaction
from app.models.schemas import TransferRequest, TransactionOut
from app.core.auth import get_current_user

router = APIRouter(prefix="/transfers", tags=["Transfers & Payments"])

# =========================================================================
# VULN-02: Client-Side 2FA Step-Skip / State Desynchronization (CWE-840)
# The transfer endpoint requires 2FA for transactions > $10,000. However,
# it blindly checks the client-supplied boolean 'two_factor_verified' in the
# JSON payload instead of validating a server-side OTP session token in Redis.
# =========================================================================
@router.post("/direct", response_model=TransactionOut)
def execute_direct_transfer(
    transfer_in: TransferRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    from_acc = db.query(Account).filter(
        Account.id == transfer_in.from_account_id,
        Account.tenant_id == current_user.tenant_id
    ).first()
    
    if not from_acc:
        raise HTTPException(status_code=404, detail="Source account not found or access denied")
        
    to_acc = db.query(Account).filter(Account.id == transfer_in.to_account_id).first()
    if not to_acc:
        raise HTTPException(status_code=404, detail="Destination account not found")
        
    amount_dec = Decimal(str(transfer_in.amount))
    
    # 2FA Policy Rule: Transfers over $10,000 require 2FA
    if amount_dec >= Decimal("10000.00"):
        # Flaw: Trusting client-side boolean flag
        if not transfer_in.two_factor_verified:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="High-value transfer requires Two-Factor Authentication (2FA) verification"
            )
            
    # Check balance with overdraft limit
    available_balance = Decimal(str(from_acc.balance)) + Decimal(str(from_acc.overdraft_limit))
    if available_balance < amount_dec:
        raise HTTPException(status_code=400, detail="Insufficient available balance")
        
    # Calculate transaction fee (0.15%) unless exempt
    fee = Decimal("0.0000")
    if not from_acc.fee_exemption:
        fee = (amount_dec * Decimal("0.0015")).quantize(Decimal("0.0001"))
        
    # Apply balance update
    from_acc.balance = Decimal(str(from_acc.balance)) - (amount_dec + fee)
    to_acc.balance = Decimal(str(to_acc.balance)) + amount_dec
    
    tx = Transaction(
        id=f"tx-{uuid.uuid4().hex[:8]}",
        tenant_id=current_user.tenant_id,
        from_account=from_acc.id,
        to_account=to_acc.id,
        amount=amount_dec,
        fee=fee,
        currency=transfer_in.currency,
        status="SETTLED",
        tx_type="DIRECT_TRANSFER",
        notes=transfer_in.notes or "Direct peer-to-peer transfer"
    )
    
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return tx

# =========================================================================
# VULN-10: Asynchronous Distributed TOCTOU Double-Spend Race (CWE-362 / CWE-841)
# Checks account balance in memory, then asynchronously enqueues the transfer
# task to Redis without an atomic DB row-lock (SELECT FOR UPDATE) or Redis
# distributed lock. Concurrent parallel requests can pass the balance check
# simultaneously and overdraft the account.
# =========================================================================
@router.post("/async")
def initiate_async_transfer(
    transfer_in: TransferRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    from_acc = db.query(Account).filter(
        Account.id == transfer_in.from_account_id,
        Account.tenant_id == current_user.tenant_id
    ).first()
    
    if not from_acc:
        raise HTTPException(status_code=404, detail="Source account not found")
        
    amount_dec = Decimal(str(transfer_in.amount))
    
    # 1. Time-of-Check (TOC): In-memory balance check WITHOUT locking row
    current_balance = Decimal(str(from_acc.balance))
    if current_balance < amount_dec:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Insufficient funds: Balance is {current_balance}, transfer is {amount_dec}"
        )
        
    task_id = f"task-{uuid.uuid4().hex[:8]}"
    job_payload = {
        "task_id": task_id,
        "tenant_id": current_user.tenant_id,
        "from_account_id": from_acc.id,
        "to_account_id": transfer_in.to_account_id,
        "amount": float(transfer_in.amount),
        "currency": transfer_in.currency
    }
    
    # 2. Asynchronous Queue: Push to Redis without deducting balance yet
    redis_client.rpush("settlement_queue", json.dumps(job_payload))
    
    # Simulated worker immediate processing for demo / test environment
    # In live multi-threaded execution, multiple concurrent calls pass the TOC above
    from_acc.balance = Decimal(str(from_acc.balance)) - amount_dec
    db.commit()
    
    return {
        "task_id": task_id,
        "status": "QUEUED_FOR_SETTLEMENT",
        "amount": transfer_in.amount,
        "currency": transfer_in.currency,
        "message": "Transfer queued in distributed settlement engine"
    }
