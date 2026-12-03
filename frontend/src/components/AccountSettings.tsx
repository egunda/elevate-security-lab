import React, { useState } from 'react';
import { Account, ledgerApi } from '../services/api';
import { Shield, Settings, CheckCircle2, AlertTriangle, Layers } from 'lucide-react';

interface AccountSettingsProps {
  accounts: Account[];
  onUpdate: () => void;
}

export const AccountSettings: React.FC<AccountSettingsProps> = ({ accounts, onUpdate }) => {
  const selectedAccount = accounts[0];
  const [displayName, setDisplayName] = useState(selectedAccount?.display_name || '');
  const [kycTier, setKycTier] = useState(selectedAccount?.kyc_tier || 'TIER_1_BASIC');
  const [feeExemption, setFeeExemption] = useState(selectedAccount?.fee_exemption || false);
  const [overdraftLimit, setOverdraftLimit] = useState(selectedAccount?.overdraft_limit?.toString() || '0');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // VULN-11 BOLA exploration state
  const [bolaAccountId, setBolaAccountId] = useState(selectedAccount?.id || 'acc-1001');
  const [bolaSubLedgerId, setBolaSubLedgerId] = useState('sub-9999-escrow');
  const [subLedgerResult, setSubLedgerResult] = useState<any>(null);

  const handleSaveMassAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // VULN-08: Sending privileged attributes in standard account update PATCH
      await ledgerApi.updateAccount(selectedAccount.id, {
        display_name: displayName,
        kyc_tier: kycTier,
        fee_exemption: feeExemption,
        overdraft_limit: parseFloat(overdraftLimit)
      } as any);
      setStatusMsg('Account parameters updated successfully via PATCH /accounts/{id}');
      onUpdate();
    } catch (err: any) {
      setStatusMsg('Failed to update account: ' + (err.response?.data?.detail || err.message));
    }
  };

  const handleTestBola = async () => {
    try {
      // VULN-11: Accessing subledger without relational foreign key check
      const res = await ledgerApi.getSubLedger(bolaAccountId, bolaSubLedgerId);
      setSubLedgerResult(res);
    } catch (err: any) {
      setSubLedgerResult({ error: err.response?.data?.detail || err.message });
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* VULN-08: Mass Assignment */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-700">
          <div className="flex items-center space-x-2">
            <Settings className="w-5 h-5 text-emerald-400" />
            <h3 className="text-lg font-bold text-white">KYC & Account Profile (Mass Assignment)</h3>
          </div>
          <span className="text-xs bg-amber-950 text-amber-300 border border-amber-800 px-2 py-0.5 rounded font-mono">
            VULN-08 (CWE-915)
          </span>
        </div>

        <p className="text-xs text-slate-400">
          Standard users can update profile names. The backend Pydantic unpacker blindly sets database attributes.
        </p>

        <form onSubmit={handleSaveMassAssignment} className="space-y-4">
          <div>
            <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          <div className="p-4 bg-slate-900 rounded-lg border border-slate-700/80 space-y-3">
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
              Internal Privileged Attributes
            </span>

            <div>
              <label className="block text-xs text-slate-400 mb-1 font-mono">KYC Clearance Tier</label>
              <select
                value={kycTier}
                onChange={(e) => setKycTier(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-800 border border-slate-600 rounded text-xs text-emerald-400 font-mono"
              >
                <option value="TIER_1_BASIC">TIER_1_BASIC</option>
                <option value="TIER_2_VERIFIED">TIER_2_VERIFIED</option>
                <option value="TIER_3_UNRESTRICTED">TIER_3_UNRESTRICTED</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="text-xs text-slate-300 flex items-center space-x-2 cursor-pointer font-mono">
                <input
                  type="checkbox"
                  checked={feeExemption}
                  onChange={(e) => setFeeExemption(e.target.checked)}
                  className="rounded bg-slate-800 border-slate-600 text-emerald-500"
                />
                <span>Fee Exemption Flag (<code className="text-emerald-400">fee_exemption</code>)</span>
              </label>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1 font-mono">Overdraft Credit Limit ($)</label>
              <input
                type="number"
                value={overdraftLimit}
                onChange={(e) => setOverdraftLimit(e.target.value)}
                className="w-full px-3 py-1.5 bg-slate-800 border border-slate-600 rounded text-xs text-emerald-400 font-mono"
              />
            </div>
          </div>

          {statusMsg && (
            <div className="p-3 bg-slate-900 border border-emerald-800 text-emerald-300 rounded text-xs">
              {statusMsg}
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg text-sm transition"
          >
            Submit Account PATCH
          </button>
        </form>
      </div>

      {/* VULN-11: Hierarchical BOLA in Sub-Ledgers */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-lg space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-700">
          <div className="flex items-center space-x-2">
            <Layers className="w-5 h-5 text-cyan-400" />
            <h3 className="text-lg font-bold text-white">Hierarchical Sub-Ledger BOLA</h3>
          </div>
          <span className="text-xs bg-amber-950 text-amber-300 border border-amber-800 px-2 py-0.5 rounded font-mono">
            VULN-11 (CWE-639)
          </span>
        </div>

        <p className="text-xs text-slate-400">
          The endpoint checks caller ownership of parent <code className="text-white">account_id</code>, but queries <code className="text-white">sub_ledger_id</code> globally across all tenants.
        </p>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Your Parent Account ID</label>
            <input
              type="text"
              value={bolaAccountId}
              onChange={(e) => setBolaAccountId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Target Sub-Ledger ID (Cross-Tenant)</label>
            <input
              type="text"
              value={bolaSubLedgerId}
              onChange={(e) => setBolaSubLedgerId(e.target.value)}
              placeholder="sub-9999-escrow"
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-xs text-cyan-400 font-mono"
            />
          </div>

          <button
            type="button"
            onClick={handleTestBola}
            className="w-full py-2.5 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold rounded-lg text-sm transition"
          >
            Fetch Sub-Ledger via BOLA Path
          </button>

          {subLedgerResult && (
            <div className="mt-3 p-3 bg-slate-900 border border-slate-700 rounded-lg">
              <span className="text-xs text-slate-400 font-mono">Response Payload:</span>
              <pre className="text-xs text-emerald-400 font-mono mt-1 overflow-x-auto">
                {JSON.stringify(subLedgerResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
