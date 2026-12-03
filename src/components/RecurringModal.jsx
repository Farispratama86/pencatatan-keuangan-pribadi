import React, { useState } from 'react';
import { X, Repeat, Plus, Trash2, CheckCircle2, Play } from 'lucide-react';
import {
  PAYMENT_METHODS,
  getCategoriesForType,
} from '../constants/finance';
import {
  formatRupiah,
  formatNumberInput,
  parseNumberInput,
} from '../utils/formatters';

export default function RecurringModal({
  templates,
  transactions,
  currentMonthKey,
  onSaveTemplates,
  onRecordTemplate,
  onClose,
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [type, setType] = useState('keluar');
  const [note, setNote] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [category, setCategory] = useState('Tagihan & Utilitas');
  const [paymentMethod, setPaymentMethod] = useState('Transfer Bank');
  const [dueDay, setDueDay] = useState('1');
  const [recordingId, setRecordingId] = useState('');

  const recordedThisMonthIds = new Set(
    transactions
      .filter((tx) => tx.date_key?.startsWith(currentMonthKey) && tx.recurring_id)
      .map((tx) => tx.recurring_id)
  );

  const handleTypeChange = (nextType) => {
    setType(nextType);
    const cats = getCategoriesForType(nextType);
    if (!cats.includes(category)) {
      setCategory(cats[0]);
    }
  };

  const handleAddTemplate = (e) => {
    e.preventDefault();
    const numeric = parseNumberInput(amountInput);
    if (!note.trim() || numeric <= 0) return;

    const next = [
      ...templates,
      {
        id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type,
        note: note.trim(),
        amount: numeric,
        category,
        payment_method: paymentMethod,
        due_day: Math.min(31, Math.max(1, Number(dueDay) || 1)),
      },
    ];
    onSaveTemplates(next);
    setNote('');
    setAmountInput('');
    setShowAddForm(false);
  };

  const handleDeleteTemplate = (id) => {
    onSaveTemplates(templates.filter((t) => t.id !== id));
  };

  const handleRecord = async (tpl) => {
    setRecordingId(tpl.id);
    try {
      await onRecordTemplate(tpl);
    } finally {
      setRecordingId('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xl max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Repeat className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base">Tagihan & Transaksi Rutin</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Catat biaya tetap bulanan (kos, internet, gaji) dalam 1 klik
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {templates.length === 0 && !showAddForm ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
              Belum ada template rutin. Tambahkan misalnya Kos, WiFi, Listrik, atau Gaji Bulanan.
            </div>
          ) : (
            templates.map((tpl) => {
              const isDone = recordedThisMonthIds.has(tpl.id);
              return (
                <div
                  key={tpl.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm truncate">{tpl.note}</span>
                      {isDone && (
                        <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 font-medium">
                          <CheckCircle2 className="w-3 h-3" />
                          Bulan ini tercatat
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {tpl.category} • {tpl.payment_method} • Tgl {tpl.due_day || 1}
                    </p>
                    <p
                      className={`text-sm font-bold mt-1 ${
                        tpl.type === 'masuk'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tpl.type === 'masuk' ? '+' : '-'} {formatRupiah(tpl.amount)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={recordingId === tpl.id}
                      onClick={() => handleRecord(tpl)}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        isDone
                          ? 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      <Play className="w-3 h-3" />
                      {recordingId === tpl.id ? 'Mencatat...' : isDone ? 'Catat Lagi' : 'Catat Bulan Ini'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/30"
                      title="Hapus Template"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {showAddForm && (
            <form
              onSubmit={handleAddTemplate}
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 space-y-3"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleTypeChange('keluar')}
                  className={`py-1.5 rounded-lg text-xs font-semibold ${
                    type === 'keluar'
                      ? 'bg-rose-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Pengeluaran Rutin
                </button>
                <button
                  type="button"
                  onClick={() => handleTypeChange('masuk')}
                  className={`py-1.5 rounded-lg text-xs font-semibold ${
                    type === 'masuk'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Pemasukan Rutin
                </button>
              </div>

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Nama tagihan / rutin (mis: Kos Bulanan)"
                className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                required
              />

              <div className="grid grid-cols-2 gap-2">
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-semibold">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={amountInput}
                    onChange={(e) => setAmountInput(formatNumberInput(e.target.value))}
                    placeholder="Nominal"
                    className="w-full pl-9 pr-3 py-2 text-sm font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                    required
                  />
                </div>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={dueDay}
                  onChange={(e) => setDueDay(e.target.value)}
                  placeholder="Tgl (1-31)"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                >
                  {getCategoriesForType(type).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                >
                  Simpan Template
                </button>
              </div>
            </form>
          )}
        </div>

        {!showAddForm && (
          <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between items-center">
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition"
            >
              <Plus className="w-4 h-4" />
              Tambah Template Rutin
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700"
            >
              Tutup
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
