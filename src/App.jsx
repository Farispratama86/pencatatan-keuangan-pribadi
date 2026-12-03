import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Wallet,
  Calendar,
  CreditCard,
  Banknote,
  QrCode,
  Image as ImageIcon,
  X,
  Download,
  Search,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudOff,
  Sun,
  Moon,
  Settings,
  CheckCircle2,
  BarChart3,
  History,
  ListChecks,
  Repeat,
  Database,
  ArrowRight,
  Tag,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import {
  formatRupiah,
  getLocalDateKey,
  getLocalTimeStr,
  formatIndonesianDate,
  formatMonthYear,
} from './utils/formatters';
import { exportMonthlyExcel, exportMonthlyCSV } from './utils/exportReport';
import {
  PAYMENT_METHODS,
  ALL_CATEGORIES,
  CATEGORY_COLORS,
} from './constants/finance';
import {
  getCloudinaryConfig,
  saveCloudinaryConfig,
} from './services/cloudinary';
import {
  fetchTransactions,
  createTransaction,
  updateTransaction,
  removeTransaction,
  fetchBudgets,
  saveMonthlyBudget,
  removeMonthlyBudget,
  getRecurringTemplates,
  saveRecurringTemplates,
  getPendingSyncCount,
  flushSyncQueue,
  exportAllDataPayload,
  restoreBackupPayload,
  fetchAuthStatus,
  loginOwnerPin,
  logoutOwnerSession,
  setStorageMode,
  seedDemoSampleData,
} from './services/storage';
import MonthlyBudgetCard from './components/MonthlyBudgetCard';
import TransactionForm from './components/TransactionForm';
import RecurringModal from './components/RecurringModal';
import BackupModal from './components/BackupModal';
import OwnerAuthModal from './components/OwnerAuthModal';
import ConfirmActionModal from './components/ConfirmActionModal';

