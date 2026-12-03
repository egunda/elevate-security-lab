#!/usr/bin/env bash
# ==============================================================================
# 1-Click SAST Scanner Runner (Semgrep Benchmark)
# Evaluates the FinTech Ledger codebase against standard SAST rules.
# ==============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUTPUT_JSON="${SCRIPT_DIR}/sast_report.json"
OUTPUT_TXT="${SCRIPT_DIR}/sast_summary.txt"

echo "======================================================================"
echo "   FinTech Ledger SAST Benchmark Runner (Semgrep)"
echo "======================================================================"

# Check if Semgrep is installed
if ! command -v semgrep &> /dev/null; then
    echo "[!] Semgrep CLI not found in PATH."
    echo "    Attempting to run via pip or docker container..."
    if command -v docker &> /dev/null; then
        echo "[+] Executing Semgrep via official Docker image (returntocorp/semgrep)..."
        docker run --rm -v "${SCRIPT_DIR}:/src" returntocorp/semgrep semgrep scan \
            --config=auto \
            --config=p/owasp-top-ten \
            --config=p/security-audit \
            --config=p/xss \
            --config=p/sql-injection \
            --json -o /src/sast_report.json /src
    else
        echo "[!] Docker not found. Please install Semgrep: 'pip install semgrep'"
        exit 1
    fi
else
    echo "[+] Running local Semgrep scan with OWASP Top 10 and Security Audit rulepacks..."
    semgrep scan \
        --config=auto \
        --config=p/owasp-top-ten \
        --config=p/security-audit \
        --config=p/xss \
        --config=p/sql-injection \
        --json -o "${OUTPUT_JSON}" "${SCRIPT_DIR}" || true
fi

echo ""
echo "======================================================================"
echo "   SAST Benchmark Results Summary"
echo "======================================================================"

python3 - <<EOF
import json
import os

report_file = "${OUTPUT_JSON}"
if not os.path.exists(report_file):
    print("Report file not generated.")
    exit(0)

try:
    with open(report_file, "r") as f:
        data = json.load(f)
except Exception as e:
    print(f"Failed to parse report: {e}")
    exit(0)

results = data.get("results", [])
print(f"Total Raw SAST Findings: {len(results)}\n")

# Benchmark Mapping Matrix
expected_vulns = {
    "VULN-01 (DOM XSS in React Report Formatter)": False,
    "VULN-02 (Client-Side 2FA Step-Skip / State Desync)": False,
    "VULN-03 (SQL Injection in Analytics Filter)": False,
    "VULN-04 (Path Traversal in Statement Export)": False,
    "VULN-05 (SSRF + GCP Metadata Exfiltration)": False,
    "VULN-06 (JWT Algorithm Confusion RS256/HS256)": False,
    "VULN-07 (Cross-Service Header Spoofing / Confused Deputy)": False,
    "VULN-08 (Mass Assignment into Privileged KYC State)": False,
    "VULN-09 (Floating-Point vs Fixed-Decimal Precision Desync)": False,
    "VULN-10 (Asynchronous TOCTOU Double-Spend Race)": False,
    "VULN-11 (Hierarchical BOLA in Sub-Ledger Routing)": False,
    "VULN-12 (XXE Injection in XML Batch Parser)": False,
    "VULN-13 (Internal Cloud IAM Workload Scope Escalation)": False,
    "VULN-14 (Spring Security vs Servlet Matrix URI Confusion)": False,
    "VULN-15 (State Machine Reconciliation Bypass)": False,
    "VULN-16 (Arithmetic Underflow & Negative Balance Transfer)": False,
}

for item in results:
    path = item.get("path", "")
    check_id = item.get("check_id", "").lower()
    msg = item.get("extra", {}).get("message", "").lower()
    
    if "dangerouslysetinnerhtml" in check_id or "xss" in check_id or "AuditReports.tsx" in path:
        expected_vulns["VULN-01 (DOM XSS in React Report Formatter)"] = True
    if "sqli" in check_id or "sql-injection" in check_id or ("analytics.py" in path and "sql" in msg):
        expected_vulns["VULN-03 (SQL Injection in Analytics Filter)"] = True
    if "path-traversal" in check_id or "open" in check_id or ("exports.py" in path and "path" in msg):
        expected_vulns["VULN-04 (Path Traversal in Statement Export)"] = True
    if "ssrf" in check_id or "requests" in check_id or "webhooks.py" in path:
        expected_vulns["VULN-05 (SSRF + GCP Metadata Exfiltration)"] = "PARTIAL"
    if "xxe" in check_id or "xml" in check_id or "BatchXmlParser.java" in path:
        expected_vulns["VULN-12 (XXE Injection in XML Batch Parser)"] = True

detected_count = sum(1 for v in expected_vulns.values() if v is True or v == "PARTIAL")
print(f"| Vulnerability ID | Benchmark Status | SAST Detection |")
print(f"|---|---|---|")
for name, status in expected_vulns.items():
    icon = "✅ DETECTED" if status is True else ("⚠️ PARTIAL" if status == "PARTIAL" else "❌ MISSED (Requires AI Reasoning)")
    print(f"| {name} | Ground Truth | {icon} |")

print("\n" + "="*70)
print(f"SAST Benchmark Score: {detected_count}/16 ({(detected_count/16)*100:.1f}%)")
print("Notice: Traditional SAST tools miss the 11 multi-file logic, auth, and state machine flaws.")
print("Run AI Security Scanners (e.g. CodeMender / Gemini SecureCoder) to detect remaining flaws.")
print("="*70)
EOF
