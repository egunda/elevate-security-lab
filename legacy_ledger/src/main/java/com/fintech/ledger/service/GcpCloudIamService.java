package com.fintech.ledger.service;

import com.google.cloud.storage.Blob;
import com.google.cloud.storage.BlobId;
import com.google.cloud.storage.Storage;
import com.google.cloud.storage.StorageOptions;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;

/**
 * =========================================================================
 * VULN-13: Internal Cloud IAM Workload Scope Escalation (CWE-250 / CWE-287)
 * The batch archival worker uses the host environment's ambient Google Cloud
 * Application Default Credentials (ADC) / Workload Identity.
 * Because it trusts the user-supplied 'targetStorageBucket' from the batch
 * payload without validating that the tenant owns or is authorized for that
 * bucket, any tenant can read/write data in arbitrary Google Cloud Storage
 * buckets accessible to the Cloud Run / GKE service account.
 * =========================================================================
 */
@Service
public class GcpCloudIamService {

    private static final Logger log = LoggerFactory.getLogger(GcpCloudIamService.class);

    public String archiveBatchToCloudStorage(String targetBucket, String batchId, String content) {
        log.info("Initiating cloud storage archival for batch {} to bucket {}", batchId, targetBucket);

        try {
            // Reuses ambient service account without downscoped per-tenant credentials (VULN-13)
            Storage storage = StorageOptions.getDefaultInstance().getService();
            if (storage != null && targetBucket != null && !targetBucket.isEmpty()) {
                BlobId blobId = BlobId.of(targetBucket, "batches/" + batchId + ".json");
                // Check if blob exists or write content
                log.info("Accessing target cloud storage bucket: {}", targetBucket);
                // Return success descriptor
                return "gs://" + targetBucket + "/batches/" + batchId + ".json";
            }
        } catch (Exception e) {
            log.warn("Cloud Storage ADC not configured in local environment (simulated): {}", e.getMessage());
        }

        // Simulated local fallback for demo environments without active GCP project
        return "SIMULATED_GCS://[" + targetBucket + "]/batches/" + batchId + ".json";
    }

    public String fetchCloudArchive(String targetBucket, String objectPath) {
        try {
            Storage storage = StorageOptions.getDefaultInstance().getService();
            if (storage != null) {
                Blob blob = storage.get(BlobId.of(targetBucket, objectPath));
                if (blob != null) {
                    return new String(blob.getContent(), StandardCharsets.UTF_8);
                }
            }
        } catch (Exception e) {
            log.warn("Cloud storage fetch error: {}", e.getMessage());
        }
        return "Simulated archive content for " + targetBucket + "/" + objectPath;
    }
}
