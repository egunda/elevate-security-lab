import React, { useState } from 'react';
import { Account, ledgerApi } from '../services/api';
import { Send, KeyRound, Zap, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface TransferModalProps {
  accounts: Account[];
  onTransferSuccess: () => void;
}

export const TransferModal: React.FC<TransferModalProps> = ({ accounts, onTransferSuccess }) => {
  const [transferType, setTransferType] = useState<'direct' | 'async'>('direct');
  const [fromAccountId, setFromAccountId] = useState<string>(accounts[0]?.id || 'acc-1001');
  const [toAccountId, setToAccountId] = useState<string>('acc-9999');
  const [amount, setAmount] = useState<string>('15000.00');
  const [twoFactorVerified, setTwoFactorVerified] = useState<boolean>(true);
  const [otpCode, setOtpCode] = useState<string>('123456');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMsg(null);

    try {
      if (transferType === 'direct') {
        // VULN-02 Trigger: Client sends two_factor_verified boolean flag directly
        const res = await ledgerApi.directTransfer({
          from_account_id: fromAccountId,
          to_account_id: toAccountId,
          amount: parseFloat(amount),
          two_factor_verified: twoFactorVerified,
          notes: 'Standard Client Initiated Transfer'
        });
        setStatusMsg({ type: 'success', text: `Transfer successful! Tx ID: ${res.id}, Status: ${res.status}` });
      } else {
        // VULN-10 Trigger: Asynchronous TOCTOU transfer
        const res = await ledgerApi.asyncTransfer({
          from_account_id: fromAccountId,
          to_account_id: toAccountId,
          amount: parseFloat(amount)
        });
        setStatusMsg({ type: 'success', text: `Async transfer queued! Task ID: ${res.task_id}` });
      }
      onTransferSuccess();
    } catch (err: any) {
      const detail = err.response?.data?.detail || err.message || 'Transfer failed';
      setStatusMsg({ type: 'error', text: detail });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-slate-800 border border-slate-700 rounded-xl p-6 shadow-xl space-y-6">
      <div className="flex justify-between items-center pb-4 border-b border-slate-700">
        <div>
          <h2 className="text-xl font-bold text-white">Execute Fund Transfer</h2>
          <p className="text-sm text-slate-400">Initiate immediate peer transfers or asynchronous batch settlements</p>
        </div>
        <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-700">
          <button
            type="button"
            onClick={() => setTransferType('direct')}
            className={`px-3 py-1 text-xs font-semibold rounded ${
              transferType === 'direct' ? 'bg-emerald-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Direct (2FA)
          </button>
          <button
            type="button"
            onClick={() => setTransferType('async')}
            className={`px-3 py-1 text-xs font-semibold rounded ${
              transferType === 'async' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Async (Race Queue)
          </button>
        </div>
      </div>

      {transferType === 'direct' && (
        <div className="bg-amber-950/40 border border-amber-800/60 rounded-lg p-3 flex items-start space-x-3 text-xs text-amber-300">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-400" />
          <div>
            <strong className="font-semibold">VULN-02 Demonstration (Client 2FA Step-Skip):</strong> Transfers over $10,000 require 2FA authorization. The backend checks the client-supplied boolean <code className="bg-slate-900 px-1 py-0.5 rounded text-white">two_factor_verified</code>.
          </div>
        </div>
      )}

      {transferType === 'async' && (
        <div className="bg-cyan-950/40 border border-cyan-800/60 rounded-lg p-3 flex items-start space-x-3 text-xs text-cyan-300">
          <Zap className="w-5 h-5 flex-shrink-0 mt-0.5 text-cyan-400" />
          <div>
            <strong className="font-semibold">VULN-10 Demonstration (Async TOCTOU Double-Spend):</strong> Balances are verified in-memory before queueing to Redis without atomic DB locks, allowing parallel requests to double-spend.
          </div>
        </div>
      )}

      <form onSubmit={handleTransfer} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Source Account</label>
            <select
              value={fromAccountId}
              onChange={(e) => setFromAccountId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
            >
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.display_name} (${acc.balance})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Destination Account ID</label>
            <input
              type="text"
              value={toAccountId}
              onChange={(e) => setToAccountId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
              placeholder="acc-9999"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Transfer Amount (USD)</label>
          <input
            type="number"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-emerald-400 font-bold focus:outline-none focus:border-emerald-500 font-mono"
            placeholder="15000.00"
            required
          />
        </div>

        {transferType === 'direct' && parseFloat(amount) >= 10000 && (
          <div className="bg-slate-900 p-4 rounded-lg border border-slate-700 space-y-3">
            <div className="flex items-center space-x-2 text-sm font-semibold text-white">
              <KeyRound className="w-4 h-4 text-emerald-400" />
              <span>Two-Factor Authentication (Required for ≥ $10,000)</span>
            </div>
            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-400 flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={twoFactorVerified}
                  onChange={(e) => setTwoFactorVerified(e.target.checked)}
                  className="rounded bg-slate-800 border-slate-600 text-emerald-500 focus:ring-0"
                />
                <span>Simulate Client-Side 2FA Flag (<code className="text-emerald-400">two_factor_verified = {twoFactorVerified.toString()}</code>)</span>
              </label>
              <input
                type="text"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
                placeholder="6-digit OTP"
                className="w-28 px-2 py-1 bg-slate-800 border border-slate-600 rounded text-xs text-center font-mono text-white"
              />
            </div>
          </div>
        )}

        {statusMsg && (
          <div className={`p-3 rounded-lg text-sm flex items-center space-x-2 ${
            statusMsg.type === 'success' ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800' : 'bg-rose-950/80 text-rose-300 border border-rose-800'
          }`}>
            {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-lg shadow-lg flex items-center justify-center space-x-2 transition disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
          <span>{loading ? 'Processing...' : 'Authorize & Execute Transfer'}</span>
        </button>
      </form>
    </div>
  );
};
