import React, { useRef, useState } from 'react';
import { X, Download, Upload, RefreshCw, Database, Cloud, CloudOff } from 'lucide-react';

export default function BackupModal({
  cloudSynced,
  pendingSyncCount,
  onManualSync,
  onExportJson,
  onImportJson,
  onClose,
}) {
  const fileInputRef = useRef(null);
  const [restoreMode, setRestoreMode] = useState('merge');
  const [busy, setBusy] = useState(false);

  const handleFilePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await onImportJson(parsed, restoreMode);
    } catch (err) {
      alert(err.message || 'Gagal membaca file backup JSON.');
    } finally {
      setBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base">Backup & Sinkronisasi</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kelola cadangan data transaksi, budget, & template rutin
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

        {/* Status Sync */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {cloudSynced ? (
              <Cloud className="w-5 h-5 text-emerald-500 shrink-0" />
            ) : (
              <CloudOff className="w-5 h-5 text-amber-500 shrink-0" />
            )}
            <div>
              <p className="text-xs font-semibold">
                {cloudSynced ? 'Tersinkron ke TiDB Cloud' : 'Mode Lokal / Offline'}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {pendingSyncCount > 0
                  ? `${pendingSyncCount} perubahan lokal menunggu sinkronisasi`
                  : 'Semua data lokal aman tersimpan'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onManualSync}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 transition shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sinkronkan
          </button>
        </div>

        {/* Export JSON */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            1. Unduh Cadangan Lengkap (.json)
          </p>
          <button
            type="button"
            onClick={onExportJson}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white transition"
          >
            <Download className="w-4 h-4" />
            Ekspor Backup JSON Lengkap
          </button>
        </div>

        {/* Import / Restore JSON */}
        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            2. Pulihkan / Impor Backup (.json)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRestoreMode('merge')}
              className={`py-1.5 px-2 rounded-lg text-xs font-medium border ${
                restoreMode === 'merge'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              Gabung (Merge)
            </button>
            <button
              type="button"
              onClick={() => setRestoreMode('replace')}
              className={`py-1.5 px-2 rounded-lg text-xs font-medium border ${
                restoreMode === 'replace'
                  ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
              }`}
            >
              Timpa Lokal (Replace)
            </button>
          </div>
          <label className="flex items-center justify-center gap-2 w-full py-2.5 px-4 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl cursor-pointer hover:border-emerald-500 transition text-xs font-semibold text-slate-600 dark:text-slate-300">
            <Upload className="w-4 h-4" />
            <span>{busy ? 'Memproses...' : 'Pilih File Backup (.json)'}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFilePick}
              disabled={busy}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
