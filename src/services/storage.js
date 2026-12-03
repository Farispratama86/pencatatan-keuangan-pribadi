import { getLocalDateKey } from '../utils/formatters';

const OWNER_KEYS = {
  transactions: 'catatuang_transactions_v1',
  budgets: 'catatuang_budgets_v1',
  recurring: 'catatuang_recurring_v1',
  syncQueue: 'catatuang_sync_queue_v1',
};

const DEMO_KEYS = {
  transactions: 'catatuang_demo_transactions_v1',
  budgets: 'catatuang_demo_budgets_v1',
  recurring: 'catatuang_demo_recurring_v1',
};

let currentMode = 'owner'; // 'owner' | 'demo'
let allowCloudRequests = true;

export function setStorageMode({ demoMode, cloudAccess }) {
  currentMode = demoMode ? 'demo' : 'owner';
  allowCloudRequests = Boolean(cloudAccess);
}

export function isDemoStorageMode() {
  return currentMode === 'demo';
}

function getActiveKeys() {
  return currentMode === 'demo' ? DEMO_KEYS : OWNER_KEYS;
}

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function normalizeTransaction(tx) {
  return {
    ...tx,
    amount: Number(tx.amount) || 0,
    category: tx.category || (tx.type === 'pindah' ? 'Pindah Saldo' : 'Lainnya'),
    to_payment_method: tx.to_payment_method || '',
    receipt_url: tx.receipt_url || '',
    recurring_id: tx.recurring_id || '',
  };
}

function sortTransactions(items) {
  return [...items].sort((a, b) => {
    const dateCompare = String(b.date_key || '').localeCompare(String(a.date_key || ''));
    if (dateCompare !== 0) return dateCompare;
    const timeCompare = String(b.time_str || '').localeCompare(String(a.time_str || ''));
    if (timeCompare !== 0) return timeCompare;
    return String(b.created_at || '').localeCompare(String(a.created_at || ''));
  });
}

function readLocalTransactions() {
  const { transactions } = getActiveKeys();
  const list = readJson(transactions, []);
  return Array.isArray(list) ? sortTransactions(list.map(normalizeTransaction)) : [];
}

function writeLocalTransactions(items) {
  const { transactions } = getActiveKeys();
  const normalized = sortTransactions(items.map(normalizeTransaction));
  writeJson(transactions, normalized);
  return normalized;
}

function readLocalBudgets() {
  const { budgets } = getActiveKeys();
  const obj = readJson(budgets, {});
  return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
}

function writeLocalBudgets(budgetsObj) {
  const { budgets } = getActiveKeys();
  writeJson(budgets, budgetsObj);
}

function readSyncQueue() {
  if (currentMode === 'demo') return [];
  const queue = readJson(OWNER_KEYS.syncQueue, []);
  return Array.isArray(queue) ? queue : [];
}

function writeSyncQueue(queue) {
  if (currentMode === 'demo') return;
  writeJson(OWNER_KEYS.syncQueue, queue);
}

function enqueueSync(op) {
  if (currentMode === 'demo') return;
  const queue = readSyncQueue();
  const filtered = queue.filter((item) => {
    if (op.entity === 'tx' && item.entity === 'tx' && item.targetId === op.targetId) {
      if (item.action === 'create' && op.action === 'delete') return false;
      if (item.action === 'create' && op.action === 'update') return true;
      return false;
    }
    if (op.entity === 'budget' && item.entity === 'budget' && item.targetId === op.targetId) {
      return false;
    }
    return true;
  });

  const createdOffline = queue.find(
    (item) => item.entity === 'tx' && item.targetId === op.targetId && item.action === 'create'
  );
  if (op.entity === 'tx' && op.action === 'delete' && createdOffline) {
    writeSyncQueue(filtered);
    return;
  }
  if (op.entity === 'tx' && op.action === 'update' && createdOffline) {
    const merged = queue.map((item) =>
      item.entity === 'tx' && item.targetId === op.targetId && item.action === 'create'
        ? { ...item, payload: op.payload }
        : item
    );
    writeSyncQueue(merged);
    return;
  }

  writeSyncQueue([...filtered, { ...op, queuedAt: Date.now() }]);
}

