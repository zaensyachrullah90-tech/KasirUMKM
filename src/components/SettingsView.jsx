import React, { useState, useEffect, useRef } from 'react';
import {
  Database, Save, RefreshCw, Gift, Percent, Ticket,
  Lock, Unlock, Eye, EyeOff, ShieldCheck,
  Download, Upload, CloudUpload, Trash2
} from 'lucide-react';
import {
  ADMIN_CODE,
  isTrue,
  extractSpreadsheetId,
  formatRibuan,
  parseRibuan,
  formatRupiah,
  getWitaDateTime
} from '../utils/storage';

function RupiahInput({ value, onChange, placeholder = '0', className = '' }) {
  const displayValue = value === '' || value === null || value === undefined
    ? ''
    : formatRibuan(value);

  const handleChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '');
    if (raw === '') {
      onChange('');
    } else {
      onChange(parseRibuan(raw));
    }
  };

  return (
    <div className={`input-3d flex items-center overflow-hidden ${className}`}>
      <span className="px-3 py-2 bg-slate-200/70 text-slate-700 font-extrabold text-xs border-r border-slate-200 select-none">
        Rp
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={displayValue}
        onChange={handleChange}
        placeholder={placeholder}
        className="w-full px-3 py-2 bg-transparent text-xs font-bold text-slate-900 focus:outline-none"
      />
    </div>
  );
}

