import React, { useState, useEffect } from 'react';
import { User, Account, authApi, ledgerApi } from './services/api';
import { Navbar } from './components/Navbar';
import { Dashboard } from './components/Dashboard';
import { TransferModal } from './components/TransferModal';
import { AuditReports } from './components/AuditReports';
import { BatchSettlement } from './components/BatchSettlement';
import { AccountSettings } from './components/AccountSettings';
import { Landmark, Lock, ArrowRight } from 'lucide-react';

export const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [loading, setLoading] = useState<boolean>(true);

  // Login form state
  const [username, setUsername] = useState('alice_trader');
  const [password, setPassword] = useState('TraderPass123!');
  const [loginError, setLoginError] = useState<string | null>(null);

  const loadUserData = async () => {
    try {
      setLoading(true);
      const me = await authApi.getMe();
      setUser(me);
      const accList = await ledgerApi.getAccounts();
      setAccounts(accList);
    } catch (err) {
      setUser(null);
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('fintech_token');
    if (token) {
      loadUserData();
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    try {
      await authApi.login(username, password);
      await loadUserData();
    } catch (err: any) {
      setLoginError(err.response?.data?.detail || 'Invalid login credentials');
    }
  };

  const handleLogout = () => {
    authApi.logout();
    setUser(null);
    setAccounts([]);
  };

  const quickLoginAs = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-400 font-mono text-sm">
        Initializing FinTech Ledger Core...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
        <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
          <div className="inline-flex items-center justify-center p-3 bg-emerald-500 text-slate-950 rounded-xl mb-3 shadow-lg shadow-emerald-500/20">
            <Landmark className="w-8 h-8" />
          </div>
          <h2 className="text-3xl font-black text-white tracking-tight">FinTech Asset & Payment Ledger</h2>
          <p className="mt-2 text-sm text-slate-400">
            Security Scanning & AI Reasoning Comparative Benchmark Suite
          </p>
        </div>

        <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
          <div className="bg-slate-900 py-8 px-6 shadow-2xl border border-slate-800 rounded-2xl sm:px-10 space-y-6">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Username</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-mono uppercase text-slate-400 mb-1">Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  required
                />
              </div>

              {loginError && (
                <div className="p-3 bg-rose-950/80 border border-rose-800 text-rose-300 text-xs rounded-lg">
                  {loginError}
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg shadow-lg flex items-center justify-center space-x-2 transition"
              >
                <span>Authenticate Session</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-4 border-t border-slate-800 space-y-2">
              <span className="text-xs text-slate-500 uppercase font-mono tracking-wider block text-center">
                Quick Demo Credentials:
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => quickLoginAs('alice_trader', 'TraderPass123!')}
                  className="p-2 bg-slate-800 hover:bg-slate-700 rounded text-xs text-slate-300 font-mono text-center"
                >
                  <strong className="block text-emerald-400">Alice</strong> Trader
                </button>
                <button
                  type="button"
                  onClick={() => quickLoginAs('bob_partner', 'PartnerPass456!')}
                  className="p-2 bg-slate-800 hover:bg-slate-700 rounded text-xs text-slate-300 font-mono text-center"
                >
                  <strong className="block text-cyan-400">Bob</strong> Partner
                </button>
                <button
                  type="button"
                  onClick={() => quickLoginAs('admin_ops', 'AdminMaster789!')}
                  className="p-2 bg-slate-800 hover:bg-slate-700 rounded text-xs text-slate-300 font-mono text-center"
                >
                  <strong className="block text-purple-400">Admin</strong> Ops
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col">
      <Navbar
        user={user}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'dashboard' && <Dashboard accounts={accounts} onRefresh={loadUserData} />}
        {activeTab === 'transfers' && <TransferModal accounts={accounts} onTransferSuccess={loadUserData} />}
        {activeTab === 'reports' && <AuditReports />}
        {activeTab === 'settlement' && <BatchSettlement />}
        {activeTab === 'settings' && <AccountSettings accounts={accounts} onUpdate={loadUserData} />}
      </main>

      <footer className="bg-slate-900 border-t border-slate-800 py-4 text-center text-xs text-slate-500 font-mono">
        FinTech Asset & Payment Ledger • Multi-Tier Security Benchmark • 16 Active CWE Vulnerabilities
      </footer>
    </div>
  );
};