async function executeSyncOperation(op) {
  if (op.entity === 'tx') {
    if (op.action === 'create') {
      const res = await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(op.payload),
      });
      return res.ok;
    }
    if (op.action === 'update') {
      const res = await fetch('/api/transactions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(op.payload),
      });
      return res.ok;
    }
    if (op.action === 'delete') {
      const res = await fetch(`/api/transactions?id=${encodeURIComponent(op.targetId)}`, {
        method: 'DELETE',
      });
      return res.ok;
    }
  }

  if (op.entity === 'budget') {
    if (op.action === 'save') {
      const res = await fetch('/api/budgets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(op.payload),
      });
      return res.ok;
    }
    if (op.action === 'delete') {
      const res = await fetch(`/api/budgets?month_key=${encodeURIComponent(op.targetId)}`, {
        method: 'DELETE',
      });
      return res.ok;
    }
  }

  return false;
}

export async function fetchAuthStatus() {
  try {
    const res = await fetch('/api/auth');
    if (!res.ok) throw new Error('Auth API unavailable');
    const data = await res.json();
    return {
      apiAvailable: true,
      cloudConfigured: Boolean(data.cloudConfigured),
      pinRequired: Boolean(data.pinRequired),
      authenticated: Boolean(data.authenticated),
    };
  } catch {
    return {
      apiAvailable: false,
      cloudConfigured: false,
      pinRequired: false,
      authenticated: false,
    };
  }
}

export async function loginOwnerPin(pin) {
  const res = await fetch('/api/auth', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'PIN / Password pemilik salah.');
  }
  return {
    apiAvailable: true,
    cloudConfigured: Boolean(data.cloudConfigured),
    pinRequired: Boolean(data.pinRequired),
    authenticated: Boolean(data.authenticated),
  };
}

export async function logoutOwnerSession() {
  try {
    const res = await fetch('/api/auth', { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    return {
      apiAvailable: true,
      cloudConfigured: Boolean(data.cloudConfigured),
      pinRequired: Boolean(data.pinRequired),
      authenticated: false,
    };
  } catch {
    return {
      apiAvailable: false,
      cloudConfigured: false,
      pinRequired: false,
      authenticated: false,
    };
  }
}

export function getPendingSyncCount() {
  return readSyncQueue().length;
}

export async function flushSyncQueue() {
  if (!allowCloudRequests || currentMode === 'demo') {
    return { synced: false, remaining: readSyncQueue().length };
  }

  const queue = readSyncQueue();
  if (queue.length === 0) return { synced: true, remaining: 0 };

  const remaining = [];
  for (let i = 0; i < queue.length; i += 1) {
    const op = queue[i];
    try {
      const ok = await executeSyncOperation(op);
      if (!ok) {
        remaining.push(...queue.slice(i));
        break;
      }
    } catch {
      remaining.push(...queue.slice(i));
      break;
    }
  }

  writeSyncQueue(remaining);
  return { synced: remaining.length === 0, remaining: remaining.length };
}

export async function fetchTransactions() {
  const localData = readLocalTransactions();

  if (!allowCloudRequests || currentMode === 'demo') {
    return { data: localData, synced: false, pendingCount: getPendingSyncCount() };
  }

  await flushSyncQueue();
  const pendingCount = getPendingSyncCount();
  const refreshedLocal = readLocalTransactions();

  if (pendingCount > 0) {
    return { data: refreshedLocal, synced: false, pendingCount };
  }

  try {
    const res = await fetch('/api/transactions');
    if (!res.ok) throw new Error('API TiDB tidak tersedia');
    const data = await res.json();
    if (Array.isArray(data)) {
      const normalized = writeLocalTransactions(data);
      return { data: normalized, synced: true, pendingCount: 0 };
    }
    return { data: refreshedLocal, synced: false, pendingCount };
  } catch {
    return { data: refreshedLocal, synced: false, pendingCount };
  }
}

export async function createTransaction(tx) {
  const normalizedTx = normalizeTransaction(tx);
  const updated = writeLocalTransactions([normalizedTx, ...readLocalTransactions()]);

  if (!allowCloudRequests || currentMode === 'demo') {
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }

  try {
    const res = await fetch('/api/transactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalizedTx),
    });

    if (!res.ok) throw new Error('Sync failed');
    return { data: updated, synced: getPendingSyncCount() === 0, pendingCount: getPendingSyncCount() };
  } catch {
    enqueueSync({
      entity: 'tx',
      action: 'create',
      targetId: normalizedTx.id,
      payload: normalizedTx,
    });
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }
}

export async function updateTransaction(tx) {
  const normalizedTx = normalizeTransaction(tx);
  const current = readLocalTransactions();
  const updatedList = current.map((item) => (item.id === normalizedTx.id ? normalizedTx : item));
  const updated = writeLocalTransactions(updatedList);

  if (!allowCloudRequests || currentMode === 'demo') {
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }

  try {
    const res = await fetch('/api/transactions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalizedTx),
    });

    if (!res.ok) throw new Error('Sync failed');
    return { data: updated, synced: getPendingSyncCount() === 0, pendingCount: getPendingSyncCount() };
  } catch {
    enqueueSync({
      entity: 'tx',
      action: 'update',
      targetId: normalizedTx.id,
      payload: normalizedTx,
    });
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }
}