export default function SettingsView({
  products,
  transactions,
  settings,
  actions,
  isAdmin,
  setIsAdmin
}) {
  const [adminInput, setAdminInput] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [authError, setAuthError] = useState('');

  const [formSettings, setFormSettings] = useState(() => ({ ...settings }));
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [connectingSheet, setConnectingSheet] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const fileInputRef = useRef(null);

  // Hanya sinkronkan form dari server jika Admin belum melakukan perubahan apa pun
  useEffect(() => {
    if (!hasUnsavedChanges) {
      setFormSettings({ ...settings });
    }
  }, [settings, hasUnsavedChanges]);

  const updateField = (patch) => {
    setHasUnsavedChanges(true);
    setFormSettings(prev => ({ ...prev, ...patch }));
  };

  const showToast = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 4500);
  };

  const handleUnlockAdmin = (e) => {
    e.preventDefault();
    if (adminInput.trim() === ADMIN_CODE) {
      setFormSettings({ ...settings });
      setHasUnsavedChanges(false);
      setIsAdmin(true);
      setAdminInput('');
      setAuthError('');
    } else {
      setAuthError('Kode admin salah. Silakan coba lagi.');
    }
  };

  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto mt-6">
        <div className="card-3d p-6 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-slate-800 to-slate-950 text-emerald-400 flex items-center justify-center shadow-xl border-b-4 border-slate-700">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Area Khusus Admin</h2>
            <p className="text-xs text-slate-500 mt-1">
              Masukkan kode akses admin untuk mengelola nama toko, database pusat, promo, dan kupon undian.
            </p>
          </div>

          <form onSubmit={handleUnlockAdmin} className="space-y-3 text-left">
            <div className="relative">
              <input
                type={showCode ? 'text' : 'password'}
                value={adminInput}
                onChange={(e) => {
                  setAdminInput(e.target.value);
                  if (authError) setAuthError('');
                }}
                placeholder="Masukkan kode admin..."
                className="input-3d w-full pl-3.5 pr-10 py-2.5 text-sm font-semibold"
              />
              <button
                type="button"
                onClick={() => setShowCode(!showCode)}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
              >
                {showCode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {authError && (
              <p className="text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl">
                {authError}
              </p>
            )}

            <button type="submit" className="btn-3d-emerald w-full py-3 text-xs flex items-center justify-center gap-2">
              <Unlock className="w-4 h-4" /> Buka Kunci Admin
            </button>
          </form>
        </div>
      </div>
    );
  }

  const handleSaveAllSettings = async () => {
    setSavingSettings(true);
    const ssId = extractSpreadsheetId(formSettings.spreadsheetUrl);
    const minSpendNum = Number(formSettings.couponMinSpend || 0) || 20000;
    const stepSpendNum = Number(formSettings.couponStepSpend || 0) || minSpendNum;

    const normalized = {
      ...formSettings,
      spreadsheetId: ssId,
      discountEnabled: isTrue(formSettings.discountEnabled),
      discountValue: Number(formSettings.discountValue || 0),
      discountMinSpend: Number(formSettings.discountMinSpend || 0),
      giftEnabled: isTrue(formSettings.giftEnabled),
      giftMinSpend: Number(formSettings.giftMinSpend || 0),
      couponEnabled: isTrue(formSettings.couponEnabled),
      couponMinSpend: minSpendNum,
      couponStepSpend: stepSpendNum,
      couponPerMin: Math.max(1, Number(formSettings.couponPerMin || 1)),
      couponMode: formSettings.couponMode || 'multiple',
      couponName: (formSettings.couponName || 'Kupon Undian').trim()
    };

    setFormSettings(normalized);
    await actions.saveSettings(normalized);
    setHasUnsavedChanges(false);
    setSavingSettings(false);
    showToast('Pengaturan tersimpan & langsung aktif real-time di semua device!');
  };

  const handleSwitchSpreadsheet = async () => {
    const ssId = extractSpreadsheetId(formSettings.spreadsheetUrl);
    if (!formSettings.gasUrl || !ssId) {
      showToast('Isi URL GAS dan Link Spreadsheet terlebih dahulu!');
      return;
    }
    setConnectingSheet(true);
    const updated = { ...formSettings, spreadsheetId: ssId };
    setFormSettings(updated);
    const ok = await actions.connectSpreadsheet(updated);
    setHasUnsavedChanges(false);
    setConnectingSheet(false);
    showToast(ok ? 'Database pusat terhubung untuk semua device!' : 'Gagal terhubung. Cek izin akses Spreadsheet.');
  };

  const handleDownloadBackup = () => {
    const { date, time } = getWitaDateTime();
    const backupPayload = {
      app: 'KASIR-UMKM-3D',
      exportedAt: `${date} ${time}`,
      settings: formSettings,
      products,
      transactions
    };
    const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_POS_${(formSettings.storeName || 'UMKM').replace(/\s+/g, '_')}_${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File backup database berhasil diunduh!');
  };

  const handleRestoreFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const parsed = JSON.parse(evt.target.result);
        if (!Array.isArray(parsed.products) || !Array.isArray(parsed.transactions)) {
          showToast('Format file backup tidak valid!');
          return;
        }
        if (!window.confirm(`Pulihkan ${parsed.products.length} barang & ${parsed.transactions.length} transaksi dari backup?`)) {
          return;
        }
        await actions.restoreBackup(parsed);
        if (parsed.settings) {
          setFormSettings(prev => ({ ...prev, ...parsed.settings }));
        }
        setHasUnsavedChanges(false);
        showToast('Database berhasil dipulihkan ke semua device!');
      } catch (err) {
        showToast('Gagal membaca file backup JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleForcePushAll = async () => {
    await actions.pushFullDatabase();
    showToast('Seluruh database lokal berhasil diperbarui ke Spreadsheet pusat!');
  };

  const handleClearTransactions = async () => {
    if (!window.confirm('Reset SEMUA riwayat transaksi & kupon undian serta kembalikan seluruh stok barang ke awal?')) {
      return;
    }
    await actions.clearTransactions(true);
    showToast('Semua transaksi dikosongkan & stok barang dikembalikan seperti awal.');
  };

  const rawMin = Number(formSettings.couponMinSpend || 0);
  const simMin = rawMin > 0 ? rawMin : 20000;
  const rawStep = Number(formSettings.couponStepSpend || 0);
  const simStep = rawStep > 0 ? rawStep : simMin;
  const simPer = Math.max(1, Number(formSettings.couponPerMin || 1));
  const isCouponActive = isTrue(formSettings.couponEnabled);
  const isMultiple = (formSettings.couponMode || 'multiple') === 'multiple';

  return (
    <div className="space-y-4 pb-8">
      <div className="card-3d p-3 bg-gradient-to-r from-slate-900 to-slate-800 text-white flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-bold">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>
            Mode Admin Aktif
            {hasUnsavedChanges ? ' • Ada Perubahan Belum Disimpan' : ' (1 Database Pusat)'}
          </span>
        </div>
        <button
          onClick={() => {
            setHasUnsavedChanges(false);
            setIsAdmin(false);
          }}
          className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 border-b-2 border-rose-800 active:translate-y-0.5"
        >
          <Lock className="w-3.5 h-3.5" /> Kunci Admin
        </button>
      </div>

      {statusMsg && (
        <div className="bg-emerald-700 text-white text-xs px-4 py-3 rounded-xl font-bold shadow-lg border-b-4 border-emerald-900">
          {statusMsg}
        </div>
      )}

      <div className="card-3d p-4 space-y-3">
        <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-600" /> Identitas Toko & Database Pusat (Semua Device)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-bold text-slate-600 mb-1">Nama Toko / UMKM</label>
            <input
              type="text"
              value={formSettings.storeName || ''}
              onChange={e => updateField({ storeName: e.target.value })}
              className="input-3d w-full px-3 py-2 font-extrabold text-slate-900"
            />
          </div>
          <div>
            <label className="block font-bold text-slate-600 mb-1">Alamat Singkat</label>
            <input
              type="text"
              value={formSettings.storeAddress || ''}
              onChange={e => updateField({ storeAddress: e.target.value })}
              className="input-3d w-full px-3 py-2 font-semibold"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-600 mb-1">URL Web App GAS (Otomatis Terpasang)</label>
            <input
              type="text"
              placeholder="https://script.google.com/macros/s/xxxx/exec"
              value={formSettings.gasUrl || ''}
              onChange={e => updateField({ gasUrl: e.target.value })}
              className="input-3d w-full px-3 py-2 text-[11px]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-bold text-slate-600 mb-1">
              Link Google Spreadsheet Pusat (Cukup setting 1x, otomatis aktif di semua HP & Laptop)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="https://docs.google.com/spreadsheets/d/..."
                value={formSettings.spreadsheetUrl || ''}
                onChange={e => updateField({ spreadsheetUrl: e.target.value })}
                className="input-3d flex-1 px-3 py-2"
              />
              <button
                type="button"
                onClick={handleSwitchSpreadsheet}
                disabled={connectingSheet}
                className="btn-3d-emerald px-4 py-2 flex items-center justify-center gap-1.5 shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${connectingSheet ? 'animate-spin' : ''}`} />
                {connectingSheet ? 'Menghubungkan...' : 'Hubungkan Sheet'}
              </button>
            </div>
            {formSettings.spreadsheetId && (
              <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                ID Pusat Aktif: {formSettings.spreadsheetId}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Pengaturan Diskon, Hadiah & Kupon Undian */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card-3d p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
              <Percent className="w-4 h-4 text-blue-600" /> Diskon Otomatis
            </h3>
            <input
              type="checkbox"
              checked={isTrue(formSettings.discountEnabled)}
              onChange={e => updateField({ discountEnabled: e.target.checked })}
              className="w-4 h-4 accent-emerald-600 cursor-pointer"
            />
          </div>
          <div className="space-y-2.5">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Tipe Diskon</label>
              <select
                value={formSettings.discountType || 'percent'}
                onChange={e => updateField({ discountType: e.target.value })}
                className="input-3d w-full px-2.5 py-2 bg-white font-semibold"
              >
                <option value="percent">Persentase (%)</option>
                <option value="nominal">Potongan (Rp)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">
                {formSettings.discountType === 'percent' ? 'Nilai Diskon (%)' : 'Potongan Harga'}
              </label>
              {formSettings.discountType === 'percent' ? (
                <input
                  type="number"
                  value={formSettings.discountValue}
                  onChange={e => updateField({ discountValue: e.target.value })}
                  className="input-3d w-full px-3 py-2 font-bold"
                />
              ) : (
                <RupiahInput
                  value={formSettings.discountValue}
                  onChange={val => updateField({ discountValue: val })}
                />
              )}
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Minimal Belanja</label>
              <RupiahInput
                value={formSettings.discountMinSpend}
                onChange={val => updateField({ discountMinSpend: val })}
              />
            </div>
          </div>
        </div>

        <div className="card-3d p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
              <Gift className="w-4 h-4 text-amber-500" /> Hadiah Belanja
            </h3>
            <input
              type="checkbox"
              checked={isTrue(formSettings.giftEnabled)}
              onChange={e => updateField({ giftEnabled: e.target.checked })}
              className="w-4 h-4 accent-emerald-600 cursor-pointer"
            />
          </div>
          <div className="space-y-2.5">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Minimal Belanja</label>
              <RupiahInput
                value={formSettings.giftMinSpend}
                onChange={val => updateField({ giftMinSpend: val })}
              />
            </div>
            <div>
              <label className="block font-bold text-slate-600 mb-1">Nama Hadiah Gratis</label>
              <input
                type="text"
                placeholder="Contoh: Es Teh Manis"
                value={formSettings.giftName || ''}
                onChange={e => updateField({ giftName: e.target.value })}
                className="input-3d w-full px-3 py-2 font-semibold"
              />
            </div>
          </div>
        </div>

        {/* Kartu Pengaturan Kupon Undian */}
        <div className={`card-3d p-4 space-y-3 text-xs ${isCouponActive ? 'border-amber-400 bg-amber-50/20' : 'border-amber-200'}`}>
          <div className="flex items-center justify-between">
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
              <Ticket className="w-4 h-4 text-orange-500" /> Kupon Undian
            </h3>
            <label className="flex items-center gap-1.5 cursor-pointer select-none">
              <span
                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                  isCouponActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                }`}
              >
                {isCouponActive ? 'AKTIF' : 'NONAKTIF'}
              </span>
              <input
                type="checkbox"
                checked={isCouponActive}
                onChange={e => updateField({ couponEnabled: e.target.checked })}
                className="w-4 h-4 accent-amber-600 cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block font-bold text-slate-600 mb-1">
                Minimal Belanja (Dapat Kupon Pertama)
              </label>
              <RupiahInput
                value={formSettings.couponMinSpend}
                placeholder="20.000"
                onChange={val => {
                  const prevMin = Number(formSettings.couponMinSpend || 0);
                  const prevStep = Number(formSettings.couponStepSpend || 0);
                  const nextNum = Number(val || 0);
                  const syncStep = prevStep === 0 || prevStep === prevMin ? nextNum : prevStep;
                  updateField({
                    couponMinSpend: val,
                    couponStepSpend: syncStep
                  });
                }}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-slate-600 mb-1">Dapat</label>
                <input
                  type="number"
                  min="1"
                  value={formSettings.couponPerMin || 1}
                  onChange={e => updateField({ couponPerMin: Math.max(1, parseInt(e.target.value || '1', 10)) })}
                  className="input-3d w-full px-2.5 py-2 text-center font-extrabold text-slate-900"
                />
              </div>
              <div className="col-span-2">
                <label className="block font-bold text-slate-600 mb-1">Aturan Kelipatan</label>
                <select
                  value={formSettings.couponMode || 'multiple'}
                  onChange={e => updateField({ couponMode: e.target.value })}
                  className="input-3d w-full px-2.5 py-2 bg-white font-semibold"
                >
                  <option value="multiple">Berlaku Kelipatan</option>
                  <option value="single">1x per Nota (Tidak Kelipatan)</option>
                </select>
              </div>
            </div>

            {isMultiple && (
              <div>
                <label className="block font-bold text-slate-600 mb-1">
                  Setiap Kelipatan Belanja (+{simPer} Kupon)
                </label>
                <RupiahInput
                  value={formSettings.couponStepSpend}
                  placeholder="20.000"
                  onChange={val => updateField({ couponStepSpend: val })}
                />
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-600 mb-1">Label Nama Kupon</label>
              <input
                type="text"
                placeholder="Kupon Undian"
                value={formSettings.couponName || ''}
                onChange={e => updateField({ couponName: e.target.value })}
                className="input-3d w-full px-3 py-2 font-semibold"
              />
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-2.5 text-[11px] text-amber-900 space-y-0.5">
              <p className="font-extrabold">Simulasi Hitungan:</p>
              {isMultiple ? (
                <p className="leading-relaxed">
                  Belanja <b>{formatRupiah(simMin)}</b> = <b>{simPer} kupon</b> •{' '}
                  <b>{formatRupiah(simMin + simStep)}</b> = <b>{simPer * 2} kupon</b> •{' '}
                  <b>{formatRupiah(simMin + simStep * 2)}</b> = <b>{simPer * 3} kupon</b>, dst.
                </p>
              ) : (
                <p>
                  Belanja minimal <b>{formatRupiah(simMin)}</b> = <b>{simPer} kupon</b> per transaksi.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <button
        onClick={handleSaveAllSettings}
        disabled={savingSettings}
        className="btn-3d-dark w-full sm:w-auto px-6 py-3 text-xs flex items-center justify-center gap-2"
      >
        <Save className="w-4 h-4" />
        {savingSettings ? 'Menyimpan ke Pusat...' : 'Simpan Nama Toko & Pengaturan'}
      </button>

      <div className="card-3d p-4 space-y-3">
        <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600" /> Backup, Restore & Sinkronisasi Database Penuh
        </h3>
        <p className="text-xs text-slate-500">
          Kelola seluruh database ({products.length} barang & {transactions.length} transaksi) secara menyeluruh.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="btn-3d-emerald py-2.5 px-3 flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" /> Backup JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-3d-dark py-2.5 px-3 flex items-center justify-center gap-1.5"
          >
            <Upload className="w-4 h-4 text-emerald-400" /> Restore Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleRestoreFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={handleForcePushAll}
            className="tile-3d py-2.5 px-3 font-bold text-slate-800 flex items-center justify-center gap-1.5"
          >
            <CloudUpload className="w-4 h-4 text-blue-600" /> Update Semua ke Sheet
          </button>

          <button
            type="button"
            onClick={handleClearTransactions}
            className="btn-3d-rose py-2.5 px-3 flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" /> Reset Transaksi
          </button>
        </div>
      </div>
    </div>
  );
}