const API_BASE = import.meta.env.VITE_API_URL || '/api';

function getInitData(): string {
  try {
    return window.Telegram?.WebApp?.initData || '';
  } catch {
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

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    headers: {
      ...getHeaders(),
      ...options.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Xatolik yuz berdi' }));
    throw new Error(error.message || `HTTP ${response.status}`);
  }

  return response.json();
}

export interface DashboardData {
  total_debt: number;
  total_paid: number;
  customer_count: number;
  today_transactions?: number;
}

export interface Customer {
  id: string;
  name: string;
  phone?: string;
  total_debt: number;
  total_paid: number;
  last_transaction?: string;
}

export interface Transaction {
  id: string;
  customer_id: string;
  type: 'debt' | 'payment';
  amount: number;
  description?: string;
  created_at: string;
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
  text: string;
  action?: string;
  customer?: string;
  amount?: number;
  success: boolean;
  message?: string;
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
  };
  action_taken?: boolean;
  transaction?: Transaction;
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

export interface ChatResponse {
  reply: string;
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

export const api = {
  // Auth
  telegramLogin: () =>
    request<{ token: string }>('/auth/telegram-login', {
      method: 'POST',
      body: JSON.stringify({ initData: getInitData() }),
    }),

  // Dashboard
  getDashboard: () => request<DashboardData>('/dashboard'),

  // Customers
  getCustomers: () => request<Customer[]>('/customers'),

  getCustomerDetail: (id: string) => request<Customer>(`/customers/${id}`),

  getCustomerTransactions: (id: string) => request<Transaction[]>(`/customers/${id}/transactions`),

  // AI
  sendVoice: async (audioBlob: Blob): Promise<VoiceResponse> => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'voice.webm');

    const initData = getInitData();
    const headers: HeadersInit = {};
    if (initData) {
      headers['Authorization'] = `tma ${initData}`;
    }

    const response = await fetch(`${API_BASE}/ai/voice`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      throw new Error('Ovozni qayta ishlashda xatolik');
    }

    return response.json();
  },

  // Transactions
  addTransaction: (data: { customer_id: string; type: 'debt' | 'payment'; amount: number; description?: string }) =>
    request<Transaction>('/tma/sync', {
      method: 'POST',
      body: JSON.stringify({
        transactions: [{
          client_id: `tma_${Date.now()}_${Math.random().toString(36).slice(2)}`,
          action: data.type === 'debt' ? 'create_debt' : 'create_payment',
          payload: data,
        }],
      }),
    }),

  getInsights: () => request<InsightData>('/ai/financial-insight'),

  getCustomerInsights: () => request<InsightsResponse>('/ai/customer-insights'),

  voiceExecute: async (audioBlob: Blob, selectedCustomerId?: string): Promise<VoiceResponse> => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'voice.webm');
    if (selectedCustomerId) {
      formData.append('selected_customer_id', selectedCustomerId);
    }

    const initData = getInitData();
    const headers: HeadersInit = {};
    if (initData) {
      headers['Authorization'] = `tma ${initData}`;
    }

    const response = await fetch(`${API_BASE}/ai/voice-execute`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!response.ok) {
      throw new Error('Ovozni qayta ishlashda xatolik');
    }

    return response.json();
  },

  chat: (message: string) =>
    request<ChatResponse>('/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  // Customers - invite
  inviteCustomer: (customerId: string) =>
    request<{ message: string }>(`/customers/${customerId}/invite`, { method: 'POST' }),

  // Debtor portal link
  sendPortalLink: (customerId: string, channel: 'telegram' | 'sms') =>
    request<{ message: string; data: { link: string } }>(`/debtor/send-link/${customerId}`, {
      method: 'POST',
      body: JSON.stringify({ channel }),
    }),

  // Reputation
  getMyReputation: () =>
    request<{ data: ReputationScore }>('/reputation/my-score'),

  getMyConsent: () =>
    request<{ data: ConsentResponse }>('/reputation/consent'),

  setConsent: (consent: boolean) =>
    request<{ data: ConsentResponse }>('/reputation/consent', {
      method: 'POST',
      body: JSON.stringify({ consent }),
    }),
};

export default api;