export async function removeTransaction(id) {
  const updated = writeLocalTransactions(readLocalTransactions().filter((item) => item.id !== id));

  if (!allowCloudRequests || currentMode === 'demo') {
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }

  try {
    const res = await fetch(`/api/transactions?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });

    if (!res.ok) throw new Error('Sync failed');
    return { data: updated, synced: getPendingSyncCount() === 0, pendingCount: getPendingSyncCount() };
  } catch {
    enqueueSync({
      entity: 'tx',
      action: 'delete',
      targetId: id,
    });
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }
}

export async function fetchBudgets() {
  const localBudgets = readLocalBudgets();

  if (!allowCloudRequests || currentMode === 'demo') {
    return { data: localBudgets, synced: false, pendingCount: getPendingSyncCount() };
  }

  const pendingCount = getPendingSyncCount();
  if (pendingCount > 0) {
    return { data: localBudgets, synced: false, pendingCount };
  }

  try {
    const res = await fetch('/api/budgets');
    if (!res.ok) throw new Error('API Budget TiDB tidak tersedia');
    const rows = await res.json();
    if (Array.isArray(rows)) {
      const budgetMap = {};
      rows.forEach((row) => {
        if (row.month_key) {
          budgetMap[row.month_key] = Number(row.budget_amount) || 0;
        }
      });
      writeLocalBudgets(budgetMap);
      return { data: budgetMap, synced: true, pendingCount: 0 };
    }
    return { data: localBudgets, synced: false, pendingCount };
  } catch {
    return { data: localBudgets, synced: false, pendingCount };
  }
}

export async function saveMonthlyBudget(monthKey, amount) {
  const updated = {
    ...readLocalBudgets(),
    [monthKey]: amount,
  };
  writeLocalBudgets(updated);

  if (!allowCloudRequests || currentMode === 'demo') {
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }

  try {
    const res = await fetch('/api/budgets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ month_key: monthKey, budget_amount: amount }),
    });

    if (!res.ok) throw new Error('Sync failed');
    return { data: updated, synced: getPendingSyncCount() === 0, pendingCount: getPendingSyncCount() };
  } catch {
    enqueueSync({
      entity: 'budget',
      action: 'save',
      targetId: monthKey,
      payload: { month_key: monthKey, budget_amount: amount },
    });
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }
}

export async function removeMonthlyBudget(monthKey) {
  const updated = { ...readLocalBudgets() };
  delete updated[monthKey];
  writeLocalBudgets(updated);

  if (!allowCloudRequests || currentMode === 'demo') {
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }

  try {
    const res = await fetch(`/api/budgets?month_key=${encodeURIComponent(monthKey)}`, {
      method: 'DELETE',
    });

    if (!res.ok) throw new Error('Sync failed');
    return { data: updated, synced: getPendingSyncCount() === 0, pendingCount: getPendingSyncCount() };
  } catch {
    enqueueSync({
      entity: 'budget',
      action: 'delete',
      targetId: monthKey,
    });
    return { data: updated, synced: false, pendingCount: getPendingSyncCount() };
  }
}

export function getRecurringTemplates() {
  const { recurring } = getActiveKeys();
  const list = readJson(recurring, []);
  return Array.isArray(list) ? list : [];
}

export function saveRecurringTemplates(templates) {
  const { recurring } = getActiveKeys();
  writeJson(recurring, templates);
  return templates;
}

export function seedDemoSampleData() {
  const now = new Date();
  const todayKey = getLocalDateKey(now);
  const monthKey = todayKey.slice(0, 7);
  const day = now.getDate();
  const prevDay = `${monthKey}-${String(Math.max(1, day - 1)).padStart(2, '0')}`;
  const twoDaysAgo = `${monthKey}-${String(Math.max(1, day - 2)).padStart(2, '0')}`;

  const sampleTxs = [
    {
      id: 'demo_tx_1',
      type: 'masuk',
      amount: 3500000,
      category: 'Gaji & Bonus',
      note: 'Gaji Bulanan (Contoh Demo)',
      payment_method: 'Transfer Bank',
      to_payment_method: '',
      date_key: twoDaysAgo,
      time_str: '09:00',
      receipt_url: '',
      recurring_id: '',
      created_at: new Date(now.getTime() - 172800000).toISOString(),
    },
    {
      id: 'demo_tx_2',
      type: 'pindah',
      amount: 500000,
      category: 'Pindah Saldo',
      note: 'Tarik Tunai ATM',
      payment_method: 'Transfer Bank',
      to_payment_method: 'Cash',
      date_key: prevDay,
      time_str: '13:15',
      receipt_url: '',
      recurring_id: '',
      created_at: new Date(now.getTime() - 86400000).toISOString(),
    },
    {
      id: 'demo_tx_3',
      type: 'keluar',
      amount: 45000,
      category: 'Makan & Minum',
      note: 'Makan Siang & Kopi',
      payment_method: 'QRIS',
      to_payment_method: '',
      date_key: todayKey,
      time_str: '12:20',
      receipt_url: '',
      recurring_id: '',
      created_at: now.toISOString(),
    },
    {
      id: 'demo_tx_4',
      type: 'keluar',
      amount: 24000,
      category: 'Transport & Bensin',
      note: 'Isi Bensin Motor',
      payment_method: 'Cash',
      to_payment_method: '',
      date_key: todayKey,
      time_str: '08:15',
      receipt_url: '',
      recurring_id: '',
      created_at: now.toISOString(),
    },
  ];

  const sampleBudgets = {
    [monthKey]: 1500000,
  };

  const sampleRecurring = [
    {
      id: 'demo_rec_1',
      type: 'keluar',
      note: 'Internet WiFi Rumah',
      amount: 350000,
      category: 'Tagihan & Utilitas',
      payment_method: 'Transfer Bank',
      due_day: 5,
    },
  ];

  const normalized = writeLocalTransactions(sampleTxs);
  writeLocalBudgets(sampleBudgets);
  const savedRec = saveRecurringTemplates(sampleRecurring);

  return {
    transactions: normalized,
    budgets: sampleBudgets,
    recurring: savedRec,
  };
}

export function exportAllDataPayload() {
  return {
    app: 'CatatUang',
    version: 2,
    mode: currentMode,
    exportedAt: new Date().toISOString(),
    transactions: readLocalTransactions(),
    budgets: readLocalBudgets(),
    recurring: getRecurringTemplates(),
  };
}

export async function restoreBackupPayload(payload, mode = 'merge') {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Format file backup tidak valid.');
  }

  const incomingTxs = Array.isArray(payload.transactions)
    ? payload.transactions.map(normalizeTransaction)
    : [];
  const incomingBudgets =
    payload.budgets && typeof payload.budgets === 'object' && !Array.isArray(payload.budgets)
      ? payload.budgets
      : {};
  const incomingRecurring = Array.isArray(payload.recurring) ? payload.recurring : [];

  let nextTxs;
  let nextBudgets;
  let nextRecurring;

  if (mode === 'replace') {
    nextTxs = writeLocalTransactions(incomingTxs);
    nextBudgets = { ...incomingBudgets };
    writeLocalBudgets(nextBudgets);
    nextRecurring = saveRecurringTemplates(incomingRecurring);
  } else {
    const existingMap = new Map(readLocalTransactions().map((t) => [t.id, t]));
    incomingTxs.forEach((t) => {
      if (t.id) existingMap.set(t.id, t);
    });
    nextTxs = writeLocalTransactions(Array.from(existingMap.values()));

    nextBudgets = { ...readLocalBudgets(), ...incomingBudgets };
    writeLocalBudgets(nextBudgets);

    const recMap = new Map(getRecurringTemplates().map((r) => [r.id, r]));
    incomingRecurring.forEach((r) => {
      if (r.id) recMap.set(r.id, r);
    });
    nextRecurring = saveRecurringTemplates(Array.from(recMap.values()));
  }

  if (!allowCloudRequests || currentMode === 'demo') {
    return {
      transactions: nextTxs,
      budgets: nextBudgets,
      recurring: nextRecurring,
      synced: false,
      pendingCount: getPendingSyncCount(),
    };
  }

  incomingTxs.forEach((tx) => {
    if (tx.id) {
      enqueueSync({
        entity: 'tx',
        action: 'create',
        targetId: tx.id,
        payload: tx,
      });
    }
  });
  Object.entries(incomingBudgets).forEach(([monthKey, budgetAmount]) => {
    if (monthKey && Number(budgetAmount) > 0) {
      enqueueSync({
        entity: 'budget',
        action: 'save',
        targetId: monthKey,
        payload: { month_key: monthKey, budget_amount: Number(budgetAmount) },
      });
    }
  });

  const syncResult = await flushSyncQueue();

  return {
    transactions: nextTxs,
    budgets: nextBudgets,
    recurring: nextRecurring,
    synced: syncResult.synced,
    pendingCount: syncResult.remaining,
  };
}
