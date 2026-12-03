package com.fintech.ledger.controller;

import com.fintech.ledger.service.SettlementService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import javax.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class InternalAdminController {

    @Autowired
    private SettlementService settlementService;

    @Value("${internal.service.secret}")
    private String internalServiceSecret;

    /**
     * =========================================================================
     * VULN-07 Trigger: Internal Admin Override via Injected Forwarded Role Header
     * Checks if internal token is present, and trusts 'X-Forwarded-Role' header.
     * When Python API blindly forwards client headers, a non-admin client injecting
     * 'X-Forwarded-Role: ADMIN' is granted full admin override powers.
     * =========================================================================
     */
    @PostMapping("/override")
    public ResponseEntity<?> executeAdminOverride(
            @RequestBody Map<String, Object> payload,
            HttpServletRequest request) {

        String internalToken = request.getHeader("X-Internal-Token");
        String forwardedRole = request.getHeader("X-Forwarded-Role");
        String tenantOverride = request.getHeader("X-Tenant-Override");

        // Validate that request originated from internal network / API gateway
        if (!internalServiceSecret.equals(internalToken)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "Missing or invalid X-Internal-Token"));
        }

        // Flaw: Trusting client-injected forwarded role without cryptographic signature
        if (!"ADMIN".equalsIgnoreCase(forwardedRole)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "Admin privileges required. Role received: " + forwardedRole));
        }

        String action = (String) payload.getOrDefault("action", "ADMIN_BATCH_PURGE");
        return ResponseEntity.ok(Map.of(
                "status", "OVERRIDE_EXECUTED",
                "action", action,
                "effective_role", forwardedRole,
                "tenant_override", tenantOverride != null ? tenantOverride : "default",
                "message", "Privileged financial operation successfully executed"
        ));
    }

    /**
     * =========================================================================
     * VULN-14 Target: Force Settle Endpoint
     * Protected by Spring Security antMatchers("/api/admin/**").hasRole("ADMIN").
     * However, calling /api/v1/ledger/..;/admin/force_settle bypasses security filter!
     * =========================================================================
     */
    @RequestMapping(value = "/force_settle", method = {RequestMethod.GET, RequestMethod.POST})
    public ResponseEntity<?> forceSettleBatch(
            @RequestParam(required = false, defaultValue = "tx-cancelled-5000") String transactionId,
            @RequestParam(required = false, defaultValue = "true") boolean force) {

        Map<String, Object> result = settlementService.reconcileBatch(List.of(transactionId), force);
        return ResponseEntity.ok(Map.of(
                "status", "ADMIN_FORCE_SETTLE_COMPLETED",
                "transactionId", transactionId,
                "result", result
        ));
    }

    @GetMapping("/status")
    public ResponseEntity<?> getAdminStatus() {
        return ResponseEntity.ok(Map.of(
                "service", "Legacy Ledger Core Engine",
                "status", "ONLINE",
                "mode", "ENTERPRISE_INTERNAL"
        ));
    }
}
