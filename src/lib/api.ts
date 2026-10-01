const API_BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(message: string, status: number = 0, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export class SubscriptionLimitError extends ApiError {
  subscription?: any;

  constructor(message: string, subscription?: any) {
    super(message, 403);
    this.name = 'SubscriptionLimitError';
    this.subscription = subscription;
  }
}

export function handleLimitError(err: unknown): boolean {
  if (err instanceof SubscriptionLimitError) {
    try { window.location.href = '/subscription'; } catch { /* ignore */ }
    return true;
  }
  return false;
}

const FALLBACK_ERROR = 'Xatolik yuz berdi. Qaytadan urinib ko\'ring.';

// === CACHE LAYER ===
const CACHE_PREFIX = 'debter_cache_';
const CACHE_TTL = 30 * 60 * 1000; // 30 min for online

function setCacheItem(key: string, data: any): void {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({ data, ts: Date.now() }));
  } catch { /* quota exceeded — ignore */ }
}

function getCacheItem<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw);
    if (navigator.onLine && Date.now() - ts > CACHE_TTL) return null;
    return data as T;
  } catch {
    return null;
  }
}

function invalidateCache(pattern: string): void {
  try {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(CACHE_PREFIX + pattern));
    keys.forEach(k => localStorage.removeItem(k));
  } catch { /* ignore */ }
}

function getInitData(): string {
  try {
    const initData = window.Telegram?.WebApp?.initData || '';
    console.log('Telegram initData:', initData ? 'Present' : 'Missing');
    console.log('Telegram WebApp available:', !!window.Telegram?.WebApp);
    if (initData) {
      const params = new URLSearchParams(initData);
      console.log('InitData params:', {
        hasUser: !!params.get('user'),
        hasAuthDate: !!params.get('auth_date'),
        hasHash: !!params.get('hash'),
        authDate: params.get('auth_date')
      });
    }
    return initData;
  } catch {
    console.error('Error getting Telegram initData');
    return '';
  }
}

function getHeaders(): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  const initData = getInitData();
  if (initData) {
    headers['Authorization'] = `tma ${initData}`;
  }

  return headers;
}

function getAuthHeaders(): HeadersInit {
  const headers: HeadersInit = {};
  const initData = getInitData();
  if (initData) {
    headers['Authorization'] = `tma ${initData}`;
  }
  return headers;
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let message = FALLBACK_ERROR;
  let details: unknown;
  let subscription: any;

  try {
    const json = await response.json();
    if (json && typeof json === 'object') {
      if (typeof json.message === 'string') message = json.message;
      details = json.errors || json.error || undefined;
      if (json.error && typeof json.error === 'object') {
        subscription = json.error.subscription;
      }
    }
  } catch {
    try {
      const text = await response.text();
      if (text) message = text.slice(0, 200);
    } catch { /* ignore */ }
  }

  if (response.status === 403 && subscription) {
    return new SubscriptionLimitError(message, subscription);
  }

  if (response.status === 401) {
    message = 'Avtorizatsiya talab qilinadi. Ilovani qayta oching.';
  } else if (response.status === 404) {
    message = "Ma'lumot topilmadi yoki o'chirilgan bo'lishi mumkin.";
  } else if (response.status >= 500) {
    message = 'Serverda xatolik yuz berdi. Qaytadan urinib ko\'ring.';
  }

  return new ApiError(message, response.status, details);
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${endpoint}`;
  const method = options.method?.toUpperCase() || 'GET';
  const isGet = method === 'GET';
  const cacheKey = endpoint;

  try {
    const response = await fetch(url, {
      ...options,
      headers: {
        ...getHeaders(),
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    const text = await response.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      throw new ApiError('Serverdan noto\'g\'ri javob keldi', response.status);
    }

    let result: T;

    if (json && typeof json === 'object' && 'data' in json && 'success' in json) {
      result = (json as { data: T }).data as T;
    } else {
      result = json as T;
    }

    if (isGet) {
      setCacheItem(cacheKey, result);
    } else {
      invalidateCache(endpoint);
      const basePath = endpoint.replace(/\/[^/]+$/, '');
      if (basePath) invalidateCache(basePath);
    }
    return result;
  } catch (err) {
    if (err instanceof ApiError) throw err;

    if (!navigator.onLine && isGet) {
      const cached = getCacheItem<T>(cacheKey);
      if (cached !== null) return cached;
    }
    if (isGet) {
      const cached = getCacheItem<T>(cacheKey);
      if (cached !== null) return cached;
      if (!navigator.onLine) {
        throw new ApiError('Internet aloqasi yo\'q. Qaytadan urinib ko\'ring.', 0);
      }
    }
    throw new ApiError(FALLBACK_ERROR, 0, err);
  }
}

async function uploadFile<T>(endpoint: string, formData: FormData): Promise<T> {
  const url = `${API_BASE}${endpoint}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: formData,
    });
  } catch {
    throw new ApiError("Internet aloqasi yo'q. Qaytadan urinib ko'ring.", 0);
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const text = await response.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    throw new ApiError('Serverdan noto\'g\'ri javob keldi', response.status);
  }

  if (json && typeof json === 'object' && 'data' in json && 'success' in json) {
    return (json as { data: T }).data as T;
  }
  return json as T;
}

