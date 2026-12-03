import React from 'react';
import { User, authApi } from '../services/api';
import { ShieldCheck, LogOut, RefreshCw, Landmark } from 'lucide-react';

interface NavbarProps {
  user: User | null;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ user, activeTab, setActiveTab, onLogout }) => {
  return (
    <header className="bg-slate-800 border-b border-slate-700 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center space-x-3">
            <div className="bg-emerald-500 p-2 rounded-lg text-slate-950 font-bold">
              <Landmark className="w-6 h-6" />
            </div>
            <div>
              <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                FinTech Ledger
              </span>
              <span className="ml-2 px-2 py-0.5 text-xs bg-slate-700 text-slate-300 rounded font-mono">
                Multi-Tier v2.4
              </span>
            </div>
          </div>

          <nav className="flex space-x-1">
            {[
              { id: 'dashboard', label: 'Ledger Dashboard' },
              { id: 'transfers', label: 'Transfers & Payments' },
              { id: 'reports', label: 'Audit Reports (XSS)' },
              { id: 'settlement', label: 'Batch Clearing & Settlement' },
              { id: 'settings', label: 'Account KYC' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-slate-900 text-emerald-400 border border-emerald-500/30'
                    : 'text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center space-x-4">
            {user && (
              <div className="text-right">
                <div className="text-sm font-semibold text-white flex items-center justify-end space-x-1">
                  <span>{user.username}</span>
                  <span className="text-xs bg-emerald-950 text-emerald-400 px-1.5 py-0.5 rounded border border-emerald-800">
                    {user.role}
                  </span>
                </div>
                <div className="text-xs text-slate-400 font-mono">{user.tenant_id}</div>
              </div>
            )}
            <button
              onClick={onLogout}
              className="p-2 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-700 transition"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
