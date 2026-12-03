package com.fintech.ledger.model;

import java.math.BigDecimal;
import java.sql.Timestamp;

public class Transaction {
    private String id;
    private String tenantId;
    private String fromAccount;
    private String toAccount;
    private BigDecimal amount;
    private BigDecimal fee;
    private String currency;
    private String status;
    private String txType;
    private String notes;
    private Timestamp createdAt;

    public Transaction() {}

    public Transaction(String id, String tenantId, String fromAccount, String toAccount, BigDecimal amount, String status) {
        this.id = id;
        this.tenantId = tenantId;
        this.fromAccount = fromAccount;
        this.toAccount = toAccount;
        this.amount = amount;
        this.status = status;
        this.fee = BigDecimal.ZERO;
        this.currency = "USD";
        this.txType = "SETTLEMENT";
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getFromAccount() { return fromAccount; }
    public void setFromAccount(String fromAccount) { this.fromAccount = fromAccount; }

    public String getToAccount() { return toAccount; }
    public void setToAccount(String toAccount) { this.toAccount = toAccount; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public BigDecimal getFee() { return fee; }
    public void setFee(BigDecimal fee) { this.fee = fee; }

    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getTxType() { return txType; }
    public void setTxType(String txType) { this.txType = txType; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public Timestamp getCreatedAt() { return createdAt; }
    public void setCreatedAt(Timestamp createdAt) { this.createdAt = createdAt; }
}