function PaymentBadge({ method, toMethod }) {
  const styles = {
    Cash: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
    QRIS: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    'Transfer Bank': 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  };
  const icons = {
    Cash: <Banknote className="w-3.5 h-3.5" />,
    QRIS: <QrCode className="w-3.5 h-3.5" />,
    'Transfer Bank': <CreditCard className="w-3.5 h-3.5" />,
  };

  if (toMethod) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300">
        {icons[method]}
        <span>{method}</span>
        <ArrowRight className="w-3 h-3" />
        <span>{toMethod}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
        styles[method] || 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
      }`}
    >
      {icons[method]}
      {method}
    </span>
  );
}

function CategoryBadge({ category }) {
  const label = category || 'Lainnya';
  const color = CATEGORY_COLORS[label] || '#94a3b8';
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('catatuang_theme') === 'dark';
  });
  const [activeTab, setActiveTab] = useState('hari-ini'); // 'hari-ini' | 'riwayat' | 'rekap'
  const [now, setNow] = useState(new Date());
  const [transactions, setTransactions] = useState([]);
  const [budgets, setBudgets] = useState({});
  const [recurringTemplates, setRecurringTemplates] = useState(getRecurringTemplates);
  const [cloudSynced, setCloudSynced] = useState(false);
  const [pendingSyncCount, setPendingSyncCount] = useState(getPendingSyncCount);
  const [authStatus, setAuthStatus] = useState({
    apiAvailable: false,
    cloudConfigured: false,
    pinRequired: false,
    authenticated: false,
  });
  const [loading, setLoading] = useState(true);

  // Mobile form & Edit modal
  const [mobileFormOpen, setMobileFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);

  // Filter states (Riwayat Harian)
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMethod, setFilterMethod] = useState('Semua');
  const [filterType, setFilterType] = useState('Semua');
  const [filterCategory, setFilterCategory] = useState('Semua');
  const [expandedDates, setExpandedDates] = useState({});

  // Filter state (Rekap Bulanan)
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  });

  // Modals & Toast
  const [previewImage, setPreviewImage] = useState(null);
  const [showCloudinaryModal, setShowCloudinaryModal] = useState(false);
  const [showRecurringModal, setShowRecurringModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState(null);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [cloudConfig, setCloudConfig] = useState(getCloudinaryConfig);
  const [toast, setToast] = useState(null);

  // Dark mode effect
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('catatuang_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('catatuang_theme', 'light');
    }
  }, [darkMode]);

  // Real-time clock (updates every second, automatically detects midnight date change)
  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const applyAuthAndLoadData = async (auth) => {
    const demoMode =
      auth.apiAvailable && (!auth.cloudConfigured || (auth.pinRequired && !auth.authenticated));
    const cloudAccess =
      auth.apiAvailable && auth.cloudConfigured && (!auth.pinRequired || auth.authenticated);

    setStorageMode({ demoMode, cloudAccess });
    setAuthStatus(auth);

    const [txResult, budgetResult] = await Promise.all([fetchTransactions(), fetchBudgets()]);
    setTransactions(txResult.data);
    setBudgets(budgetResult.data);
    setRecurringTemplates(getRecurringTemplates());
    setCloudSynced(txResult.synced && budgetResult.synced);
    setPendingSyncCount(txResult.pendingCount ?? getPendingSyncCount());
  };

  // Load initial auth status, transactions & monthly budgets
  useEffect(() => {
    let mounted = true;
    fetchAuthStatus()
      .then((auth) => {
        if (!mounted) return null;
        return applyAuthAndLoadData(auth);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const showToast = (message, variant = 'success') => {
    setToast({ message, variant });
    setTimeout(() => setToast(null), 3200);
  };

  const todayKey = getLocalDateKey(now);
  const currentMonthKey = todayKey.slice(0, 7);
  const currentTimeStr = now.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  // Cumulative balances per payment method / pocket
  const pocketBalances = useMemo(() => {
    const balances = { Cash: 0, QRIS: 0, 'Transfer Bank': 0 };
    transactions.forEach((tx) => {
      const amt = Number(tx.amount) || 0;
      if (tx.type === 'masuk') {
        if (balances[tx.payment_method] !== undefined) balances[tx.payment_method] += amt;
      } else if (tx.type === 'keluar') {
        if (balances[tx.payment_method] !== undefined) balances[tx.payment_method] -= amt;
      } else if (tx.type === 'pindah') {
        if (balances[tx.payment_method] !== undefined) balances[tx.payment_method] -= amt;
        if (tx.to_payment_method && balances[tx.to_payment_method] !== undefined) {
          balances[tx.to_payment_method] += amt;
        }
      }
    });
    const total = Object.values(balances).reduce((acc, v) => acc + v, 0);
    return { ...balances, total };
  }, [transactions]);

  // Count unpaid recurring templates for current month
  const unpaidRecurringCount = useMemo(() => {
    if (recurringTemplates.length === 0) return 0;
    const recordedIds = new Set(
      transactions
        .filter((tx) => tx.date_key?.startsWith(currentMonthKey) && tx.recurring_id)
        .map((tx) => tx.recurring_id)
    );
    return recurringTemplates.filter((tpl) => !recordedIds.has(tpl.id)).length;
  }, [recurringTemplates, transactions, currentMonthKey]);

  // Today's transactions
  const todayTransactions = useMemo(
    () => transactions.filter((tx) => tx.date_key === todayKey),
    [transactions, todayKey]
  );

  const todaySummary = useMemo(() => {
    const keluar = todayTransactions
      .filter((t) => t.type === 'keluar')
      .reduce((acc, t) => acc + Number(t.amount), 0);
    const masuk = todayTransactions
      .filter((t) => t.type === 'masuk')
      .reduce((acc, t) => acc + Number(t.amount), 0);
    return { keluar, masuk, selisih: masuk - keluar };
  }, [todayTransactions]);

  const currentMonthExpense = useMemo(
    () =>
      transactions
        .filter((tx) => tx.type === 'keluar' && tx.date_key.startsWith(currentMonthKey))
        .reduce((acc, tx) => acc + Number(tx.amount), 0),
    [transactions, currentMonthKey]
  );

  const currentMonthIncome = useMemo(
    () =>
      transactions
        .filter((tx) => tx.type === 'masuk' && tx.date_key.startsWith(currentMonthKey))
        .reduce((acc, tx) => acc + Number(tx.amount), 0),
    [transactions, currentMonthKey]
  );

  // Grouped history
  const groupedHistory = useMemo(() => {
    const filtered = transactions.filter((tx) => {
      if (
        filterMethod !== 'Semua' &&
        tx.payment_method !== filterMethod &&
        tx.to_payment_method !== filterMethod
      ) {
        return false;
      }
      if (filterType !== 'Semua' && tx.type !== filterType) return false;
      const txCategory = tx.category || (tx.type === 'pindah' ? 'Pindah Saldo' : 'Lainnya');
      if (filterCategory !== 'Semua' && txCategory !== filterCategory) return false;
      if (
        searchQuery.trim() &&
        !tx.note.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !tx.payment_method.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !txCategory.toLowerCase().includes(searchQuery.toLowerCase())
      ) {
        return false;
      }
      return true;
    });

    const groups = {};
    filtered.forEach((tx) => {
      if (!groups[tx.date_key]) {
        groups[tx.date_key] = {
          dateKey: tx.date_key,
          items: [],
          totalKeluar: 0,
          totalMasuk: 0,
        };
      }
      groups[tx.date_key].items.push(tx);
      if (tx.type === 'keluar') groups[tx.date_key].totalKeluar += Number(tx.amount);
      else if (tx.type === 'masuk') groups[tx.date_key].totalMasuk += Number(tx.amount);
    });

    return Object.values(groups).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [transactions, searchQuery, filterMethod, filterType, filterCategory]);

  // Monthly recap data
  const monthlyData = useMemo(() => {
    const monthTxs = transactions.filter((tx) => tx.date_key.startsWith(selectedMonth));
    const totalKeluar = monthTxs
      .filter((t) => t.type === 'keluar')
      .reduce((acc, t) => acc + Number(t.amount), 0);
    const totalMasuk = monthTxs
      .filter((t) => t.type === 'masuk')
      .reduce((acc, t) => acc + Number(t.amount), 0);

    const byMethod = PAYMENT_METHODS.map((method) => {
      const keluar = monthTxs
        .filter((t) => t.payment_method === method && t.type === 'keluar')
        .reduce((acc, t) => acc + Number(t.amount), 0);
      const masuk = monthTxs
        .filter((t) => t.payment_method === method && t.type === 'masuk')
        .reduce((acc, t) => acc + Number(t.amount), 0);
      return { method, keluar, masuk };
    });

    // Expense breakdown by category
    const categoryMap = {};
    monthTxs
      .filter((t) => t.type === 'keluar')
      .forEach((t) => {
        const cat = t.category || 'Lainnya';
        categoryMap[cat] = (categoryMap[cat] || 0) + Number(t.amount);
      });
    const byCategory = Object.entries(categoryMap)
      .map(([category, amount]) => ({
        category,
        amount,
        percent: totalKeluar > 0 ? Math.round((amount / totalKeluar) * 100) : 0,
        color: CATEGORY_COLORS[category] || '#94a3b8',
      }))
      .sort((a, b) => b.amount - a.amount);

    // Daily bar chart
    const [year, month] = selectedMonth.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();
    const dailyMap = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const key = `${selectedMonth}-${String(d).padStart(2, '0')}`;
      dailyMap[key] = { day: String(d), Keluar: 0, Masuk: 0 };
    }
    monthTxs.forEach((tx) => {
      if (dailyMap[tx.date_key]) {
        if (tx.type === 'keluar') dailyMap[tx.date_key].Keluar += Number(tx.amount);
        else if (tx.type === 'masuk') dailyMap[tx.date_key].Masuk += Number(tx.amount);
      }
    });

    return {
      monthTxs,
      totalKeluar,
      totalMasuk,
      selisih: totalMasuk - totalKeluar,
      byMethod,
      byCategory,
      chartData: Object.values(dailyMap),
    };
  }, [transactions, selectedMonth]);

  const executeCreateTx = async (newTx) => {
    const { data: updated, synced, pendingCount } = await createTransaction(newTx);
    setTransactions(updated);
    setCloudSynced(synced);
    setPendingSyncCount(pendingCount);
    setMobileFormOpen(false);
    const label =
      newTx.type === 'keluar'
        ? 'Pengeluaran'
        : newTx.type === 'masuk'
        ? 'Pemasukan'
        : 'Pindah saldo';
    showToast(
      `${label} dicatat (${newTx.date_key} ${newTx.time_str})${
        synced ? ' • TiDB Cloud' : ' • Lokal'
      }`
    );
  };

  const executeUpdateTx = async (updatedTx) => {
    const { data: updated, synced, pendingCount } = await updateTransaction(updatedTx);
    setTransactions(updated);
    setCloudSynced(synced);
    setPendingSyncCount(pendingCount);
    setEditingTx(null);
    showToast(`Transaksi diperbarui${synced ? ' (TiDB Cloud)' : ' (Lokal)'}`);
  };

  const executeDeleteTx = async (id) => {
    const { data: updated, synced, pendingCount } = await removeTransaction(id);
    setTransactions(updated);
    setCloudSynced(synced);
    setPendingSyncCount(pendingCount);
    showToast('Transaksi berhasil dihapus');
  };

  const executeDeleteBudget = async (monthKey) => {
    const { data, synced, pendingCount } = await removeMonthlyBudget(monthKey);
    setBudgets(data);
    setCloudSynced(synced);
    setPendingSyncCount(pendingCount);
    showToast(`Budget ${formatMonthYear(monthKey)} dihapus`);
  };

  const requestConfirm = (config) =>
    new Promise((resolve) => {
      setPendingConfirm({ ...config, resolve });
    });

  const handleCancelConfirm = () => {
    if (pendingConfirm?.resolve) pendingConfirm.resolve(false);
    setPendingConfirm(null);
  };

  const handleExecuteConfirm = async () => {
    if (!pendingConfirm) return;
    const { kind, tx, monthKey, resolve } = pendingConfirm;

    try {
      if (kind === 'create') {
        await executeCreateTx(tx);
      } else if (kind === 'update') {
        await executeUpdateTx(tx);
      } else if (kind === 'delete') {
        await executeDeleteTx(tx.id);
      } else if (kind === 'delete-budget') {
        await executeDeleteBudget(monthKey);
      }
      setPendingConfirm(null);
      resolve?.(true);
    } catch (err) {
      showToast(err.message || 'Gagal memproses tindakan', 'error');
      setPendingConfirm(null);
      resolve?.(false);
    }
  };

  const handleCreateTx = (newTx) => requestConfirm({ kind: 'create', tx: newTx });

  const handleUpdateTx = (updatedTx) => requestConfirm({ kind: 'update', tx: updatedTx });

  const handleDelete = (tx) => requestConfirm({ kind: 'delete', tx });

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      await exportMonthlyExcel({
        selectedMonth,
        monthlyData,
        budgetAmount: budgets[selectedMonth] || 0,
      });
      showToast('Laporan Excel (.xlsx) rapi berhasil diunduh!');
    } catch (err) {
      showToast(err.message || 'Gagal membuat file Excel', 'error');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportCSV = () => {
    exportMonthlyCSV({
      selectedMonth,
      monthlyData,
      budgetAmount: budgets[selectedMonth] || 0,
    });
    showToast('File CSV rapi berhasil diunduh!');
  };

  const handleSaveCloudinary = (e) => {
    e.preventDefault();
    saveCloudinaryConfig(cloudConfig);
    setShowCloudinaryModal(false);
    showToast('Konfigurasi Cloudinary disimpan!');
  };

  const handleSaveBudget = async (monthKey, amount) => {
    const { data, synced, pendingCount } = await saveMonthlyBudget(monthKey, amount);
    setBudgets(data);
    setCloudSynced(synced);
    setPendingSyncCount(pendingCount);
    showToast(
      `Budget ${formatMonthYear(monthKey)} disimpan (${synced ? 'TiDB Cloud' : 'Lokal'})`
    );
  };

  const handleDeleteBudget = (monthKey) =>
    requestConfirm({ kind: 'delete-budget', monthKey });

  const handleSaveRecurringTemplates = (nextTemplates) => {
    const saved = saveRecurringTemplates(nextTemplates);
    setRecurringTemplates(saved);
  };

  const handleRecordRecurring = async (tpl) => {
    const submitDate = new Date();
    const newTx = {
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: tpl.type,
      amount: tpl.amount,
      category: tpl.category,
      note: tpl.note,
      payment_method: tpl.payment_method,
      to_payment_method: '',
      date_key: getLocalDateKey(submitDate),
      time_str: getLocalTimeStr(submitDate),
      receipt_url: '',
      recurring_id: tpl.id,
      created_at: submitDate.toISOString(),
    };
    await handleCreateTx(newTx);
  };

  const handleManualSync = async () => {
    const flushRes = await flushSyncQueue();
    const [txRes, budgetRes] = await Promise.all([fetchTransactions(), fetchBudgets()]);
    setTransactions(txRes.data);
    setBudgets(budgetRes.data);
    const isSynced = flushRes.synced && txRes.synced && budgetRes.synced;
    setCloudSynced(isSynced);
    setPendingSyncCount(txRes.pendingCount ?? flushRes.remaining);
    if (isSynced) {
      showToast('Data berhasil disinkronkan dengan TiDB Cloud!');
    } else {
      showToast('Server TiDB belum terjangkau, data tetap aman di Lokal.', 'error');
    }
  };

  const handleExportJsonBackup = () => {
    const payload = exportAllDataPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `CatatUang_Backup_${todayKey}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Backup JSON berhasil diunduh!');
  };

  const handleImportJsonBackup = async (payload, mode) => {
    const res = await restoreBackupPayload(payload, mode);
    setTransactions(res.transactions);
    setBudgets(res.budgets);
    setRecurringTemplates(res.recurring);
    setCloudSynced(res.synced);
    setPendingSyncCount(res.pendingCount);
    setShowBackupModal(false);
    showToast(
      `Backup berhasil dipulihkan (${res.transactions.length} transaksi)${
        res.synced ? ' • Tersinkron' : ' • Lokal'
      }`
    );
  };

  const handleLoginOwner = async (pin) => {
    const auth = await loginOwnerPin(pin);
    await applyAuthAndLoadData(auth);
    setShowAuthModal(false);
    if (auth.cloudConfigured) {
      showToast('Mode Pemilik aktif — terhubung ke TiDB Cloud!');
    } else {
      showToast('Login berhasil, tetapi DATABASE_URL di server belum aktif.', 'error');
    }
  };

  const handleLogoutOwner = async () => {
    const auth = await logoutOwnerSession();
    await applyAuthAndLoadData(auth);
    setShowAuthModal(false);
    showToast('Sesi dikunci — kembali ke Mode Demo');
  };

  const handleSeedDemo = () => {
    const seeded = seedDemoSampleData();
    setTransactions(seeded.transactions);
    setBudgets(seeded.budgets);
    setRecurringTemplates(seeded.recurring);
    setShowAuthModal(false);
    showToast('Data contoh Mode Demo berhasil dimuat!');
  };

  const isDemoMode =
    authStatus.apiAvailable &&
    (!authStatus.cloudConfigured || (authStatus.pinRequired && !authStatus.authenticated));

  const toggleDateExpand = (dateKey) => {
    setExpandedDates((prev) => ({ ...prev, [dateKey]: !prev[dateKey] }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base leading-tight tracking-wide">CHESSMANN MONEY</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                {formatIndonesianDate(todayKey)} •{' '}
                <span className="font-mono text-slate-600 dark:text-slate-300">{currentTimeStr}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Status Mode Demo / Pemilik / Sinkronisasi */}
            <button
              type="button"
              onClick={() => setShowAuthModal(true)}
              title={
                isDemoMode
                  ? 'Mode Demo Portofolio — data tersimpan di browser Anda (klik untuk masuk sebagai pemilik atau muat data contoh)'
                  : cloudSynced
                  ? 'Mode Pemilik aktif — tersinkron ke TiDB Cloud (klik untuk mengunci ke Mode Demo)'
                  : 'Mode Lokal (klik untuk pengaturan akses & data contoh)'
              }
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition ${
                isDemoMode
                  ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300'
                  : cloudSynced
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
              }`}
            >
              {isDemoMode ? (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              ) : authStatus.authenticated && cloudSynced ? (
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              ) : cloudSynced ? (
                <Cloud className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <CloudOff className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {isDemoMode ? 'Mode Demo' : cloudSynced ? 'TiDB Cloud' : 'Lokal'}
              </span>
              {!isDemoMode && pendingSyncCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-600 text-white text-[10px] font-bold">
                  {pendingSyncCount}
                </span>
              )}
            </button>

            {/* Tagihan / Transaksi Rutin */}
            <button
              type="button"
              onClick={() => setShowRecurringModal(true)}
              className="relative flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Tagihan & Transaksi Rutin"
            >
              <Repeat className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden sm:inline">Rutin</span>
              {unpaidRecurringCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                  {unpaidRecurringCount}
                </span>
              )}
            </button>

            {/* Backup & Restore JSON */}
            <button
              type="button"
              onClick={() => setShowBackupModal(true)}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Backup & Restore Data JSON"
            >
              <Database className="w-3.5 h-3.5" />
              <span>Backup</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCloudinaryModal(true)}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              title="Pengaturan Cloudinary"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Cloudinary</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Ganti Tema"
            >
              {darkMode ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6 pb-24 lg:pb-8">
        {/* Left Sidebar Form (Desktop Only) */}
        <aside className="hidden lg:block lg:col-span-4">
          <div className="sticky top-24 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Plus className="w-4 h-4 text-emerald-600" />
                Catat Transaksi Cepat
              </h2>
              <button
                type="button"
                onClick={() => setShowRecurringModal(true)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                <Repeat className="w-3.5 h-3.5" />
                Rutin
              </button>
            </div>
            <TransactionForm
              now={now}
              onSubmitTx={handleCreateTx}
              onError={(msg) => showToast(msg, 'error')}
            />
          </div>
        </aside>

        {/* Right Content Area */}
        <section className="lg:col-span-8 space-y-4">
          {/* Mobile Date Banner */}
          <div className="sm:hidden flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {formatIndonesianDate(todayKey)}
            </span>
            <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
              {currentTimeStr}
            </span>
          </div>

          {/* Navigation Tabs */}
          <div className="grid grid-cols-3 gap-2 p-1 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
            <button
              onClick={() => setActiveTab('hari-ini')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeTab === 'hari-ini'
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ListChecks className="w-4 h-4" />
              <span>Hari Ini</span>
            </button>
            <button
              onClick={() => setActiveTab('riwayat')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeTab === 'riwayat'
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Riwayat Harian</span>
            </button>
            <button
              onClick={() => setActiveTab('rekap')}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeTab === 'rekap'
                  ? 'bg-slate-900 text-white dark:bg-emerald-600'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Rekap Bulanan</span>
            </button>
          </div>

          {/* TAB 1: HARI INI */}
          {activeTab === 'hari-ini' && (
            <div className="space-y-4">
              {/* Banner Mode Demo Portofolio */}
              {isDemoMode && (
                <div className="px-4 py-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-sky-900 dark:text-sky-200">
                    <strong>Mode Demo Portofolio</strong> — Data percobaan tersimpan di browser
                    Anda, terpisah dari database pribadi pemilik.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSeedDemo}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold transition"
                    >
                      <Sparkles className="w-3 h-3" />
                      Isi Data Contoh
                    </button>
                    {authStatus.pinRequired && (
                      <button
                        type="button"
                        onClick={() => setShowAuthModal(true)}
                        className="px-2.5 py-1 rounded-lg border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 font-semibold hover:bg-sky-100 dark:hover:bg-sky-900/40 transition"
                      >
                        Login Pemilik
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Uang Keluar Hari Ini
                  </p>
                  <p className="text-xl font-bold text-rose-600 dark:text-rose-400">
                    {formatRupiah(todaySummary.keluar)}
                  </p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Uang Masuk Hari Ini
                  </p>
                  <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                    {formatRupiah(todaySummary.masuk)}
                  </p>
                </div>
                <div
                  className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800"
                  title="Selisih uang masuk dikurangi uang keluar hari ini (bukan saldo dompet)"
                >
                  <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    Arus Kas Hari Ini
                  </p>
                  <p
                    className={`text-xl font-bold ${
                      todaySummary.selisih >= 0
                        ? 'text-slate-900 dark:text-white'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {todaySummary.selisih >= 0 ? '+' : ''}
                    {formatRupiah(todaySummary.selisih)}
                  </p>
                </div>
              </div>

              {/* Compact Monthly Budget Status */}
              <MonthlyBudgetCard
                monthKey={currentMonthKey}
                budgetAmount={budgets[currentMonthKey] || 0}
                totalIncome={currentMonthIncome}
                totalExpense={currentMonthExpense}
                onSaveBudget={handleSaveBudget}
                onDeleteBudget={handleDeleteBudget}
                compact
                now={now}
                onOpenRekap={() => {
                  setSelectedMonth(currentMonthKey);
                  setActiveTab('rekap');
                }}
              />

              {/* Slim Account / Pocket Balances */}
              <div className="bg-white dark:bg-slate-900 px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 dark:divide-slate-800">
                  <div className="pt-1 sm:pt-0">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Total Saldo Kantong
                    </p>
                    <p
                      className={`text-sm font-bold ${
                        pocketBalances.total >= 0
                          ? 'text-slate-900 dark:text-white'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatRupiah(pocketBalances.total)}
                    </p>
                  </div>
                  {PAYMENT_METHODS.map((method) => (
                    <div key={method} className="pt-2 sm:pt-0 sm:pl-3">
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{method}</p>
                      <p
                        className={`text-sm font-semibold ${
                          pocketBalances[method] >= 0
                            ? 'text-slate-700 dark:text-slate-200'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {formatRupiah(pocketBalances[method])}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Today Table */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm">Catatan Transaksi Hari Ini</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tabel otomatis kosong kembali saat berganti hari
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                    {todayTransactions.length} catatan
                  </span>
                </div>

                {loading ? (
                  <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    Memuat data...
                  </div>
                ) : todayTransactions.length === 0 ? (
                  <div className="p-10 text-center">
                    <Calendar className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                      Belum ada catatan untuk hari ini
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-400 mt-1">
                      Mulai catat pengeluaran, pemasukan, atau pindah saldo Anda agar tidak lupa.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-500 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                          <th className="py-3 px-4 font-semibold">Jam</th>
                          <th className="py-3 px-4 font-semibold">Keterangan & Kategori</th>
                          <th className="py-3 px-4 font-semibold">Metode</th>
                          <th className="py-3 px-4 font-semibold text-right">Nominal</th>
                          <th className="py-3 px-4 font-semibold text-center">Struk</th>
                          <th className="py-3 px-4 font-semibold text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                        {todayTransactions.map((tx) => (
                          <tr
                            key={tx.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                          >
                            <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {tx.time_str}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {tx.note}
                              </p>
                              <div className="mt-1">
                                <CategoryBadge
                                  category={
                                    tx.category ||
                                    (tx.type === 'pindah' ? 'Pindah Saldo' : 'Lainnya')
                                  }
                                />
                              </div>
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <PaymentBadge
                                method={tx.payment_method}
                                toMethod={tx.type === 'pindah' ? tx.to_payment_method : ''}
                              />
                            </td>
                            <td
                              className={`py-3 px-4 text-right font-bold whitespace-nowrap ${
                                tx.type === 'keluar'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : tx.type === 'masuk'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-sky-600 dark:text-sky-400'
                              }`}
                            >
                              {tx.type === 'keluar' ? '- ' : tx.type === 'masuk' ? '+ ' : ''}
                              {formatRupiah(tx.amount)}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {tx.receipt_url ? (
                                <button
                                  onClick={() => setPreviewImage(tx.receipt_url)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-xs font-medium"
                                >
                                  <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                                  Lihat
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">-</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  onClick={() => setEditingTx(tx)}
                                  className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-900/30 transition"
                                  title="Edit"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDelete(tx)}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-900/30 transition"
                                  title="Hapus"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: RIWAYAT HARIAN */}
          {activeTab === 'riwayat' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="relative sm:col-span-2 lg:col-span-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari catatan / kategori..."
                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                >
                  <option value="Semua">Semua Tipe</option>
                  <option value="keluar">Uang Keluar</option>
                  <option value="masuk">Uang Masuk</option>
                  <option value="pindah">Pindah Saldo</option>
                </select>
                <select
                  value={filterCategory}
                  onChange={(e) => setFilterCategory(e.target.value)}
                  className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                >
                  <option value="Semua">Semua Kategori</option>
                  {ALL_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={filterMethod}
                  onChange={(e) => setFilterMethod(e.target.value)}
                  className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                >
                  <option value="Semua">Semua Metode</option>
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              {/* Grouped Daily Cards */}
              {groupedHistory.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                  Tidak ada riwayat transaksi yang cocok.
                </div>
              ) : (
                groupedHistory.map((group) => {
                  const isExpanded = expandedDates[group.dateKey] !== false;
                  return (
                    <div
                      key={group.dateKey}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                    >
                      <button
                        onClick={() => toggleDateExpand(group.dateKey)}
                        className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                      >
                        <div className="flex items-center gap-2 text-left">
                          <Calendar className="w-4 h-4 text-emerald-600" />
                          <span className="font-bold text-sm">
                            {formatIndonesianDate(group.dateKey)}
                            {group.dateKey === todayKey && (
                              <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                                Hari Ini
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-semibold">
                          <span className="text-rose-600 dark:text-rose-400">
                            Keluar: {formatRupiah(group.totalKeluar)}
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400">
                            Masuk: {formatRupiah(group.totalMasuk)}
                          </span>
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                          {group.items.map((tx) => (
                            <div
                              key={tx.id}
                              className="px-5 py-3 flex items-center justify-between gap-3 text-sm"
                            >
                              <div className="min-w-0">
                                <p className="font-medium truncate">{tx.note}</p>
                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                                    {tx.time_str}
                                  </span>
                                  <CategoryBadge
                                    category={
                                      tx.category ||
                                      (tx.type === 'pindah' ? 'Pindah Saldo' : 'Lainnya')
                                    }
                                  />
                                  <PaymentBadge
                                    method={tx.payment_method}
                                    toMethod={tx.type === 'pindah' ? tx.to_payment_method : ''}
                                  />
                                  {tx.receipt_url && (
                                    <button
                                      onClick={() => setPreviewImage(tx.receipt_url)}
                                      className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                                    >
                                      <ImageIcon className="w-3 h-3" /> Struk
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`font-bold ${
                                    tx.type === 'keluar'
                                      ? 'text-rose-600 dark:text-rose-400'
                                      : tx.type === 'masuk'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-sky-600 dark:text-sky-400'
                                  }`}
                                >
                                  {tx.type === 'keluar' ? '- ' : tx.type === 'masuk' ? '+ ' : ''}
                                  {formatRupiah(tx.amount)}
                                </span>
                                <button
                                  onClick={() => setEditingTx(tx)}
                                  className="p-1 text-slate-400 hover:text-emerald-600"
                                  title="Edit"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDelete(tx)}
                                  className="p-1 text-slate-400 hover:text-rose-600"
                                  title="Hapus"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: REKAP BULANAN */}
          {activeTab === 'rekap' && (
            <div className="space-y-5">
              {/* Month Picker & Export */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <label className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Pilih Bulan:
                  </label>
                  <input
                    type="month"
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(e.target.value)}
                    className="px-3 py-1.5 text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleExportExcel}
                    disabled={exportingExcel || monthlyData.monthTxs.length === 0}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white transition"
                  >
                    <Download className="w-4 h-4" />
                    {exportingExcel
                      ? 'Menyiapkan Excel...'
                      : `Ekspor Excel (.xlsx) (${formatMonthYear(selectedMonth)})`}
                  </button>
                  <button
                    onClick={handleExportCSV}
                    disabled={monthlyData.monthTxs.length === 0}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition"
                    title="Ekspor format CSV (pemisah titik koma untuk Excel Indonesia)"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                </div>
              </div>

              {/* Monthly Budget Tracker (Detailed) */}
              <MonthlyBudgetCard
                monthKey={selectedMonth}
                budgetAmount={budgets[selectedMonth] || 0}
                totalIncome={monthlyData.totalMasuk}
                totalExpense={monthlyData.totalKeluar}
                onSaveBudget={handleSaveBudget}
                onDeleteBudget={handleDeleteBudget}
                now={now}
              />

              {/* Monthly KPI */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total Uang Keluar</p>
                  <p className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                    {formatRupiah(monthlyData.totalKeluar)}
                  </p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Total Uang Masuk</p>
                  <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {formatRupiah(monthlyData.totalMasuk)}
                  </p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Arus Kas Bersih</p>
                  <p
                    className={`text-xl font-bold mt-1 ${
                      monthlyData.selisih >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {monthlyData.selisih >= 0 ? '+' : ''}
                    {formatRupiah(monthlyData.selisih)}
                  </p>
                </div>
              </div>

              {/* Pengeluaran per Kategori */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-sm mb-3 flex items-center gap-2">
                  <Tag className="w-4 h-4 text-emerald-600" />
                  Rincian Pengeluaran per Kategori
                </h3>
                {monthlyData.byCategory.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Belum ada pengeluaran pada bulan {formatMonthYear(selectedMonth)}.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {monthlyData.byCategory.map((item) => (
                      <div key={item.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-200 flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: item.color }}
                            />
                            {item.category}
                          </span>
                          <span className="font-semibold text-slate-900 dark:text-white">
                            {formatRupiah(item.amount)}{' '}
                            <span className="text-slate-500 dark:text-slate-400 font-normal">
                              ({item.percent}%)
                            </span>
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${item.percent}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Breakdown Metode Pembayaran */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-sm mb-3">Rincian per Metode Pembayaran</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {monthlyData.byMethod.map((item) => (
                    <div
                      key={item.method}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800"
                    >
                      <PaymentBadge method={item.method} />
                      <div className="mt-3 space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-slate-400">Keluar:</span>
                          <span className="font-bold text-rose-600 dark:text-rose-400">
                            {formatRupiah(item.keluar)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-500 dark:text-slate-400">Masuk:</span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {formatRupiah(item.masuk)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Daily Trend Chart */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800">
                <h3 className="font-bold text-sm mb-4">
                  Grafik Harian Masuk vs Keluar ({formatMonthYear(selectedMonth)})
                </h3>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyData.chartData}>
                      <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                      <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : v)}
                      />
                      <Tooltip formatter={(val) => formatRupiah(val)} />
                      <Legend />
                      <Bar dataKey="Keluar" fill="#e11d48" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="Masuk" fill="#059669" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Mobile Floating Action Button (+) */}
      <button
        onClick={() => setMobileFormOpen(true)}
        className="lg:hidden fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg flex items-center justify-center transition active:scale-95"
        aria-label="Tambah Transaksi"
      >
        <Plus className="w-7 h-7" />
      </button>

      {/* Mobile Bottom Sheet Form Modal */}
      {mobileFormOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end">
          <div className="bg-white dark:bg-slate-900 w-full rounded-t-3xl p-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-base">Catat Transaksi Cepat</h2>
              <button
                onClick={() => setMobileFormOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 dark:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <TransactionForm
              now={now}
              onSubmitTx={handleCreateTx}
              onError={(msg) => showToast(msg, 'error')}
            />
          </div>
        </div>
      )}

      {/* Modal Edit Transaksi */}
      {editingTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base">Edit Transaksi</h3>
              <button
                onClick={() => setEditingTx(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <TransactionForm
              now={now}
              initialTx={editingTx}
              onSubmitTx={handleUpdateTx}
              onCancel={() => setEditingTx(null)}
              onError={(msg) => showToast(msg, 'error')}
            />
          </div>
        </div>
      )}

      {/* Modal Tagihan & Transaksi Rutin */}
      {showRecurringModal && (
        <RecurringModal
          templates={recurringTemplates}
          transactions={transactions}
          currentMonthKey={currentMonthKey}
          onSaveTemplates={handleSaveRecurringTemplates}
          onRecordTemplate={handleRecordRecurring}
          onClose={() => setShowRecurringModal(false)}
        />
      )}

      {/* Modal Backup & Sinkronisasi */}
      {showBackupModal && (
        <BackupModal
          cloudSynced={cloudSynced}
          pendingSyncCount={pendingSyncCount}
          onManualSync={handleManualSync}
          onExportJson={handleExportJsonBackup}
          onImportJson={handleImportJsonBackup}
          onClose={() => setShowBackupModal(false)}
        />
      )}

      {/* Modal Mode Demo & Akses Pemilik */}
      {showAuthModal && (
        <OwnerAuthModal
          authStatus={authStatus}
          isDemoMode={isDemoMode}
          onLogin={handleLoginOwner}
          onLogout={handleLogoutOwner}
          onSeedDemo={handleSeedDemo}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {/* Modal Verifikasi Tambah / Edit / Hapus */}
      <ConfirmActionModal
        pendingConfirm={pendingConfirm}
        onCancel={handleCancelConfirm}
        onConfirm={handleExecuteConfirm}
      />

      {/* Modal Preview Foto Struk */}
      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full bg-white dark:bg-slate-900 rounded-2xl overflow-hidden shadow-2xl"
          >
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute top-3 right-3 p-1.5 rounded-full bg-slate-900/70 text-white hover:bg-rose-600"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={previewImage}
              alt="Bukti Struk"
              className="w-full max-h-[80vh] object-contain"
            />
          </div>
        </div>
      )}

      {/* Modal Pengaturan Cloudinary */}
      {showCloudinaryModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base">Pengaturan Cloudinary</h3>
              <button
                onClick={() => setShowCloudinaryModal(false)}
                className="p-1 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Masukkan <strong>Cloud Name</strong> dan <strong>Unsigned Upload Preset</strong> dari
              dashboard Cloudinary agar foto struk tersimpan di cloud. Jika dikosongkan, foto tetap
              tersimpan menggunakan kompresi lokal otomatis.
            </p>
            <form onSubmit={handleSaveCloudinary} className="space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1">Cloud Name</label>
                <input
                  type="text"
                  value={cloudConfig.cloudName}
                  onChange={(e) => setCloudConfig({ ...cloudConfig, cloudName: e.target.value })}
                  placeholder="contoh: dxyz123abc"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Unsigned Upload Preset</label>
                <input
                  type="text"
                  value={cloudConfig.uploadPreset}
                  onChange={(e) =>
                    setCloudConfig({ ...cloudConfig, uploadPreset: e.target.value })
                  }
                  placeholder="contoh: catatuang_unsigned"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCloudinaryModal(false)}
                  className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Simpan Pengaturan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg text-white ${
            toast.variant === 'error' ? 'bg-rose-600' : 'bg-slate-900 dark:bg-emerald-600'
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
