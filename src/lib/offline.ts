import { openDB, IDBPDatabase } from 'idb';

interface PendingTransaction {
  id: string;
  customer_id: string;
  type: 'debt' | 'payment';
  amount: number;
  description?: string;
  created_at: string;
  synced: boolean;
}

interface CachedCustomer {
  id: string;
  name: string;
  phone?: string;
  total_debt: number;
  total_paid: number;
  last_transaction?: string;
  cached_at: number;
}

interface CachedDashboardData {
  id: string;
  total_debt: number;
  total_paid: number;
  customer_count: number;
  today_transactions?: number;
  cached_at: number;
}

let db: IDBPDatabase | null = null;

async function getDB(): Promise<IDBPDatabase> {
  if (db) return db;

  db = await openDB('debter-offline', 1, {
    upgrade(database) {
      const txStore = database.createObjectStore('pendingTransactions', { keyPath: 'id' });
      txStore.createIndex('by-synced', 'synced');

      database.createObjectStore('cachedCustomers', { keyPath: 'id' });
      database.createObjectStore('cachedDashboard', { keyPath: 'id' });
    },
  });

  return db;
}

// Pending transactions (offline queue)
export async function addPendingTransaction(transaction: {
  customer_id: string;
  type: 'debt' | 'payment';
  amount: number;
  description?: string;
}): Promise<void> {
  const database = await getDB();
  const entry: PendingTransaction = {
    id: `pending_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    ...transaction,
    created_at: new Date().toISOString(),
    synced: false,
  };
  await database.put('pendingTransactions', entry);
}

export async function getPendingTransactions(): Promise<PendingTransaction[]> {
  const database = await getDB();
  const all = await database.getAll('pendingTransactions') as PendingTransaction[];
  return all.filter(t => !t.synced);
}

export async function markTransactionSynced(id: string): Promise<void> {
  const database = await getDB();
  const tx = await database.get('pendingTransactions', id) as PendingTransaction | undefined;
  if (tx) {
    tx.synced = true;
    await database.put('pendingTransactions', tx);
  }
}

export async function clearSyncedTransactions(): Promise<void> {
  const database = await getDB();
  const all = await database.getAll('pendingTransactions') as PendingTransaction[];
  const synced = all.filter(t => t.synced);
  const tx = database.transaction('pendingTransactions', 'readwrite');
  for (const item of synced) {
    await tx.store.delete(item.id);
  }
  await tx.done;
}

// Cached customers
export async function cacheCustomers(customers: Array<{
  id: string;
  name: string;
  phone?: string;
  total_debt: number;
  total_paid: number;
  last_transaction?: string;
}>): Promise<void> {
  const database = await getDB();
  const tx = database.transaction('cachedCustomers', 'readwrite');
  for (const customer of customers) {
    const entry: CachedCustomer = { ...customer, cached_at: Date.now() };
    await tx.store.put(entry);
  }
  await tx.done;
}

export async function getCachedCustomers(): Promise<CachedCustomer[]> {
  const database = await getDB();
  return database.getAll('cachedCustomers');
}

// Cached dashboard
export async function cacheDashboard(data: {
  total_debt: number;
  total_paid: number;
  customer_count: number;
  today_transactions?: number;
}): Promise<void> {
  const database = await getDB();
  const entry: CachedDashboardData = {
    id: 'dashboard',
    ...data,
    cached_at: Date.now(),
  };
  await database.put('cachedDashboard', entry);
}

export async function getCachedDashboard(): Promise<CachedDashboardData | undefined> {
  const database = await getDB();
  return database.get('cachedDashboard', 'dashboard');
}

// Sync pending transactions when online
export async function syncPendingTransactions(): Promise<number> {
  if (!navigator.onLine) return 0;

  const pending = await getPendingTransactions();
  let synced = 0;

  const API_BASE = import.meta.env.VITE_API_URL || '/api';

  for (const tx of pending) {
    try {
      const endpoint = tx.type === 'payment' ? '/debts/payment' : '/debts';
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `tma ${window.Telegram?.WebApp?.initData || ''}`,
        },
        body: JSON.stringify({
          customer_id: tx.customer_id,
          amount: tx.amount,
          description: tx.description,
        }),
      });

      if (response.ok) {
        await markTransactionSynced(tx.id);
        synced++;
      }
    } catch {
      break;
    }
  }

  if (synced > 0) {
    await clearSyncedTransactions();
  }

  return synced;
}

// Auto-sync when coming online
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    syncPendingTransactions();
  });
}