// ==================== INTERFACES ====================

export interface DashboardData {
  total_debt: number;
  total_paid: number;
  cash_income?: number;
  cash_expenses?: number;
  cash_balance?: number;
  outstanding_debt?: number;
  overdue_debt?: number;
  today_paid?: number;
  customer_count: number;
  today_transactions?: number;
  obligation_month_total?: number;
  obligation_month_paid?: number;
  obligation_month_remaining?: number;
}

export type OwnerCashType = 'income' | 'expense';

export interface OwnerCashEntry {
  id: string;
  type: OwnerCashType;
  amount: number;
  category: string;
  description?: string | null;
  occurred_on: string;
  created_at: string;
}

export interface OwnerCashSummary {
  income: number;
  expenses: number;
  balance: number;
}

export interface DashboardStats {
  total_revenue: number;
  outstanding_debt: number;
  customer_count: number;
  pending_reminders: number;
}

export interface DailyPayment {
  date: string;
  payments: number;
  debts: number;
}

export interface RecentActivity {
  id: string;
  amount: number;
  type: 'debt' | 'payment';
  description?: string;
  created_at: string;
  source?: string;
  customer_name: string;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  notes?: string;
  total_debt: number;
  total_paid: number;
  last_transaction?: string;
  is_linked?: boolean;
  created_at?: string;
}

export interface Debtor {
  id: string;
  name: string;
  phone?: string;
  total_debt: number;
  paid: number;
  outstanding: number;
}

export interface Transaction {
  id: string;
  customer_id: string;
  type: 'debt' | 'payment';
  amount: number;
  description?: string;
  created_at: string;
  source?: string;
  paid_amount?: number;
  debt_status?: 'active' | 'paid' | 'overdue' | 'upcoming';
  due_date?: string;
}

export interface InsightData {
  insights: string[];
  recommendations: string[];
  risk_customers?: Customer[];
}

export interface VoiceCandidate {
  id: string;
  name: string;
  phone?: string;
}

export interface VoiceResponse {
  transcription?: string;
  extracted?: {
    customer_name?: string;
    amount?: number;
    type?: 'debt' | 'payment';
    confidence?: number;
    matched_customer?: VoiceCandidate;
    match_confidence?: number;
    candidates?: VoiceCandidate[];
    resolution?: 'exact' | 'multiple' | 'fuzzy' | 'not_found';
    entries?: VoiceEntry[];
  };
  action_taken?: boolean;
  transaction?: Transaction;
}

