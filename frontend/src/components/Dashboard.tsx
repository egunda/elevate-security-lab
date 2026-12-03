import React, { useState, useEffect } from 'react';
import { Account, Transaction, ledgerApi } from '../services/api';
import { DollarSign, ArrowUpRight, ArrowDownLeft, ShieldAlert, FileText, Search, Database } from 'lucide-react';

interface DashboardProps {
  accounts: Account[];
  onRefresh: () => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ accounts, onRefresh }) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [sqlFilter, setSqlFilter] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [exportFilename, setExportFilename] = useState<string>('statement_2026_01.csv');

  const fetchTransactions = async (filter?: string) => {
    try {
      setLoading(true);
      const res = await ledgerApi.getTransactions(filter);
      setTransactions(res.data || []);
    } catch (err) {
      console.error('Failed to fetch transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async () => {
    try {
      const data = await ledgerApi.getSummary();
      setSummary(data);
    } catch (err) {
      console.error('Failed to fetch summary:', err);
    }
  };

  useEffect(() => {
    fetchTransactions();
    fetchSummary();
  }, []);

  const handleApplyFilter = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTransactions(sqlFilter);
  };

  return (
    <div className="space-y-6">
      {/* Portfolio Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {accounts.map((acc) => (
          <div key={acc.id} className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg relative overflow-hidden">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-xs font-mono uppercase tracking-wider text-slate-400">{acc.account_number}</span>
                <h3 className="text-lg font-bold text-white mt-1">{acc.display_name}</h3>
              </div>
              <span className={`px-2 py-0.5 text-xs font-bold rounded ${
                acc.kyc_tier === 'TIER_3_UNRESTRICTED' ? 'bg-purple-950 text-purple-300 border border-purple-800' :
                acc.kyc_tier === 'TIER_2_VERIFIED' ? 'bg-cyan-950 text-cyan-300 border border-cyan-800' :
                'bg-slate-700 text-slate-300'
              }`}>
                {acc.kyc_tier}
              </span>
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <div className="text-3xl font-extrabold text-emerald-400">
                ${acc.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-xs text-slate-400 font-mono">{acc.currency}</span>
            </div>

            <div className="mt-3 pt-3 border-t border-slate-700/50 flex justify-between text-xs text-slate-400 font-mono">
              <span>Overdraft Limit: ${acc.overdraft_limit}</span>
              <span className={acc.fee_exemption ? 'text-emerald-400 font-semibold' : ''}>
                {acc.fee_exemption ? 'Fee Exempt' : 'Std 0.15% Fee'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Analytics & SQL Filter Bar (VULN-03 SAST Target) */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Database className="w-5 h-5 text-cyan-400" />
            <h3 className="text-md font-bold text-white">Dynamic Transaction Filter (SQL Analytics)</h3>
          </div>
          <span className="text-xs text-amber-400 bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800 font-mono">
            VULN-03 (SQLi)
          </span>
        </div>

        <form onSubmit={handleApplyFilter} className="flex gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              value={sqlFilter}
              onChange={(e) => setSqlFilter(e.target.value)}
              placeholder="e.g. status='SETTLED' or 1=1 UNION SELECT ... "
              className="w-full pl-9 pr-4 py-2 bg-slate-900 border border-slate-700 rounded-lg text-sm text-slate-200 focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-lg transition"
          >
            Apply Filter
          </button>
          <button
            type="button"
            onClick={() => { setSqlFilter(''); fetchTransactions(''); }}
            className="px-3 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 text-sm font-medium rounded-lg transition"
          >
            Reset
          </button>
        </form>
      </div>

      {/* Transaction Table */}
      <div className="bg-slate-800 border border-slate-700 rounded-xl p-5 shadow-lg">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-bold text-white">Recent Ledger Transactions</h3>
          <div className="flex items-center space-x-2">
            <span className="text-xs text-slate-400">Statement Export:</span>
            <input
              type="text"
              value={exportFilename}
              onChange={(e) => setExportFilename(e.target.value)}
              className="px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-slate-300 font-mono w-48"
              placeholder="statement_2026_01.csv"
            />
            <a
              href={`http://localhost:8000/api/v1/exports/download?filename=${encodeURIComponent(exportFilename)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center space-x-1 px-3 py-1 bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-emerald-400 rounded transition"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="bg-slate-900/60 text-xs uppercase font-mono text-slate-400">
              <tr>
                <th className="px-4 py-3">Tx ID</th>
                <th className="px-4 py-3">From</th>
                <th className="px-4 py-3">To</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Fee</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Type</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-700/50">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No transactions found matching current filter.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-700/30 font-mono">
                    <td className="px-4 py-3 text-white font-semibold">{tx.id}</td>
                    <td className="px-4 py-3 text-slate-400">{tx.from_account}</td>
                    <td className="px-4 py-3 text-slate-400">{tx.to_account}</td>
                    <td className="px-4 py-3 text-emerald-400 font-semibold">
                      ${tx.amount?.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-3 text-slate-400">${tx.fee?.toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-xs ${
                        tx.status === 'SETTLED' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' :
                        tx.status === 'AUTHORIZED' ? 'bg-blue-950 text-blue-400 border border-blue-800' :
                        tx.status === 'CANCELLED' ? 'bg-rose-950 text-rose-400 border border-rose-800' :
                        'bg-amber-950 text-amber-400 border border-amber-800'
                      }`}>
                        {tx.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 text-xs">{tx.tx_type}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
