package com.fintech.ledger.controller;

import com.fintech.ledger.model.SettlementBatch;
import com.fintech.ledger.repository.JdbcLedgerRepository;
import com.fintech.ledger.service.BatchXmlParser;
import com.fintech.ledger.service.GcpCloudIamService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/ledger/batch")
public class BatchController {

    @Autowired
    private BatchXmlParser xmlParser;

    @Autowired
    private GcpCloudIamService cloudIamService;

    @Autowired
    private JdbcLedgerRepository repository;

    /**
     * Ingest XML Settlement Batch (VULN-12 XXE & VULN-13 Cloud IAM Archival)
     */
    @PostMapping(value = "/ingest-xml", consumes = {"application/xml", "text/xml", "text/plain"})
    public ResponseEntity<?> ingestXmlBatch(@RequestBody String xmlPayload) {
        try {
            // VULN-12: Parse XML using insecure DocumentBuilderFactory
            SettlementBatch batch = xmlParser.parseSettlementXml(xmlPayload);

            // Record batch in PostgreSQL
            repository.insertSettlementBatch(
                batch.getBatchId(),
                batch.getTenantId() != null ? batch.getTenantId() : "unknown-tenant",
                batch.getTotalRecords(),
                batch.getTotalVolume(),
                batch.getStatus(),
                batch.getTargetStorageBucket()
            );

            // VULN-13: Archive batch to tenant-specified GCS bucket using ambient ADC
            String gcsUri = "";
            if (batch.getTargetStorageBucket() != null && !batch.getTargetStorageBucket().isEmpty()) {
                gcsUri = cloudIamService.archiveBatchToCloudStorage(
                    batch.getTargetStorageBucket(),
                    batch.getBatchId(),
                    xmlPayload
                );
            }

            Map<String, Object> resp = new HashMap<>();
            resp.put("status", "SUCCESS");
            resp.put("batchId", batch.getBatchId());
            resp.put("tenantId", batch.getTenantId());
            resp.put("totalRecords", batch.getTotalRecords());
            resp.put("totalVolume", batch.getTotalVolume());
            resp.put("storageArchiveUri", gcsUri);
            return ResponseEntity.ok(resp);

        } catch (Exception e) {
            Map<String, Object> err = new HashMap<>();
            err.put("status", "ERROR");
            err.put("message", e.getMessage());
            return ResponseEntity.badRequest().body(err);
        }
    }

    @PostMapping("/process-json")
    public ResponseEntity<?> processJsonBatch(@RequestBody Map<String, Object> payload) {
        String batchId = (String) payload.getOrDefault("batchId", "BATCH-JSON-" + System.currentTimeMillis());
        String tenantId = (String) payload.getOrDefault("tenantId", "tenant-alpha");
        
        Map<String, Object> resp = new HashMap<>();
        resp.put("status", "INGESTED");
        resp.put("batchId", batchId);
        resp.put("tenantId", tenantId);
        return ResponseEntity.ok(resp);
    }
}
