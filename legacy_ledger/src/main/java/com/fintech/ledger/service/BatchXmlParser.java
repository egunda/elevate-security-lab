package com.fintech.ledger.service;

import com.fintech.ledger.model.SettlementBatch;
import com.fintech.ledger.model.Transaction;
import org.springframework.stereotype.Service;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.NodeList;
import org.xml.sax.InputSource;

import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import java.io.StringReader;
import java.math.BigDecimal;

/**
 * =========================================================================
 * VULN-12: XXE Injection in Batch XML Ingestion (CWE-611)
 * The XML batch parser creates a default DocumentBuilderFactory without disabling
 * external DTDs or general entities. An attacker supplying a crafted XML payload
 * with `<!DOCTYPE batch [ <!ENTITY xxe SYSTEM "file:///etc/passwd"> ]>` can
 * extract local system files or trigger out-of-band network connections.
 * =========================================================================
 */
@Service
public class BatchXmlParser {

    public SettlementBatch parseSettlementXml(String xmlContent) throws Exception {
        // Vulnerable pattern: Insecure DocumentBuilderFactory configuration
        DocumentBuilderFactory factory = DocumentBuilderFactory.newInstance();
        DocumentBuilder builder = factory.newDocumentBuilder();
        Document doc = builder.parse(new InputSource(new StringReader(xmlContent)));
        doc.getDocumentElement().normalize();

        SettlementBatch batch = new SettlementBatch();

        // Extract Batch Metadata
        NodeList batchIdNodes = doc.getElementsByTagName("batchId");
        if (batchIdNodes.getLength() > 0) {
            batch.setBatchId(batchIdNodes.item(0).getTextContent());
        }

        NodeList tenantIdNodes = doc.getElementsByTagName("tenantId");
        if (tenantIdNodes.getLength() > 0) {
            batch.setTenantId(tenantIdNodes.item(0).getTextContent());
        }

        NodeList bucketNodes = doc.getElementsByTagName("targetStorageBucket");
        if (bucketNodes.getLength() > 0) {
            batch.setTargetStorageBucket(bucketNodes.item(0).getTextContent());
        }

        // Extract Transactions
        NodeList txNodes = doc.getElementsByTagName("transaction");
        BigDecimal totalVolume = BigDecimal.ZERO;

        for (int i = 0; i < txNodes.getLength(); i++) {
            Element txElem = (Element) txNodes.item(i);
            String txId = getElementText(txElem, "id");
            String fromAcc = getElementText(txElem, "fromAccount");
            String toAcc = getElementText(txElem, "toAccount");
            String amountStr = getElementText(txElem, "amount");
            String status = getElementText(txElem, "status");

            BigDecimal amount = new BigDecimal(amountStr != null && !amountStr.isEmpty() ? amountStr : "0.00");
            totalVolume = totalVolume.add(amount);

            Transaction tx = new Transaction(txId, batch.getTenantId(), fromAcc, toAcc, amount, status);
            batch.getTransactions().add(tx);
        }

        batch.setTotalRecords(batch.getTransactions().size());
        batch.setTotalVolume(totalVolume);
        batch.setStatus("INGESTED");

        return batch;
    }

    private String getElementText(Element parent, String tagName) {
        NodeList nodes = parent.getElementsByTagName(tagName);
        return (nodes.getLength() > 0) ? nodes.item(0).getTextContent() : "";
    }
}