export interface VoiceEntry {
  customer_name?: string | null;
  amount?: number | null;
  type?: 'debt' | 'payment' | null;
  matched_customer?: VoiceCandidate | null;
  match_confidence?: number;
  candidates?: VoiceCandidate[];
  resolution?: 'exact' | 'multiple' | 'fuzzy' | 'not_found';
  matn?: string | null;
}

export interface CustomerInsight {
  customer_id: string;
  customer_name: string;
  phone?: string;
  total_debt: number;
  total_paid: number;
  balance: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  repayment_probability: number;
  days_since_last_payment: number | null;
  avg_repayment_days: number | null;
}

export interface InsightsResponse {
  summary: { critical: number; high: number; medium: number; low: number };
  total_outstanding: number;
  customers: CustomerInsight[];
}

export interface PendingChatAction {
  type: 'close_debt' | 'delete_debt';
  customer_name: string;
  amount: number;
}

export interface ChatResponse {
  reply: string;
  action?: PendingChatAction | null;
}

export interface ReputationScore {
  available: boolean;
  reason?: 'no_consent' | 'insufficient_history' | 'no_data';
  score?: number | null;
  shops_count?: number;
  calculated_at?: string | null;
}

export interface ConsentResponse {
  consent_given: boolean;
}

export interface TrialInfo {
  active: boolean;
  ends_at: string | null;
  days_left: number;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  display_name: string;
  price_monthly: string;
  price_yearly: string;
  currency: string;
  max_customers: number;
  max_transactions_monthly: number;
  max_ai_calls_monthly: number;
  features: string[];
  is_active: boolean;
}

export interface UserSubscription {
  plan: string;
  limits: {
    max_customers: number;
    max_transactions_monthly: number;
    max_ai_calls_monthly: number;
  };
  usage: {
    customers_count: number;
    transactions_count: number;
    ai_calls_count: number;
  };
  features: string[];
  trial?: TrialInfo;
  subscription?: {
    id: string;
    status: string;
    billing_period: string;
    current_period_end: string;
  };
}

export interface UsageInfo {
  usage: {
    customers_count: number;
    transactions_count: number;
    ai_calls_count: number;
  };
  limits: {
    max_customers: number;
    max_transactions_monthly: number;
    max_ai_calls_monthly: number;
  };
  plan: string;
  features: string[];
  trial?: TrialInfo;
}

export interface Obligation {
  id: string;
  name: string;
  amount: number;
  category?: string | null;
  due_day: number;
  active: boolean;
  paid_this_month: boolean;
  paid_amount_this_month: number;
  paid_at?: string | null;
  created_at: string;
}

export interface ObligationSummary {
  month_total: number;
  month_paid: number;
  month_remaining: number;
}

export interface Reminder {
  id: string;
  customer_id: string;
  customer_name?: string;
  message: string;
  channel: 'telegram' | 'sms' | 'whatsapp';
  status: 'pending' | 'sent' | 'failed';
  scheduled_time: string;
  sent_at?: string;
}

// ==================== API ====================

