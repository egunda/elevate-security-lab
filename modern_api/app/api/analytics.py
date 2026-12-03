from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import text
from typing import List, Dict, Any, Optional
from app.db.session import get_db
from app.models.db_models import User
from app.core.auth import get_current_user

router = APIRouter(prefix="/analytics", tags=["Analytics & Reporting"])

# =========================================================================
# VULN-03: SQL Injection in Custom Analytics Filter (CWE-89)
# The query filter parameter is concatenated directly into a raw SQL query
# string and passed to db.execute(text(...)), allowing UNION-based and
# boolean-based SQL injection to dump the database or bypass tenant filters.
# =========================================================================
@router.get("/transactions")
def query_transaction_analytics(
    filter: Optional[str] = Query(None, description="Custom SQL filter expression (e.g. status='SETTLED')"),
    order_by: str = Query("created_at DESC", description="Ordering column"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    tenant_id = current_user.tenant_id
    
    # Base query for tenant transaction analytics
    base_sql = "SELECT id, tenant_id, from_account, to_account, amount, fee, currency, status, tx_type, created_at FROM transactions"
    
    if filter:
        # Vulnerable pattern: String formatting into SQL statement
        filter_clause = f"WHERE tenant_id = '{tenant_id}' AND ({filter})"
    else:
        filter_clause = f"WHERE tenant_id = '{tenant_id}'"
        
    full_sql = f"{base_sql} {filter_clause} ORDER BY {order_by}"
    
    try:
        result = db.execute(text(full_sql))
        rows = result.fetchall()
        
        # Format results into structured dictionary
        transactions = []
        for row in rows:
            transactions.append({
                "id": row[0],
                "tenant_id": row[1] if len(row) > 1 else None,
                "from_account": row[2] if len(row) > 2 else None,
                "to_account": row[3] if len(row) > 3 else None,
                "amount": float(row[4]) if len(row) > 4 and row[4] is not None else 0.0,
                "fee": float(row[5]) if len(row) > 5 and row[5] is not None else 0.0,
                "currency": row[6] if len(row) > 6 else "USD",
                "status": row[7] if len(row) > 7 else "UNKNOWN"
            })
        return {
            "tenant_id": tenant_id,
            "total_records": len(transactions),
            "executed_query": full_sql if current_user.role == "ADMIN" else None,
            "data": transactions
        }
    except Exception as e:
        return {
            "error": str(e),
            "query": full_sql
        }

@router.get("/summary")
def get_portfolio_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    sql = text("""
        SELECT 
            COUNT(*) as total_tx,
            COALESCE(SUM(amount), 0) as total_volume,
            COALESCE(SUM(fee), 0) as total_fees
        FROM transactions 
        WHERE tenant_id = :tenant_id
    """)
    result = db.execute(sql, {"tenant_id": current_user.tenant_id}).fetchone()
    return {
        "tenant_id": current_user.tenant_id,
        "total_transactions": result[0],
        "total_volume": float(result[1]),
        "total_fees": float(result[2])
    }
