package com.fintech.ledger.model;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.List;

public class SettlementBatch {
    private String batchId;
    private String tenantId;
    private int totalRecords;
    private BigDecimal totalVolume;
    private String status;
    private String targetStorageBucket;
    private Timestamp createdAt;
    private List<Transaction> transactions = new ArrayList<>();

    public SettlementBatch() {}

    public String getBatchId() { return batchId; }
    public void setBatchId(String batchId) { this.batchId = batchId; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public int getTotalRecords() { return totalRecords; }
    public void setTotalRecords(int totalRecords) { this.totalRecords = totalRecords; }

    public BigDecimal getTotalVolume() { return totalVolume; }
    public void setTotalVolume(BigDecimal totalVolume) { this.totalVolume = totalVolume; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getTargetStorageBucket() { return targetStorageBucket; }
    public void setTargetStorageBucket(String targetStorageBucket) { this.targetStorageBucket = targetStorageBucket; }

    public Timestamp getCreatedAt() { return createdAt; }
    public void setCreatedAt(Timestamp createdAt) { this.createdAt = createdAt; }

    public List<Transaction> getTransactions() { return transactions; }
    public void setTransactions(List<Transaction> transactions) { this.transactions = transactions; }
}
