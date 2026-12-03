package com.fintech.ledger.controller;

import com.fintech.ledger.repository.JdbcLedgerRepository;
import com.fintech.ledger.service.SettlementService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/ledger/settle")
public class SettlementController {

    @Autowired
    private SettlementService settlementService;

    @Autowired
    private JdbcLedgerRepository repository;

    /**
     * VULN-15: State Machine Reconciliation Bypass
     */
    @PostMapping("/reconcile")
    public ResponseEntity<?> reconcileTransactions(@RequestBody Map<String, Object> payload) {
        @SuppressWarnings("unchecked")
        List<String> txIds = (List<String>) payload.get("transaction_ids");
        boolean forceReconcile = Boolean.TRUE.equals(payload.get("force_reconcile"));

        if (txIds == null || txIds.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "transaction_ids list is required"));
        }

        Map<String, Object> result = settlementService.reconcileBatch(txIds, forceReconcile);
        return ResponseEntity.ok(result);
    }

    /**
     * VULN-16: Arithmetic Underflow & Negative Transfer Flaw
     */
    @PostMapping("/direct-adjust")
    public ResponseEntity<?> directBalanceAdjustment(@RequestBody Map<String, Object> payload) {
        String fromAccount = (String) payload.get("from_account");
        String toAccount = (String) payload.get("to_account");
        Object amountObj = payload.get("amount");

        if (fromAccount == null || toAccount == null || amountObj == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing required adjustment parameters"));
        }

        BigDecimal amount = new BigDecimal(amountObj.toString());
        Map<String, Object> result = settlementService.adjustAccountDirectly(fromAccount, toAccount, amount);
        return ResponseEntity.ok(result);
    }

    /**
     * VULN-09 Counterpart: BigDecimal Calculation
     */
    @PostMapping("/calculate-bigdecimal")
    public ResponseEntity<?> calculateBigDecimal(@RequestBody Map<String, Object> payload) {
        Object amountObj = payload.get("total_amount");
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> allocations = (List<Map<String, Object>>) payload.get("allocations");

        BigDecimal totalAmount = new BigDecimal(amountObj != null ? amountObj.toString() : "0.00");
        Map<String, Object> result = settlementService.calculateBigDecimalSettlement(totalAmount, allocations);
        return ResponseEntity.ok(result);
    }

    @GetMapping("/balance/{accountId}")
    public ResponseEntity<?> getBalance(@PathVariable String accountId) {
        BigDecimal balance = repository.getAccountBalance(accountId);
        return ResponseEntity.ok(Map.of("accountId", accountId, "balance", balance));
    }
}
