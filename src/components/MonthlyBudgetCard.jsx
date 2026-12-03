import React, { useState, useEffect, useMemo } from 'react';
import {
  PiggyBank,
  Pencil,
  Trash2,
  Check,
  X,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import {
  formatRupiah,
  formatNumberInput,
  parseNumberInput,
  formatMonthYear,
  getLocalDateKey,
} from '../utils/formatters';

const BUDGET_QUICK_AMOUNTS = [500000, 1000000, 3000000, 5000000];

export default function MonthlyBudgetCard({
  monthKey,
  budgetAmount = 0,
  totalIncome = 0,
  totalExpense = 0,
  onSaveBudget,
  onDeleteBudget,
  compact = false,
  onOpenRekap,
  now = new Date(),
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [saving, setSaving] = useState(false);

  const hasBudget = budgetAmount > 0;
  const effectiveBudget = budgetAmount + totalIncome;
  const remaining = effectiveBudget - totalExpense;
  const isOverBudget = hasBudget && remaining < 0;
  const usedPercent =
    hasBudget && effectiveBudget > 0 ? Math.round((totalExpense / effectiveBudget) * 100) : 0;
  const barWidthPercent =
    hasBudget && effectiveBudget > 0
      ? Math.min(100, Math.max(0, (totalExpense / effectiveBudget) * 100))
      : 0;
  const isNearLimit = hasBudget && !isOverBudget && usedPercent >= 80;

  // Hitung sisa hari & estimasi limit harian pada bulan berjalan
  const dailyAllowanceInfo = useMemo(() => {
    if (!hasBudget) return null;
    const currentMonthKey = getLocalDateKey(now).slice(0, 7);
    const [year, month] = monthKey.split('-').map(Number);
    const daysInMonth = new Date(year, month, 0).getDate();

    if (isOverBudget) {
      return `Melebihi budget ${formatRupiah(Math.abs(remaining))}`;
    }

    if (monthKey === currentMonthKey) {
      const daysLeft = Math.max(1, daysInMonth - now.getDate() + 1);
      const perDay = Math.floor(remaining / daysLeft);
      return `Sisa ${daysLeft} hari • maks ${formatRupiah(perDay)}/hari`;
    }

    const avgPerDay = Math.round(totalExpense / daysInMonth);
    return `Rata-rata pengeluaran ${formatRupiah(avgPerDay)}/hari`;
  }, [hasBudget, monthKey, now, isOverBudget, remaining, totalExpense]);

  useEffect(() => {
    setIsEditing(false);
    setBudgetInput(budgetAmount > 0 ? formatNumberInput(budgetAmount) : '');
  }, [monthKey, budgetAmount]);

  const handleOpenEdit = () => {
    setBudgetInput(budgetAmount > 0 ? formatNumberInput(budgetAmount) : '');
    setIsEditing(true);
  };

  const handleQuickAdd = (val) => {
    const current = parseNumberInput(budgetInput);
    setBudgetInput(formatNumberInput(current + val));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numeric = parseNumberInput(budgetInput);
    if (numeric <= 0) return;

    setSaving(true);
    try {
      await onSaveBudget(monthKey, numeric);
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const monthLabel = formatMonthYear(monthKey);

  const statusBadge = isOverBudget ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
      <AlertTriangle className="w-3.5 h-3.5" />
      Minus
    </span>
  ) : isNearLimit ? (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
      <AlertTriangle className="w-3.5 h-3.5" />
      Hampir Habis
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
      <CheckCircle2 className="w-3.5 h-3.5" />
      Aman
    </span>
  );

  const progressBarColor = isOverBudget
    ? 'bg-rose-600'
    : isNearLimit
    ? 'bg-amber-500'
    : 'bg-emerald-600';

  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 ${
        compact ? 'p-4 space-y-2.5' : 'p-5 space-y-4'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <PiggyBank className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-sm">Budget Bulanan ({monthLabel})</h3>
            {!compact && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Budget awal + uang masuk dikurangi total pengeluaran 1 bulan
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {hasBudget && !isEditing && statusBadge}
          {hasBudget && !isEditing && (
            <button
              type="button"
              onClick={handleOpenEdit}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <Pencil className="w-3 h-3" />
              Ubah
            </button>
          )}
          {hasBudget && !isEditing && onDeleteBudget && !compact && (
            <button
              type="button"
              onClick={() => onDeleteBudget(monthKey)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30 transition"
              title="Hapus Budget"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Form Input / Edit Budget */}
      {(!hasBudget || isEditing) && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-700/80"
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Target Budget Pengeluaran Bulan {monthLabel}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-sm text-slate-400">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(formatNumberInput(e.target.value))}
                  placeholder="Contoh: 3.000.000"
                  className="w-full pl-10 pr-4 py-2 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={saving || parseNumberInput(budgetInput) <= 0}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white transition"
                >
                  <Check className="w-4 h-4" />
                  {saving ? 'Menyimpan...' : 'Simpan Budget'}
                </button>
                {isEditing && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  >
                    <X className="w-4 h-4" />
                    Batal
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {BUDGET_QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => handleQuickAdd(amt)}
                className="px-2.5 py-1 text-xs font-medium rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-slate-700 dark:text-slate-300 transition"
              >
                +{amt >= 1000000 ? `${amt / 1000000}jt` : `${amt / 1000}rb`}
              </button>
            ))}
            {budgetInput && (
              <button
                type="button"
                onClick={() => setBudgetInput('')}
                className="px-2.5 py-1 text-xs font-medium rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-300"
              >
                Reset
              </button>
            )}
          </div>
        </form>
      )}

      {/* Compact View (Tab Hari Ini) */}
      {hasBudget && !isEditing && compact && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
            <span className="text-slate-600 dark:text-slate-300">
              Terpakai{' '}
              <strong className="text-rose-600 dark:text-rose-400">
                {formatRupiah(totalExpense)}
              </strong>{' '}
              dari{' '}
              <strong className="text-slate-900 dark:text-white">
                {formatRupiah(effectiveBudget)}
              </strong>
              {totalIncome > 0 && (
                <span className="text-slate-500 dark:text-slate-400">
                  {' '}
                  (Awal {formatRupiah(budgetAmount)} + Masuk{' '}
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    {formatRupiah(totalIncome)}
                  </span>
                  )
                </span>
              )}
            </span>
            <span
              className={`font-bold text-sm ${
                isOverBudget
                  ? 'text-rose-600 dark:text-rose-400'
                  : isNearLimit
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
            >
              {isOverBudget
                ? `Minus -${formatRupiah(Math.abs(remaining))}`
                : `Sisa ${formatRupiah(remaining)}`}
            </span>
          </div>

          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
              style={{ width: `${barWidthPercent}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {usedPercent}% terpakai •{' '}
              <span
                className={
                  isOverBudget
                    ? 'text-rose-600 dark:text-rose-400 font-medium'
                    : 'text-slate-600 dark:text-slate-300 font-medium'
                }
              >
                {dailyAllowanceInfo}
              </span>
            </span>
            {onOpenRekap && (
              <button
                type="button"
                onClick={onOpenRekap}
                className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
              >
                Rekap Bulanan
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Detailed View (Tab Rekap Bulanan) */}
      {hasBudget && !isEditing && !compact && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">Budget Awal</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {formatRupiah(budgetAmount)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Uang Masuk (+Budget)
              </p>
              <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                +{formatRupiah(totalIncome)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total Pengeluaran (1 Bulan)
              </p>
              <p className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                {formatRupiah(totalExpense)}
              </p>
            </div>
            <div
              className={`p-3.5 rounded-xl border ${
                isOverBudget
                  ? 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60'
                  : isNearLimit
                  ? 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60'
                  : 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60'
              }`}
            >
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {isOverBudget ? 'Minus (Over Budget)' : 'Sisa Budget'}
              </p>
              <p
                className={`text-lg font-bold mt-0.5 ${
                  isOverBudget
                    ? 'text-rose-600 dark:text-rose-400'
                    : isNearLimit
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {isOverBudget
                  ? `-${formatRupiah(Math.abs(remaining))}`
                  : formatRupiah(remaining)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400">
                Penggunaan budget:{' '}
                <strong className="text-slate-700 dark:text-slate-200">{usedPercent}%</strong>
              </span>
              <span
                className={`font-semibold ${
                  isOverBudget
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {dailyAllowanceInfo}
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${progressBarColor}`}
                style={{ width: `${barWidthPercent}%` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
