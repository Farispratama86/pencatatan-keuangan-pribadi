import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  X,
  Check,
  Trash2,
  Plus,
  Pencil,
  ArrowRight,
} from 'lucide-react';
import { formatRupiah, formatIndonesianDate, formatMonthYear } from '../utils/formatters';

export default function ConfirmActionModal({ pendingConfirm, onCancel, onConfirm }) {
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    setProcessing(false);
  }, [pendingConfirm]);

  useEffect(() => {
    if (!pendingConfirm) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !processing) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingConfirm, processing, onCancel]);

  if (!pendingConfirm) return null;

  const { kind, tx, monthKey } = pendingConfirm;
  const isDelete = kind === 'delete' || kind === 'delete-budget';
  const isUpdate = kind === 'update';
  const isCreate = kind === 'create';

  const handleConfirmClick = async () => {
    setProcessing(true);
    try {
      await onConfirm();
    } finally {
      setProcessing(false);
    }
  };

  const title = isCreate
    ? 'Verifikasi Tambah Data'
    : isUpdate
    ? 'Verifikasi Edit Data'
    : kind === 'delete-budget'
    ? 'Verifikasi Hapus Budget'
    : 'Verifikasi Hapus Data';

  const subtitle = isCreate
    ? 'Pastikan nominal, keterangan, dan metode sudah sesuai sebelum disimpan.'
    : isUpdate
    ? 'Pastikan perubahan data transaksi di bawah ini sudah benar.'
    : kind === 'delete-budget'
    ? `Budget bulan ${formatMonthYear(monthKey)} akan dihapus.`
    : 'Catatan transaksi yang dihapus tidak dapat dikembalikan.';

  const typeLabel =
    tx?.type === 'masuk'
      ? 'Uang Masuk'
      : tx?.type === 'pindah'
      ? 'Pindah Saldo'
      : 'Uang Keluar';

  const typeColorClass =
    tx?.type === 'masuk'
      ? 'text-emerald-600 dark:text-emerald-400'
      : tx?.type === 'pindah'
      ? 'text-sky-600 dark:text-sky-400'
      : 'text-rose-600 dark:text-rose-400';

  return (
    <div
      onClick={() => !processing && onCancel()}
      className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isDelete
                  ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400'
                  : isUpdate
                  ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400'
                  : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400'
              }`}
            >
              {isDelete ? (
                <AlertTriangle className="w-5 h-5" />
              ) : isUpdate ? (
                <Pencil className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">{title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Detail Ringkasan Transaksi */}
        {tx && (
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Tipe</span>
              <span className={`font-semibold ${typeColorClass}`}>{typeLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400">Nominal</span>
              <span className={`text-base font-bold ${typeColorClass}`}>
                {tx.type === 'keluar' ? '- ' : tx.type === 'masuk' ? '+ ' : ''}
                {formatRupiah(tx.amount)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Kategori</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
                {tx.category || 'Lainnya'}
              </span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Keterangan</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 text-right break-words">
                {tx.note}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Metode</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1">
                {tx.payment_method}
                {tx.type === 'pindah' && tx.to_payment_method && (
                  <>
                    <ArrowRight className="w-3 h-3" />
                    {tx.to_payment_method}
                  </>
                )}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500 dark:text-slate-400 shrink-0">Waktu</span>
              <span className="font-medium text-slate-800 dark:text-slate-200 text-right">
                {formatIndonesianDate(tx.date_key)} • {tx.time_str} WIB
              </span>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-2 pt-1">
          <button
            type="button"
            disabled={processing}
            onClick={onCancel}
            className="flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            {isCreate || isUpdate ? 'Periksa Lagi' : 'Batal'}
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={handleConfirmClick}
            className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-semibold text-white transition inline-flex items-center justify-center gap-1.5 ${
              isDelete
                ? 'bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400'
                : isUpdate
                ? 'bg-amber-600 hover:bg-amber-700 disabled:bg-amber-400'
                : 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400'
            }`}
          >
            {isDelete ? (
              <Trash2 className="w-3.5 h-3.5" />
            ) : isUpdate ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            {processing
              ? 'Memproses...'
              : isDelete
              ? 'Ya, Hapus'
              : isUpdate
              ? 'Ya, Simpan Edit'
              : 'Ya, Tambahkan'}
          </button>
        </div>
      </div>
    </div>
  );
}
