from sqlalchemy import Column, String, Boolean, Numeric, DateTime, Text, Integer, ForeignKey
from sqlalchemy.sql import func
from app.db.session import Base

class Tenant(Base):
    __tablename__ = "tenants"

    id = Column(String(64), primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True, index=True)
    tenant_id = Column(String(64), ForeignKey("tenants.id"), nullable=False, index=True)
    username = Column(String(64), unique=True, nullable=False, index=True)
    password_hash = Column(String(256), nullable=False)
    role = Column(String(32), nullable=False, default="TRADER")  # TRADER, PARTNER, ADMIN
    email = Column(String(128), nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Account(Base):
    __tablename__ = "accounts"

    id = Column(String(64), primary_key=True, index=True)
    tenant_id = Column(String(64), ForeignKey("tenants.id"), nullable=False, index=True)
    owner_user_id = Column(String(64), ForeignKey("users.id"), nullable=False)
    account_number = Column(String(32), unique=True, nullable=False, index=True)
    display_name = Column(String(128), nullable=False)
    balance = Column(Numeric(18, 4), nullable=False, default=10000.0000)
    currency = Column(String(8), nullable=False, default="USD")
    kyc_tier = Column(String(32), nullable=False, default="TIER_1_BASIC")
    fee_exemption = Column(Boolean, nullable=False, default=False)
    overdraft_limit = Column(Numeric(18, 4), nullable=False, default=0.0000)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class SubLedger(Base):
    __tablename__ = "sub_ledgers"

    id = Column(String(64), primary_key=True, index=True)
    account_id = Column(String(64), ForeignKey("accounts.id"), nullable=False, index=True)
    tenant_id = Column(String(64), ForeignKey("tenants.id"), nullable=False, index=True)
    asset_symbol = Column(String(16), nullable=False, default="USD")
    balance = Column(Numeric(18, 4), nullable=False, default=5000.0000)
    is_restricted = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(String(64), primary_key=True, index=True)
    tenant_id = Column(String(64), ForeignKey("tenants.id"), nullable=False, index=True)
    from_account = Column(String(64), nullable=False, index=True)
    to_account = Column(String(64), nullable=False, index=True)
    amount = Column(Numeric(18, 4), nullable=False)
    fee = Column(Numeric(18, 4), nullable=False, default=0.0000)
    currency = Column(String(8), nullable=False, default="USD")
    status = Column(String(32), nullable=False, default="PENDING")  # PENDING, AUTHORIZED, SETTLED, CANCELLED
    tx_type = Column(String(32), nullable=False, default="TRANSFER")
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class SettlementBatch(Base):
    __tablename__ = "settlement_batches"

    batch_id = Column(String(64), primary_key=True, index=True)
    tenant_id = Column(String(64), ForeignKey("tenants.id"), nullable=False)
    total_records = Column(Integer, nullable=False, default=0)
    total_volume = Column(Numeric(18, 4), nullable=False, default=0.0000)
    status = Column(String(32), nullable=False, default="PROCESSING")
    target_storage_bucket = Column(String(128), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class AuditReport(Base):
    __tablename__ = "audit_reports"

    id = Column(String(64), primary_key=True, index=True)
    tenant_id = Column(String(64), ForeignKey("tenants.id"), nullable=False, index=True)
    title = Column(String(128), nullable=False)
    period = Column(String(32), nullable=False)
    notes = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Webhook(Base):
    __tablename__ = "webhooks"

    id = Column(String(64), primary_key=True, index=True)
    tenant_id = Column(String(64), ForeignKey("tenants.id"), nullable=False, index=True)
    target_url = Column(String(512), nullable=False)
    event_type = Column(String(64), nullable=False, default="TRANSACTION_SETTLED")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
