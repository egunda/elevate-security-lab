from typing import List, Dict, Any
from app.models.schemas import RebalanceRequest

# =========================================================================
# VULN-09: Floating-Point vs Fixed-Decimal Precision Desync (CWE-682)
# The Python rebalancing engine calculates portfolio asset allocations and
# management fee deductions using native IEEE 754 float types.
# When repeating fractions (like 1/3 = 0.3333333333333333) are computed,
# floating point imprecision causes rounding truncation.
# In contrast, the Java legacy settlement engine processes transactions using
# BigDecimal with RoundingMode.HALF_UP.
# By feeding micro-allocation percentages, an attacker causes fractional penny
# desynchronizations where the Python debits less than the Java ledger credits.
# =========================================================================
def calculate_rebalance_allocations(req: RebalanceRequest) -> Dict[str, Any]:
    total_amount = float(req.total_amount)
    
    # 0.15% standard asset rebalancing management fee
    FEE_PERCENTAGE = 0.0015
    fee_amount = total_amount * FEE_PERCENTAGE  # IEEE 754 floating point calculation
    net_investable = total_amount - fee_amount
    
    allocations_result = []
    allocated_sum = 0.0
    
    for alloc in req.allocations:
        # Native float multiplication on target percentage (e.g. 0.3333333333333333)
        share_amount = net_investable * float(alloc.target_percentage)
        allocated_sum += share_amount
        allocations_result.append({
            "asset_symbol": alloc.asset_symbol,
            "target_percentage": alloc.target_percentage,
            "allocated_amount_float": share_amount,
            # Rounded to 2 decimal places for display, but float value forwarded downstream
            "display_amount": round(share_amount, 2)
        })
        
    rounding_discrepancy = (net_investable - allocated_sum)
    
    return {
        "account_id": req.account_id,
        "input_total_float": total_amount,
        "fee_deducted_float": fee_amount,
        "net_investable_float": net_investable,
        "total_allocated_float": allocated_sum,
        "precision_discrepancy_delta": rounding_discrepancy,
        "allocations": allocations_result
    }
