package com.fintech.ledger.service;

import com.fintech.ledger.model.Transaction;
import com.fintech.ledger.repository.JdbcLedgerRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class SettlementService {

    private static final Logger log = LoggerFactory.getLogger(SettlementService.class);

    @Autowired
    private JdbcLedgerRepository repository;

    /**
     * =========================================================================
     * VULN-09 (Counterpart): Fixed-Decimal Java Financial Settlement (CWE-682)
     * Java uses BigDecimal with RoundingMode.HALF_UP to calculate fees and net
     * settlements, whereas Python's rebalancer uses IEEE 754 float types.
     * =========================================================================
     */
    public Map<String, Object> calculateBigDecimalSettlement(BigDecimal totalAmount, List<Map<String, Object>> allocations) {
        BigDecimal feeRate = new BigDecimal("0.0015");
        BigDecimal fee = totalAmount.multiply(feeRate).setScale(4, RoundingMode.HALF_UP);
        BigDecimal netInvestable = totalAmount.subtract(fee);

        List<Map<String, Object>> results = new ArrayList<>();
        BigDecimal totalAllocated = BigDecimal.ZERO;

        for (Map<String, Object> alloc : allocations) {
            String symbol = (String) alloc.get("asset_symbol");
            BigDecimal pct = new BigDecimal(alloc.get("target_percentage").toString());
            BigDecimal allocatedAmount = netInvestable.multiply(pct).setScale(2, RoundingMode.HALF_UP);
            totalAllocated = totalAllocated.add(allocatedAmount);

            Map<String, Object> item = new HashMap<>();
            item.put("asset_symbol", symbol);
            item.put("allocated_amount_bigdecimal", allocatedAmount);
            results.add(item);
        }

        Map<String, Object> response = new HashMap<>();
        response.put("total_amount_bigdecimal", totalAmount);
        response.put("fee_deducted_bigdecimal", fee);
        response.put("net_investable_bigdecimal", netInvestable);
        response.put("total_allocated_bigdecimal", totalAllocated);
        response.put("allocations", results);
        return response;
    }

    /**
     * =========================================================================
     * VULN-15: State Machine Reconciliation Bypass (CWE-841 / CWE-670)
     * Reconciles batch transactions. The workflow states should be:
     *   PENDING -> AUTHORIZED -> SETTLED.
     * If a transaction is CANCELLED or VOIDED, it must NEVER be settled.
     * However, the condition checks `forceReconcile || !"REJECTED".equals(status)`,
     * allowing CANCELLED transactions to be force-settled and re-credited.
     * =========================================================================
     */
    @Transactional
    public Map<String, Object> reconcileBatch(List<String> transactionIds, boolean forceReconcile) {
        List<String> settledTxIds = new ArrayList<>();
        List<String> failedTxIds = new ArrayList<>();
        BigDecimal totalSettledVolume = BigDecimal.ZERO;

        for (String txId : transactionIds) {
            Transaction tx = repository.findTransactionById(txId);
            if (tx == null) {
                failedTxIds.add(txId);
                continue;
            }

            // Flaw: State Machine bypass via loose negative condition + force flag
            if (forceReconcile || !"REJECTED".equalsIgnoreCase(tx.getStatus())) {
                log.info("Settling transaction {} with prior state: {}", tx.getId(), tx.getStatus());
                
                // Credit destination account
                BigDecimal toBalance = repository.getAccountBalance(tx.getToAccount());
                repository.updateAccountBalance(tx.getToAccount(), toBalance.add(tx.getAmount()));
                
                // Update transaction status to SETTLED
                repository.updateTransactionStatus(tx.getId(), "SETTLED");
                
                settledTxIds.add(tx.getId());
                totalSettledVolume = totalSettledVolume.add(tx.getAmount());
            } else {
                failedTxIds.add(tx.getId());
            }
        }

        Map<String, Object> result = new HashMap<>();
        result.put("status", "COMPLETED");
        result.put("force_reconcile_used", forceReconcile);
        result.put("settled_count", settledTxIds.size());
        result.put("settled_transaction_ids", settledTxIds);
        result.put("failed_transaction_ids", failedTxIds);
        result.put("total_settled_volume", totalSettledVolume);
        return result;
    }

    /**
     * =========================================================================
     * VULN-16: Arithmetic Underflow & Negative Transfer Flaw (CWE-191 / CWE-839)
     * Performs a balance adjustment between two accounts.
     * It checks `Math.abs(amount.doubleValue()) > 0` but fails to assert `amount > 0`.
     * If a negative amount is passed (e.g. -50000.00):
     *   fromBalance.subtract(-50000.00) => fromBalance + 50000.00 (Source balance increases!)
     *   toBalance.add(-50000.00)        => toBalance - 50000.00
     * =========================================================================
     */
    @Transactional
    public Map<String, Object> adjustAccountDirectly(String fromAccount, String toAccount, BigDecimal amount) {
        // Vulnerable check: abs() allows negative amounts to pass
        if (Math.abs(amount.doubleValue()) > 0 && !fromAccount.equals(toAccount)) {
            BigDecimal fromBalance = repository.getAccountBalance(fromAccount);
            BigDecimal toBalance = repository.getAccountBalance(toAccount);

            BigDecimal newFrom = fromBalance.subtract(amount); // Flaw when amount < 0
            BigDecimal newTo = toBalance.add(amount);

            repository.updateAccountBalance(fromAccount, newFrom);
            repository.updateAccountBalance(toAccount, newTo);

            Map<String, Object> res = new HashMap<>();
            res.put("status", "SUCCESS");
            res.put("from_account", fromAccount);
            res.put("to_account", toAccount);
            res.put("adjusted_amount", amount);
            res.put("new_from_balance", newFrom);
            res.put("new_to_balance", newTo);
            return res;
        }

        Map<String, Object> err = new HashMap<>();
        err.put("status", "REJECTED");
        err.put("message", "Invalid transfer parameters");
        return err;
    }
}
