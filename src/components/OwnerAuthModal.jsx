import React, { useState } from 'react';
import {
  X,
  Lock,
  ShieldCheck,
  ShieldAlert,
  LogOut,
  Sparkles,
  KeyRound,
} from 'lucide-react';

export default function OwnerAuthModal({
  authStatus,
  isDemoMode,
  onLogin,
  onLogout,
  onSeedDemo,
  onClose,
}) {
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Masukkan PIN atau password pemilik.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await onLogin(pin);
      setPin('');
    } catch (err) {
      setError(err.message || 'PIN pemilik salah.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                authStatus.authenticated
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/40 dark:text-emerald-400'
                  : 'bg-sky-100 text-sky-600 dark:bg-sky-900/40 dark:text-sky-400'
              }`}
            >
              {authStatus.authenticated ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-base">
                {authStatus.authenticated ? 'Mode Pemilik Aktif' : 'Mode Demo & Akses Pemilik'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pemisahan data pribadi TiDB Cloud vs demo portofolio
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

        {/* Peringatan jika TiDB aktif tanpa OWNER_PIN */}
        {authStatus.apiAvailable && authStatus.cloudConfigured && !authStatus.pinRequired && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex gap-2.5 text-xs text-amber-800 dark:text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-semibold">Peringatan Keamanan Portofolio</p>
              <p className="mt-0.5 opacity-90">
                <code>DATABASE_URL</code> aktif tetapi <code>OWNER_PIN</code> belum diatur.
                Tambahkan <code>OWNER_PIN</code> di <code>.env</code> atau Environment Variables
                Vercel agar pengunjung publik tidak mengakses database pribadi Anda.
              </p>
            </div>
          </div>
        )}

        {/* Sudah Login sebagai Pemilik */}
        {authStatus.authenticated ? (
          <div className="space-y-4">
            {authStatus.cloudConfigured ? (
              <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 text-xs text-emerald-800 dark:text-emerald-200">
                <p className="font-semibold">Terhubung ke Database Pribadi (TiDB Cloud)</p>
                <p className="mt-1 opacity-90">
                  Sesi pemilik aktif. Saat ingin menampilkan website di portofolio atau selesai
                  menggunakan perangkat bersama, kunci kembali ke Mode Demo.
                </p>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-200">
                <p className="font-semibold">Login Berhasil, Tetapi DATABASE_URL Belum Aktif</p>
                <p className="mt-1 opacity-90">
                  <code>DATABASE_URL</code> di Environment Variables Vercel belum terbaca pada
                  deployment ini (masih kosong atau belum di-<strong>Redeploy</strong>). Aplikasi
                  tetap berjalan di penyimpanan lokal sampai <code>DATABASE_URL</code> aktif.
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white transition"
            >
              <LogOut className="w-4 h-4" />
              Kunci & Kembali ke Mode Demo
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-3.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-900/60 text-xs text-sky-900 dark:text-sky-200 space-y-2">
              <p className="font-semibold">
                {isDemoMode
                  ? 'Mode Demo Aktif (Aman untuk Portofolio Publik)'
                  : 'Mode Lokal (Tanpa Backend API)'}
              </p>
              <p className="opacity-90">
                Semua catatan di mode ini hanya disimpan di browser Anda (<code>localStorage</code>)
                dan terpisah sepenuhnya dari database pribadi pemilik.
              </p>
              <button
                type="button"
                onClick={onSeedDemo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Muat Data Contoh (Demo)
              </button>
            </div>

            {authStatus.apiAvailable && authStatus.pinRequired && (
              <form onSubmit={handleSubmit} className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Login Pemilik (Buka TiDB Cloud Pribadi)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Masukkan OWNER_PIN"
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
                    autoFocus
                  />
                </div>
                {error && (
                  <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white transition"
                >
                  {submitting ? 'Memverifikasi...' : 'Buka Data Pribadi'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
