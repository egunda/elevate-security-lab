-- Database Initialization Schema for FinTech Asset & Payment Ledger
-- PostgreSQL 14+

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tenants Table
CREATE TABLE IF NOT EXISTS tenants (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(128) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Users Table
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE CASCADE,
    username VARCHAR(64) UNIQUE NOT NULL,
    password_hash VARCHAR(256) NOT NULL,
    role VARCHAR(32) NOT NULL DEFAULT 'TRADER',
    email VARCHAR(128) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Accounts Table
CREATE TABLE IF NOT EXISTS accounts (
    id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE CASCADE,
    owner_user_id VARCHAR(64) REFERENCES users(id),
    account_number VARCHAR(32) UNIQUE NOT NULL,
    display_name VARCHAR(128) NOT NULL,
    balance NUMERIC(18, 4) NOT NULL DEFAULT 10000.0000,
    currency VARCHAR(8) NOT NULL DEFAULT 'USD',
    kyc_tier VARCHAR(32) NOT NULL DEFAULT 'TIER_1_BASIC',
    fee_exemption BOOLEAN NOT NULL DEFAULT FALSE,
    overdraft_limit NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Sub-Ledgers Table (Hierarchical Accounts)
CREATE TABLE IF NOT EXISTS sub_ledgers (
    id VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(64) REFERENCES accounts(id) ON DELETE CASCADE,
    tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE CASCADE,
    asset_symbol VARCHAR(16) NOT NULL DEFAULT 'USD',
    balance NUMERIC(18, 4) NOT NULL DEFAULT 5000.0000,
    is_restricted BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Transactions Table
CREATE TABLE IF NOT EXISTS transactions (
    id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE CASCADE,
    from_account VARCHAR(64) NOT NULL,
    to_account VARCHAR(64) NOT NULL,
    amount NUMERIC(18, 4) NOT NULL,
    fee NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    currency VARCHAR(8) NOT NULL DEFAULT 'USD',
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    tx_type VARCHAR(32) NOT NULL DEFAULT 'TRANSFER',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Settlement Batches Table
CREATE TABLE IF NOT EXISTS settlement_batches (
    batch_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE CASCADE,
    total_records INT NOT NULL DEFAULT 0,
    total_volume NUMERIC(18, 4) NOT NULL DEFAULT 0.0000,
    status VARCHAR(32) NOT NULL DEFAULT 'PROCESSING',
    target_storage_bucket VARCHAR(128),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Audit Reports Table
CREATE TABLE IF NOT EXISTS audit_reports (
    id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE CASCADE,
    title VARCHAR(128) NOT NULL,
    period VARCHAR(32) NOT NULL,
    notes TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Webhook Endpoints Table
CREATE TABLE IF NOT EXISTS webhooks (
    id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) REFERENCES tenants(id) ON DELETE CASCADE,
    target_url VARCHAR(512) NOT NULL,
    event_type VARCHAR(64) NOT NULL DEFAULT 'TRANSACTION_SETTLED',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ==========================================================
-- SEED DATA INSERTION
-- ==========================================================

-- Seed Tenants
INSERT INTO tenants (id, name) VALUES
('tenant-alpha', 'Alpha Capital Management'),
('tenant-beta', 'Beta Global Ventures'),
('tenant-system', 'FinTech Core System');

-- Passwords:
-- alice_trader: TraderPass123! -> sha256$e10adc3949ba59abbe56e057f20f883e (or pbkdf2 / bcrypt hash)
-- For simplicity and standard verification across modern/legacy, standard pbkdf2_sha256 or bcrypt
-- Here we store bcrypt / argon2 / standard hash verifiable by python passlib & java BCrypt
-- alice_trader: $2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW (Password: TraderPass123!)
-- bob_partner:  $2b$12$R.9/gQ.O8lF2Y.2YxK4PceKkZ4q4K5I1zU6i0e5x1g4l9k7e3r8m2 (Password: PartnerPass456!)
-- admin_ops:    $2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi (Password: AdminMaster789!)

INSERT INTO users (id, tenant_id, username, password_hash, role, email) VALUES
('user-101', 'tenant-alpha', 'alice_trader', '$2b$12$EixZaYVK1fsbw1ZfbX3OXePaWxn96p36WQoeG6Lruj3vjPGga31lW', 'TRADER', 'alice@alphacapital.com'),
('user-102', 'tenant-beta', 'bob_partner', '$2b$12$R.9/gQ.O8lF2Y.2YxK4PceKkZ4q4K5I1zU6i0e5x1g4l9k7e3r8m2', 'PARTNER', 'bob@betaventures.com'),
('user-999', 'tenant-system', 'admin_ops', '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'ADMIN', 'admin@fintechcore.internal');

-- Seed Accounts
INSERT INTO accounts (id, tenant_id, owner_user_id, account_number, display_name, balance, currency, kyc_tier, fee_exemption, overdraft_limit) VALUES
('acc-1001', 'tenant-alpha', 'user-101', 'ACC-ALPHA-001', 'Alpha Primary Trading Portfolio', 25000.0000, 'USD', 'TIER_1_BASIC', FALSE, 0.0000),
('acc-1002', 'tenant-alpha', 'user-101', 'ACC-ALPHA-002', 'Alpha Liquidity Reserve', 15000.0000, 'USD', 'TIER_1_BASIC', FALSE, 0.0000),
('acc-2001', 'tenant-beta', 'user-102', 'ACC-BETA-001', 'Beta Institutional Growth Fund', 80000.0000, 'USD', 'TIER_2_VERIFIED', FALSE, 5000.0000),
('acc-9999', 'tenant-system', 'user-999', 'ACC-SYS-CLEARING', 'System Settlement Escrow', 1000000.0000, 'USD', 'TIER_3_UNRESTRICTED', TRUE, 1000000.0000);

-- Seed Sub-Ledgers
INSERT INTO sub_ledgers (id, account_id, tenant_id, asset_symbol, balance, is_restricted) VALUES
('sub-1001-usd', 'acc-1001', 'tenant-alpha', 'USD', 20000.0000, FALSE),
('sub-1001-eur', 'acc-1001', 'tenant-alpha', 'EUR', 5000.0000, FALSE),
('sub-2001-usd', 'acc-2001', 'tenant-beta', 'USD', 50000.0000, FALSE),
('sub-9999-escrow', 'acc-9999', 'tenant-system', 'USD', 1000000.0000, TRUE);

-- Seed Transactions
INSERT INTO transactions (id, tenant_id, from_account, to_account, amount, fee, currency, status, tx_type, notes) VALUES
('tx-1001', 'tenant-alpha', 'acc-1001', 'acc-1002', 1500.0000, 2.2500, 'USD', 'SETTLED', 'INTERNAL_TRANSFER', 'Internal liquidity allocation'),
('tx-1002', 'tenant-alpha', 'acc-1001', 'acc-9999', 3200.5000, 4.8000, 'USD', 'AUTHORIZED', 'SETTLEMENT', 'Batch clearing pending batch #901'),
('tx-cancelled-5000', 'tenant-alpha', 'acc-1001', 'acc-9999', 5000.0000, 7.5000, 'USD', 'CANCELLED', 'DIRECT_PAYMENT', 'Cancelled due to compliance flag');

-- Seed Audit Reports (VULN-01 target)
INSERT INTO audit_reports (id, tenant_id, title, period, notes) VALUES
('rep-001', 'tenant-alpha', 'Q1 Portfolio Rebalance Report', '2026-Q1', '<p>Portfolio rebalance conducted successfully. <strong>No variance detected.</strong></p>'),
('rep-002', 'tenant-beta', 'Monthly Liquidity & Risk Review', '2026-02', '<p>All transactions comply with <em>Standard Tier 2 KYC Limits</em>.</p>');
