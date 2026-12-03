import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('fintech_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export interface User {
  id: string;
  tenant_id: string;
  username: string;
  role: string;
  email: string;
}

export interface Account {
  id: string;
  tenant_id: string;
  account_number: string;
  display_name: string;
  balance: number;
  currency: string;
  kyc_tier: string;
  fee_exemption: boolean;
  overdraft_limit: number;
}

export interface Transaction {
  id: string;
  tenant_id: string;
  from_account: string;
  to_account: string;
  amount: number;
  fee: number;
  currency: string;
  status: string;
  tx_type: string;
  created_at: string;
}

export interface AuditReport {
  id: string;
  tenant_id: string;
  title: string;
  period: string;
  notes: string;
  created_at: string;
}

export const authApi = {
  login: async (username: string, password: string) => {
    const res = await apiClient.post('/auth/login', { username, password });
    localStorage.setItem('fintech_token', res.data.access_token);
    localStorage.setItem('fintech_user', JSON.stringify(res.data));
    return res.data;
  },
  logout: () => {
    localStorage.removeItem('fintech_token');
    localStorage.removeItem('fintech_user');
  },
  getMe: async (): Promise<User> => {
    const res = await apiClient.get('/auth/me');
    return res.data;
  },
};

export const ledgerApi = {
  getAccounts: async (): Promise<Account[]> => {
    const res = await apiClient.get('/accounts/');
    return res.data;
  },
  updateAccount: async (accountId: string, data: Partial<Account>): Promise<Account> => {
    const res = await apiClient.patch(`/accounts/${accountId}`, data);
    return res.data;
  },
  getSubLedger: async (accountId: string, subLedgerId: string) => {
    const res = await apiClient.get(`/accounts/${accountId}/subledgers/${subLedgerId}`);
    return res.data;
  },
  getTransactions: async (filter?: string): Promise<{ data: Transaction[]; total_records: number }> => {
    const params = filter ? { filter } : {};
    const res = await apiClient.get('/analytics/transactions', { params });
    return res.data;
  },
  getSummary: async () => {
    const res = await apiClient.get('/analytics/summary');
    return res.data;
  },
  directTransfer: async (data: {
    from_account_id: string;
    to_account_id: string;
    amount: number;
    currency?: string;
    notes?: string;
    two_factor_verified?: boolean;
  }) => {
    const res = await apiClient.post('/transfers/direct', data);
    return res.data;
  },
  asyncTransfer: async (data: {
    from_account_id: string;
    to_account_id: string;
    amount: number;
    currency?: string;
  }) => {
    const res = await apiClient.post('/transfers/async', data);
    return res.data;
  },
  getReports: async (): Promise<AuditReport[]> => {
    const res = await apiClient.get('/exports/reports');
    return res.data;
  },
  createReport: async (title: string, period: string, notes: string) => {
    const res = await apiClient.post('/exports/reports', null, {
      params: { title, period, notes }
    });
    return res.data;
  },
  rebalance: async (accountId: string, totalAmount: number, allocations: { asset_symbol: string; target_percentage: number }[]) => {
    const res = await apiClient.post('/legacy/rebalance', {
      account_id: accountId,
      total_amount: totalAmount,
      allocations
    });
    return res.data;
  },
  testWebhook: async (url: string, headers?: Record<string, string>) => {
    const res = await apiClient.post('/webhooks/test', { url, headers });
    return res.data;
  }
};
