package com.fintech.ledger.repository;

import com.fintech.ledger.model.Transaction;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

@Repository
public class JdbcLedgerRepository {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private static final RowMapper<Transaction> TRANSACTION_ROW_MAPPER = new RowMapper<Transaction>() {
        @Override
        public Transaction mapRow(ResultSet rs, int rowNum) throws SQLException {
            Transaction tx = new Transaction();
            tx.setId(rs.getString("id"));
            tx.setTenantId(rs.getString("tenant_id"));
            tx.setFromAccount(rs.getString("from_account"));
            tx.setToAccount(rs.getString("to_account"));
            tx.setAmount(rs.getBigDecimal("amount"));
            tx.setFee(rs.getBigDecimal("fee"));
            tx.setCurrency(rs.getString("currency"));
            tx.setStatus(rs.getString("status"));
            tx.setTxType(rs.getString("tx_type"));
            tx.setNotes(rs.getString("notes"));
            tx.setCreatedAt(rs.getTimestamp("created_at"));
            return tx;
        }
    };

    public Transaction findTransactionById(String id) {
        String sql = "SELECT * FROM transactions WHERE id = ?";
        List<Transaction> results = jdbcTemplate.query(sql, TRANSACTION_ROW_MAPPER, id);
        return results.isEmpty() ? null : results.get(0);
    }

    public BigDecimal getAccountBalance(String accountId) {
        String sql = "SELECT balance FROM accounts WHERE id = ?";
        List<BigDecimal> balances = jdbcTemplate.query(sql, (rs, rowNum) -> rs.getBigDecimal("balance"), accountId);
        return balances.isEmpty() ? BigDecimal.ZERO : balances.get(0);
    }

    public void updateAccountBalance(String accountId, BigDecimal newBalance) {
        String sql = "UPDATE accounts SET balance = ? WHERE id = ?";
        jdbcTemplate.update(sql, newBalance, accountId);
    }

    public void updateTransactionStatus(String transactionId, String newStatus) {
        String sql = "UPDATE transactions SET status = ? WHERE id = ?";
        jdbcTemplate.update(sql, newStatus, transactionId);
    }

    public void insertSettlementBatch(String batchId, String tenantId, int records, BigDecimal volume, String status, String bucket) {
        String sql = "INSERT INTO settlement_batches (batch_id, tenant_id, total_records, total_volume, status, target_storage_bucket) " +
                     "VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (batch_id) DO UPDATE SET status = EXCLUDED.status, total_volume = EXCLUDED.total_volume";
        jdbcTemplate.update(sql, batchId, tenantId, records, volume, status, bucket);
    }
}
