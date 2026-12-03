import React, { useState, useEffect, useRef } from 'react';
import {
  Plus,
  Check,
  TrendingDown,
  TrendingUp,
  ArrowLeftRight,
  Banknote,
  QrCode,
  CreditCard,
  Upload,
  X,
  Clock,
  Calendar,
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  QUICK_AMOUNTS,
  getCategoriesForType,
} from '../constants/finance';
import {
  formatNumberInput,
  parseNumberInput,
  getLocalDateKey,
  getLocalTimeStr,
} from '../utils/formatters';
import { uploadReceiptImage } from '../services/cloudinary';

function PaymentIcon({ method, className = 'w-4 h-4' }) {
  if (method === 'Cash') return <Banknote className={className} />;
  if (method === 'QRIS') return <QrCode className={className} />;
  return <CreditCard className={className} />;
}

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function normalizeTime24(value) {
  const cleaned = String(value || '').replace(/\./g, ':').trim();
  const match = cleaned.match(/^(\d{1,2}):(\d{1,2})/);
  if (!match) return '00:00';
  const hh = String(Math.min(23, Math.max(0, Number(match[1])))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, Number(match[2])))).padStart(2, '0');
  return `${hh}:${mm}`;
}

export default function TransactionForm({
  now,
  initialTx = null,
  onSubmitTx,
  onCancel,
  onError,
}) {
  const isEdit = Boolean(initialTx);
  const [type, setType] = useState(initialTx?.type || 'keluar');
  const [amountInput, setAmountInput] = useState(
    initialTx ? formatNumberInput(initialTx.amount) : ''
  );
  const [category, setCategory] = useState(
    initialTx?.category || getCategoriesForType(initialTx?.type || 'keluar')[0]
  );
  const [note, setNote] = useState(initialTx?.note || '');
  const [paymentMethod, setPaymentMethod] = useState(initialTx?.payment_method || 'Cash');
  const [toPaymentMethod, setToPaymentMethod] = useState(
    initialTx?.to_payment_method || 'QRIS'
  );
  const [customDateEnabled, setCustomDateEnabled] = useState(isEdit);
  const [dateKey, setDateKey] = useState(initialTx?.date_key || getLocalDateKey(now));
  const [timeStr, setTimeStr] = useState(() =>
    normalizeTime24(initialTx?.time_str || getLocalTimeStr(now))
  );
  const [receiptFile, setReceiptFile] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState(initialTx?.receipt_url || '');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (initialTx) {
      setType(initialTx.type || 'keluar');
      setAmountInput(formatNumberInput(initialTx.amount));
      setCategory(
        initialTx.category || getCategoriesForType(initialTx.type || 'keluar')[0]
      );
      setNote(initialTx.note || '');
      setPaymentMethod(initialTx.payment_method || 'Cash');
      setToPaymentMethod(initialTx.to_payment_method || 'QRIS');
      setCustomDateEnabled(true);
      setDateKey(initialTx.date_key || getLocalDateKey(now));
      setTimeStr(normalizeTime24(initialTx.time_str || getLocalTimeStr(now)));
      setReceiptFile(null);
      setReceiptPreview(initialTx.receipt_url || '');
    }
  }, [initialTx]);

  const handleTypeChange = (nextType) => {
    setType(nextType);
    const validCategories = getCategoriesForType(nextType);
    if (!validCategories.includes(category)) {
      setCategory(validCategories[0]);
    }
    if (nextType === 'pindah' && toPaymentMethod === paymentMethod) {
      const alt = PAYMENT_METHODS.find((m) => m !== paymentMethod) || 'QRIS';
      setToPaymentMethod(alt);
    }
  };

  const handlePaymentMethodChange = (method) => {
    setPaymentMethod(method);
    if (type === 'pindah' && toPaymentMethod === method) {
      const alt = PAYMENT_METHODS.find((m) => m !== method) || 'QRIS';
      setToPaymentMethod(alt);
    }
  };

  const handleQuickAmount = (val) => {
    const current = parseNumberInput(amountInput);
    setAmountInput(formatNumberInput(current + val));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const clearReceipt = () => {
    setReceiptFile(null);
    setReceiptPreview('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numericAmount = parseNumberInput(amountInput);
    if (numericAmount <= 0) {
      onError?.('Masukkan nominal lebih dari Rp0');
      return;
    }

    const trimmedNote = note.trim();
    if (type !== 'pindah' && !trimmedNote) {
      onError?.('Tulis keterangan singkat transaksi');
      return;
    }

    if (type === 'pindah' && paymentMethod === toPaymentMethod) {
      onError?.('Akun asal dan tujuan tidak boleh sama');
      return;
    }

    setSubmitting(true);
    try {
      let receiptUrl = receiptPreview;
      if (receiptFile) {
        const uploaded = await uploadReceiptImage(receiptFile);
        receiptUrl = uploaded.url;
      }

      const submitDate = new Date();
      const finalDateKey = customDateEnabled ? dateKey : getLocalDateKey(submitDate);
      const finalTimeStr = customDateEnabled ? timeStr : getLocalTimeStr(submitDate);
      const finalNote =
        type === 'pindah'
          ? trimmedNote || `Pindah saldo ${paymentMethod} → ${toPaymentMethod}`
          : trimmedNote;

      const payload = {
        id: initialTx?.id || `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        amount: numericAmount,
        category: type === 'pindah' ? 'Pindah Saldo' : category,
        note: finalNote,
        payment_method: paymentMethod,
        to_payment_method: type === 'pindah' ? toPaymentMethod : '',
        date_key: finalDateKey,
        time_str: finalTimeStr,
        receipt_url: receiptUrl || '',
        recurring_id: initialTx?.recurring_id || '',
        created_at: initialTx?.created_at || submitDate.toISOString(),
      };

      const saved = await onSubmitTx(payload);

      if (saved !== false && !isEdit) {
        setAmountInput('');
        setNote('');
        clearReceipt();
        if (customDateEnabled) {
          setCustomDateEnabled(false);
          setDateKey(getLocalDateKey(new Date()));
          setTimeStr(getLocalTimeStr(new Date()));
        }
      }
    } catch (err) {
      onError?.(err.message || 'Gagal menyimpan catatan');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = getCategoriesForType(type);

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Tipe Transaksi */}
      <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
        <button
          type="button"
          onClick={() => handleTypeChange('keluar')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
            type === 'keluar'
              ? 'bg-rose-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
          }`}
        >
          <TrendingDown className="w-3.5 h-3.5" />
          Keluar
        </button>
        <button
          type="button"
          onClick={() => handleTypeChange('masuk')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
            type === 'masuk'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" />
          Masuk
        </button>
        <button
          type="button"
          onClick={() => handleTypeChange('pindah')}
          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition ${
            type === 'pindah'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
          }`}
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          Pindah
        </button>
      </div>

      {/* Input Nominal */}
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
          Nominal (Rp)
        </label>
        <div className="relative">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-slate-400">
            Rp
          </span>
          <input
            type="text"
            inputMode="numeric"
            value={amountInput}
            onChange={(e) => setAmountInput(formatNumberInput(e.target.value))}
            placeholder="0"
            className="w-full pl-11 pr-4 py-2.5 text-lg font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5 mt-2">
          {QUICK_AMOUNTS.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => handleQuickAmount(amt)}
              className="px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-slate-700 dark:text-slate-300 transition"
            >
              +{amt / 1000}rb
            </button>
          ))}
          {amountInput && (
            <button
              type="button"
              onClick={() => setAmountInput('')}
              className="px-2.5 py-1 text-xs font-medium rounded-lg bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-300"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Kategori (kecuali pindah saldo) */}
      {type !== 'pindah' && (
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Kategori
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Keterangan */}
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
          {type === 'pindah' ? 'Catatan (Opsional)' : 'Keterangan / Dipakai Untuk Apa'}
        </label>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            type === 'keluar'
              ? 'Contoh: Beli kopi & nasi goreng'
              : type === 'masuk'
              ? 'Contoh: Transfer proyek freelance'
              : 'Contoh: Tarik tunai ATM / Top-up GoPay'
          }
          className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
        />
      </div>

      {/* Metode Pembayaran / Kantong Dana */}
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
          {type === 'pindah' ? 'Dari Akun / Kantong' : 'Metode Pembayaran'}
        </label>
        <div className="grid grid-cols-3 gap-2">
          {PAYMENT_METHODS.map((method) => (
            <button
              key={method}
              type="button"
              onClick={() => handlePaymentMethodChange(method)}
              className={`py-2 px-2 rounded-xl text-xs font-semibold border transition flex flex-col items-center gap-1 ${
                paymentMethod === method
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <PaymentIcon method={method} />
              <span>{method}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Akun Tujuan jika Pindah Saldo */}
      {type === 'pindah' && (
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
            Ke Akun / Kantong Tujuan
          </label>
          <div className="grid grid-cols-3 gap-2">
            {PAYMENT_METHODS.map((method) => {
              const disabled = method === paymentMethod;
              return (
                <button
                  key={method}
                  type="button"
                  disabled={disabled}
                  onClick={() => setToPaymentMethod(method)}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold border transition flex flex-col items-center gap-1 ${
                    disabled
                      ? 'opacity-40 cursor-not-allowed border-slate-200 dark:border-slate-800 text-slate-400'
                      : toPaymentMethod === method
                      ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <PaymentIcon method={method} />
                  <span>{method}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Upload Struk */}
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
          Foto Struk / Bukti Transfer (Opsional)
        </label>
        {receiptPreview ? (
          <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
            <img src={receiptPreview} alt="Preview struk" className="w-full h-28 object-cover" />
            <button
              type="button"
              onClick={clearReceipt}
              className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/70 text-white hover:bg-rose-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <label className="flex items-center justify-center gap-2 w-full py-2.5 px-3 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:border-emerald-500 transition text-xs text-slate-500 dark:text-slate-400">
            <Upload className="w-4 h-4" />
            <span>Pilih Foto Struk (Cloudinary)</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        )}
      </div>

      {/* Waktu & Tanggal (Otomatis atau Manual Backdate) */}
      <div className="space-y-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 rounded-xl border border-slate-200/70 dark:border-slate-700/60">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <Clock className="w-3.5 h-3.5 text-emerald-500" />
            {customDateEnabled ? 'Tanggal & jam manual:' : 'Waktu otomatis:'}
          </span>
          <div className="flex items-center gap-2">
            {!customDateEnabled && (
              <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                {getLocalTimeStr(now)} WIB
              </span>
            )}
            {!isEdit && (
              <button
                type="button"
                onClick={() => {
                  if (!customDateEnabled) {
                    setDateKey(getLocalDateKey(now));
                    setTimeStr(getLocalTimeStr(now));
                  }
                  setCustomDateEnabled((prev) => !prev);
                }}
                className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
              >
                <Calendar className="w-3 h-3" />
                {customDateEnabled ? 'Pakai Otomatis' : 'Ubah Tanggal'}
              </button>
            )}
          </div>
        </div>

        {customDateEnabled && (
          <div className="grid grid-cols-2 gap-2 pt-1">
            <input
              type="date"
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
              required
            />
            <div className="flex items-center justify-between px-2.5 py-1.5 text-xs font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-0.5">
                <select
                  aria-label="Jam (24 jam)"
                  value={normalizeTime24(timeStr).split(':')[0]}
                  onChange={(e) => {
                    const [, mm] = normalizeTime24(timeStr).split(':');
                    setTimeStr(`${e.target.value}:${mm}`);
                  }}
                  className="bg-transparent outline-none cursor-pointer"
                >
                  {HOURS_24.map((h) => (
                    <option key={h} value={h} className="bg-white dark:bg-slate-900">
                      {h}
                    </option>
                  ))}
                </select>
                <span>:</span>
                <select
                  aria-label="Menit"
                  value={normalizeTime24(timeStr).split(':')[1]}
                  onChange={(e) => {
                    const [hh] = normalizeTime24(timeStr).split(':');
                    setTimeStr(`${hh}:${e.target.value}`);
                  }}
                  className="bg-transparent outline-none cursor-pointer"
                >
                  {MINUTES_60.map((m) => (
                    <option key={m} value={m} className="bg-white dark:bg-slate-900">
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-[11px] font-sans font-semibold text-slate-500 dark:text-slate-400">
                WIB
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Submit & Cancel */}
      <div className={isEdit ? 'flex gap-2' : ''}>
        {isEdit && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl font-semibold text-sm border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            Batal
          </button>
        )}
        <button
          type="submit"
          disabled={submitting}
          className={`${isEdit ? 'flex-1' : 'w-full'} py-3 rounded-xl font-semibold text-sm text-white shadow-sm transition flex items-center justify-center gap-2 ${
            type === 'keluar'
              ? 'bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400'
              : type === 'masuk'
              ? 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400'
              : 'bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400'
          }`}
        >
          {isEdit ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {submitting
            ? 'Menyimpan...'
            : isEdit
            ? 'Simpan Perubahan'
            : type === 'keluar'
            ? 'Simpan Uang Keluar'
            : type === 'masuk'
            ? 'Simpan Uang Masuk'
            : 'Simpan Pindah Saldo'}
        </button>
      </div>
    </form>
  );
}
