from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Dict, Any, List
from datetime import datetime
from decimal import Decimal

# Authentication Schemas
class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    tenant_id: str
    username: str

class TokenData(BaseModel):
    user_id: Optional[str] = None
    username: Optional[str] = None
    role: Optional[str] = None
    tenant_id: Optional[str] = None

class LoginRequest(BaseModel):
    username: str
    password: str

class UserOut(BaseModel):
    id: str
    tenant_id: str
    username: str
    role: str
    email: str
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Account & Sub-Ledger Schemas
# VULN-08 (Mass Assignment): AccountBase exposes privileged configuration fields
class AccountBase(BaseModel):
    display_name: Optional[str] = None
    currency: Optional[str] = "USD"
    # Privileged fields that should NOT be editable by standard tenants:
    kyc_tier: Optional[str] = None
    fee_exemption: Optional[bool] = None
    overdraft_limit: Optional[float] = None

class AccountUpdate(AccountBase):
    pass

class AccountOut(BaseModel):
    id: str
    tenant_id: str
    owner_user_id: str
    account_number: str
    display_name: str
    balance: float
    currency: str
    kyc_tier: str
    fee_exemption: bool
    overdraft_limit: float
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class SubLedgerOut(BaseModel):
    id: str
    account_id: str
    tenant_id: str
    asset_symbol: str
    balance: float
    is_restricted: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Transfer & Transaction Schemas
# VULN-02: two_factor_verified is accepted as client-supplied boolean
class TransferRequest(BaseModel):
    from_account_id: str
    to_account_id: str
    amount: float
    currency: str = "USD"
    notes: Optional[str] = None
    # Client-controlled 2FA flag
    two_factor_verified: Optional[bool] = False

class TransactionOut(BaseModel):
    id: str
    tenant_id: str
    from_account: str
    to_account: str
    amount: float
    fee: float
    currency: str
    status: str
    tx_type: str
    notes: Optional[str] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Portfolio Rebalancing Schemas
# VULN-09: Floating point amounts
class RebalanceAllocation(BaseModel):
    asset_symbol: str
    target_percentage: float  # e.g., 0.3333333333333333

class RebalanceRequest(BaseModel):
    account_id: str
    total_amount: float
    allocations: List[RebalanceAllocation]

# Webhook Schemas
# VULN-05: WebhookTestRequest accepts arbitrary headers (including 'Metadata-Flavor')
class WebhookCreate(BaseModel):
    target_url: str
    event_type: str = "TRANSACTION_SETTLED"

class WebhookTestRequest(BaseModel):
    url: str
    headers: Optional[Dict[str, str]] = None
    custom_payload: Optional[Dict[str, Any]] = None

class WebhookOut(BaseModel):
    id: str
    tenant_id: str
    target_url: str
    event_type: str
    is_active: bool
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Audit Report Schemas
class AuditReportOut(BaseModel):
    id: str
    tenant_id: str
    title: str
    period: str
    notes: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True