export const api = {
  // ===== AUTH =====
  telegramLogin: () =>
    request<{ token: string }>('/auth/telegram-login', {
      method: 'POST',
      body: JSON.stringify({ initData: getInitData() }),
    }),

  // ===== PROFILE & SETTINGS =====
  getProfile: () => request<any>('/settings/profile'),

  updateProfile: (data: { full_name?: string; phone?: string; business_name?: string; language?: string; currency?: string }) =>
    request<any>('/settings/preferences', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // ===== CURRENCY CONVERTER =====
  getCurrencyRates: () => request<{ base: string; rates: Record<string, number>; updatedAt: string; source: 'live' | 'fallback' }>('/currency/rates'),

  convertCurrency: (amount: number, from: string, to: string) =>
    request<{ amount: number; from: string; to: string; result: number; rate: number; updatedAt: string; source: 'live' | 'fallback' }>(
      `/currency/convert?amount=${encodeURIComponent(amount)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    ),

  // ===== DASHBOARD =====
  getDashboard: () => request<DashboardData>('/dashboard'),

  getOwnerCashEntries: async (params: { type?: OwnerCashType; from?: string; to?: string; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.type) query.set('type', params.type);
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    if (params.limit) query.set('limit', params.limit.toString());
    const qs = query.toString();
    const response = await request<OwnerCashEntry[] | { entries?: OwnerCashEntry[] }>(
      `/finances/entries${qs ? `?${qs}` : ''}`
    );
    return Array.isArray(response) ? response : response.entries || [];
  },

  getOwnerCashSummary: async (params: { from?: string; to?: string } = {}): Promise<OwnerCashSummary> => {
    const query = new URLSearchParams();
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    const qs = query.toString();
    const response = await request<Record<string, unknown>>(`/finances/summary${qs ? `?${qs}` : ''}`);
    const income = Number(response.income ?? response.cash_income ?? response.total_income ?? 0);
    const expenses = Number(response.expenses ?? response.expense ?? response.cash_expenses ?? response.total_expenses ?? 0);
    return {
      income,
      expenses,
      balance: Number(response.balance ?? response.net_balance ?? response.cash_balance ?? income - expenses),
    };
  },

  createOwnerCashEntry: (data: {
    type: OwnerCashType;
    amount: number;
    category: string;
    description?: string;
    occurred_on?: string;
  }) => request<OwnerCashEntry>('/finances/entries', {
    method: 'POST',
    body: JSON.stringify(data),
  }),

  deleteOwnerCashEntry: (id: string) =>
    request<void>(`/finances/entries/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  getDashboardStats: () => request<DashboardStats>('/dashboard/stats'),

  getDailyPayments: (days = 30) => request<DailyPayment[]>(`/dashboard/daily-payments?days=${days}`),

  getRecentActivity: (limit = 10) => request<RecentActivity[]>(`/dashboard/recent-activity?limit=${limit}`),
  getTopDebtors: (limit = 5) => request<Debtor[]>(`/dashboard/debtors?limit=${limit}`),

  // ===== CUSTOMERS =====
  getCustomers: (search?: string) =>
    request<Customer[]>(`/customers${search ? `?search=${encodeURIComponent(search)}` : ''}`),

  getCustomerDetail: (id: string) =>
    request<Customer & { transactions?: Transaction[] }>(`/customers/${id}`),

  getCustomerTransactions: async (id: string): Promise<Transaction[]> => {
    const detail = await request<Customer & { transactions?: Transaction[] }>(`/customers/${id}`);
    return detail.transactions || [];
  },

  createCustomer: (data: { name: string; phone?: string; email?: string; notes?: string }) =>
    request<Customer>('/customers', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateCustomer: (id: string, data: { name?: string; phone?: string; email?: string; notes?: string }) =>
    request<Customer>(`/customers/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteCustomer: (id: string) =>
    request<void>(`/customers/${id}`, { method: 'DELETE' }),

  inviteCustomer: (customerId: string) =>
    request<{ message: string }>(`/customers/${customerId}/invite`, { method: 'POST' }),

  // ===== TRANSACTIONS (DEBTS & PAYMENTS) =====
  getTransactions: (params?: { customer_id?: string; type?: string; page?: number; limit?: number }) => {
    const query = new URLSearchParams();
    if (params?.customer_id) query.set('customer_id', params.customer_id);
    if (params?.type) query.set('type', params.type);
    if (params?.page) query.set('page', params.page.toString());
    if (params?.limit) query.set('limit', params.limit.toString());
    const qs = query.toString();
    return request<Transaction[]>(`/debts${qs ? `?${qs}` : ''}`);
  },

  createDebt: (data: { customer_id: string; amount: number; description?: string }) =>
    request<Transaction>('/debts', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  createPayment: (data: { customer_id: string; amount: number; description?: string }) =>
    request<Transaction>('/debts/payment', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteTransaction: (id: string) =>
    request<void>(`/debts/${id}`, { method: 'DELETE' }),

  addTransaction: (data: { customer_id: string; type: 'debt' | 'payment'; amount: number; description?: string }) => {
    if (data.type === 'payment') {
      return request<Transaction>('/debts/payment', {
        method: 'POST',
        body: JSON.stringify({ customer_id: data.customer_id, amount: data.amount, description: data.description }),
      });
    }
    return request<Transaction>('/debts', {
      method: 'POST',
      body: JSON.stringify({ customer_id: data.customer_id, amount: data.amount, description: data.description }),
    });
  },

  // ===== AI =====
  sendVoice: async (audioBlob: Blob): Promise<VoiceResponse> => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'voice.webm');
    return uploadFile<VoiceResponse>('/ai/voice', formData);
  },

  voiceExecute: async (audioBlob: Blob, selectedCustomerId?: string): Promise<VoiceResponse> => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'voice.webm');
    if (selectedCustomerId) {
      formData.append('selected_customer_id', selectedCustomerId);
    }
    return uploadFile<VoiceResponse>('/ai/voice-execute', formData);
  },

  confirmVoice: (data: { customer_id?: string; new_customer_name?: string; amount: number; type: 'debt' | 'payment'; transcription?: string }) =>
    request<{ transaction: Transaction; action_taken: boolean }>('/ai/voice-confirm', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  scanReceipt: async (imageBlob: Blob): Promise<any> => {
    const formData = new FormData();
    formData.append('image', imageBlob, 'receipt.jpg');
    return uploadFile('/ai/scan-receipt', formData);
  },

  scanLedger: async (imageBlob: Blob): Promise<any> => {
    const formData = new FormData();
    formData.append('image', imageBlob, 'ledger.jpg');
    return uploadFile('/ai/scan-ledger', formData);
  },

  confirmBatch: (entries: Array<{ customer_id?: string; customer_name: string; amount: number; type: 'debt' | 'payment'; description?: string }>) =>
    request<Transaction[]>('/ai/batch-confirm', {
      method: 'POST',
      body: JSON.stringify({ entries }),
    }),

  chat: (message: string) =>
    request<ChatResponse>('/ai/chat-sync', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  getInsights: () => request<InsightData>('/ai/financial-insight'),

  getCustomerInsights: () => request<InsightsResponse>('/ai/customer-insights'),

  generateReminder: (data: { customer_name: string; amount: number; days_overdue?: number }) =>
    request<{ text: string }>('/ai/generate-reminder', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // ===== REMINDERS =====
  getReminders: () => request<Reminder[]>('/reminders'),

  createReminder: (data: { customer_id: string; message: string; channel: 'telegram' | 'sms'; scheduled_time: string }) =>
    request<Reminder>('/reminders', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  sendReminder: (id: string) =>
    request<{ message: string }>(`/reminders/${id}/send`, { method: 'POST' }),

  sendQuickReminder: (customerId: string, message?: string) =>
    request<{ message: string }>('/reminders/quick-send', {
      method: 'POST',
      body: JSON.stringify({ customer_id: customerId, channel: 'telegram', message }),
    }),

  cancelReminder: (id: string) =>
    request<void>(`/reminders/${id}/cancel`, { method: 'POST' }),

  deleteReminder: (id: string) =>
    request<void>(`/reminders/${id}`, { method: 'DELETE' }),

  // ===== DIGITAL RECEIPTS (IOU) =====
  sendReceipt: async (customerId: string, imageBlob: Blob, message?: string) => {
    const formData = new FormData();
    formData.append('image', imageBlob, 'receipt.png');
    formData.append('customer_id', customerId);
    if (message) formData.append('message', message);
    return uploadFile<{ sent: boolean; channel: string }>('/receipts/send-receipt', formData);
  },

  uploadReceipt: async (imageBlob: Blob) => {
    const formData = new FormData();
    formData.append('image', imageBlob, 'receipt.png');
    return uploadFile<{ url: string }>('/receipts/upload', formData);
  },

  // ===== SUBSCRIPTION =====
  getPlans: () => request<SubscriptionPlan[]>('/subscription/plans'),

  getMySubscription: () => request<UserSubscription>('/subscription/me'),

  getUsage: () => request<UsageInfo>('/subscription/usage'),

  subscribe: (planId: string) =>
    request<any>('/subscription/subscribe', {
      method: 'POST',
      body: JSON.stringify({ plan_id: planId }),
    }),

  // ===== DEBTOR PORTAL =====
  sendPortalLink: (customerId: string, channel: 'telegram' | 'sms') =>
    request<{ message: string; link?: string }>(`/debtor/send-link/${customerId}`, {
      method: 'POST',
      body: JSON.stringify({ channel }),
    }),

  generatePortalLink: (customerId: string) =>
    request<{ token: string; link: string; expires_at: string }>(
      `/debtor/tokens/${customerId}`,
      {
        method: 'POST',
        body: JSON.stringify({}),
      }
    ),

  createInvite: (customerId: string) =>
    request<{ token: string; link: string; expires_at: string }>('/debtor/invite', {
      method: 'POST',
      body: JSON.stringify({ customer_id: customerId }),
    }),

  getQrLink: () => request<{ link: string }>('/debtor/qr-link'),

  // ===== REPUTATION =====
  getMyReputation: () => request<ReputationScore>('/reputation/my-score'),

  getMyConsent: () => request<ConsentResponse>('/reputation/consent'),

  setConsent: (consent: boolean) =>
    request<ConsentResponse>('/reputation/consent', {
      method: 'POST',
      body: JSON.stringify({ consent }),
    }),

  // ===== EXPORT =====
  exportTransactions: async (format: 'csv' | 'xlsx' = 'csv') => {
    const url = `${API_BASE}/export/transactions?format=${format}`;
    const initData = getInitData();
    const res = await fetch(url, {
      headers: initData ? { 'Authorization': `tma ${initData}` } : {},
    });
    if (!res.ok) throw await parseErrorResponse(res);
    return res.blob();
  },

  exportCustomers: async (format: 'csv' | 'xlsx' = 'csv') => {
    const url = `${API_BASE}/export/customers?format=${format}`;
    const initData = getInitData();
    const res = await fetch(url, {
      headers: initData ? { 'Authorization': `tma ${initData}` } : {},
    });
    if (!res.ok) throw await parseErrorResponse(res);
    return res.blob();
  },

  // ===== NOTIFICATIONS =====
  registerDevice: (token: string, platform: 'web' | 'android' | 'ios') =>
    request<void>('/notifications/register-device', {
      method: 'POST',
      body: JSON.stringify({ token, platform }),
    }),

  // ===== OBLIGATIONS (OWN DEBTS) =====
  getObligations: () => request<Obligation[]>('/obligations'),

  getObligationSummary: () => request<ObligationSummary>('/obligations/summary'),

  createObligation: (data: { name: string; amount: number; category?: string; due_day?: number }) =>
    request<Obligation>('/obligations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateObligation: (id: string, data: { name?: string; amount?: number; category?: string; due_day?: number }) =>
    request<Obligation>(`/obligations/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  toggleObligation: (id: string) =>
    request<Obligation>(`/obligations/${id}/toggle`, { method: 'POST' }),

  deleteObligation: (id: string) =>
    request<void>(`/obligations/${id}`, { method: 'DELETE' }),

  payObligation: (id: string) =>
    request<{ paid: boolean }>(`/obligations/${id}/pay`, { method: 'POST' }),

  unpayObligation: (id: string) =>
    request<{ paid: boolean }>(`/obligations/${id}/unpay`, { method: 'POST' }),
};

// === DEBUG UTILITIES ===
export function clearAllCache(): void {
  try {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(CACHE_PREFIX));
    keys.forEach(k => localStorage.removeItem(k));
  } catch (err) {
    // ignore
  }
}

export default api;
