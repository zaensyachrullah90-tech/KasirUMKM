import React, { useState, useMemo, useEffect } from 'react';
import {
  Package, Plus, Search, Pencil, Trash2, Check, X,
  Lock, Unlock, TrendingUp, TrendingDown, Layers,
  ShoppingBag, ShieldCheck, Printer, FileText, FileSignature
} from 'lucide-react';
import {
  formatRupiah,
  formatRibuan,
  parseRibuan,
  ADMIN_CODE
} from '../utils/storage';
import { exportInventoryPDF } from '../utils/pdf';

const BARANG_DRAFT_KEY = 'umkm_pos_barang_draft';
const SIGNATURE_STORAGE_KEY = 'umkm_pos_pdf_signature';

function RupiahInput({ value, onChange, placeholder = '0', className = '' }) {
  const displayValue = value === '' || value === null || value === undefined
    ? ''
    : formatRibuan(value);

  const handleChange = (e) => {
    const raw = e.target.value.replace(/\D/g, '');
    onChange(raw === '' ? '' : parseRibuan(raw));
  };

  return (
    <div className={`input-3d flex items-center overflow-hidden ${className}`}>
      <span className="px-2.5 py-2 bg-slate-200/70 text-slate-700 font-extrabold text-xs border-r border-slate-200 select-none">
        Rp
      </span>
      <input
        type="text"
        inputMode="numeric"
        value={displayValue}
        onChange={handleChange}
        placeholder={placeholder}
        className="w-full px-2.5 py-2 bg-transparent text-xs font-bold text-slate-900 focus:outline-none"
      />
    </div>
  );
}

export default function BarangView({
  products = [],
  transactions = [],
  settings = {},
  actions,
  isAdmin = false,
  setIsAdmin
}) {
  const savedDraft = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem(BARANG_DRAFT_KEY) || '{}');
    } catch {
      return {};
    }
  }, []);

  const savedSignature = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(SIGNATURE_STORAGE_KEY) || '{}');
    } catch {
      return {};
    }
  }, []);

  const [search, setSearch] = useState(savedDraft.search || '');
  const [pdfMode, setPdfMode] = useState(savedDraft.pdfMode || 'detailed');
  const [adminInput, setAdminInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Konfigurasi TTD Khusus Admin (Default: Koordinator Expo)
  const [signatureConfig, setSignatureConfig] = useState({
    mengetahui: savedSignature.mengetahui || 'Koordinator Expo',
    nama: savedSignature.nama || '',
    jabatan: savedSignature.jabatan || ''
  });

  const [newForm, setNewForm] = useState(
    savedDraft.newForm || {
      name: '',
      category: 'Umum',
      costPrice: '',
      price: '',
      stock: ''
    }
  );

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    name: '',
    category: 'Umum',
    costPrice: 0,
    price: 0,
    stock: 0
  });

  useEffect(() => {
    sessionStorage.setItem(
      BARANG_DRAFT_KEY,
      JSON.stringify({ search, pdfMode, newForm })
    );
  }, [search, pdfMode, newForm]);

  useEffect(() => {
    localStorage.setItem(SIGNATURE_STORAGE_KEY, JSON.stringify(signatureConfig));
  }, [signatureConfig]);

  const itemSalesMap = useMemo(() => {
    const byId = {};
    const byName = {};

    transactions.forEach(tx => {
      const txSub = Number(tx.subtotal || 0);
      const txTot = Number(tx.total || 0);
      const ratio = txSub > 0 ? txTot / txSub : 1;

      (tx.items || []).forEach(item => {
        const qty = Number(item.qty || 0);
        const grossRev = Number(item.price || 0) * qty;
        const netRev = Math.round(grossRev * ratio);
        const itemCostTotal = Number(item.costPrice || 0) * qty;

        if (item.id) {
          const idKey = String(item.id);
          if (!byId[idKey]) byId[idKey] = { soldQty: 0, soldRevenue: 0, soldCost: 0 };
          byId[idKey].soldQty += qty;
          byId[idKey].soldRevenue += netRev;
          byId[idKey].soldCost += itemCostTotal;
        }

        if (item.name) {
          const nameKey = String(item.name).trim().toLowerCase();
          if (!byName[nameKey]) byName[nameKey] = { soldQty: 0, soldRevenue: 0, soldCost: 0 };
          byName[nameKey].soldQty += qty;
          byName[nameKey].soldRevenue += netRev;
          byName[nameKey].soldCost += itemCostTotal;
        }
      });
    });

    return { byId, byName };
  }, [transactions]);

  const enrichedProducts = useMemo(() => {
    return products.map(prod => {
      const stat =
        itemSalesMap.byId[String(prod.id)] ||
        itemSalesMap.byName[String(prod.name || '').trim().toLowerCase()] ||
        { soldQty: 0, soldRevenue: 0, soldCost: 0 };

      const costPrice = Number(prod.costPrice || 0);
      const sellPrice = Number(prod.price || 0);
      const unitProfit = sellPrice - costPrice;
      const effectiveSoldCost = stat.soldCost > 0 ? stat.soldCost : costPrice * stat.soldQty;
      const totalProfit = stat.soldRevenue - effectiveSoldCost;

      return {
        ...prod,
        soldQty: stat.soldQty,
        soldRevenue: stat.soldRevenue,
        unitProfit,
        totalProfit
      };
    });
  }, [products, itemSalesMap]);

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return enrichedProducts;
    return enrichedProducts.filter(
      p =>
        p.name.toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q)
    );
  }, [enrichedProducts, search]);

  const inventoryStats = useMemo(() => {
    const totalJenis = enrichedProducts.length;
    const totalSisaStok = enrichedProducts.reduce((s, p) => s + Number(p.stock ?? 0), 0);
    const totalTerjualPcs = enrichedProducts.reduce((s, p) => s + p.soldQty, 0);
    const totalOmzetTerjual = enrichedProducts.reduce((s, p) => s + p.soldRevenue, 0);
    const totalKeuntungan = enrichedProducts.reduce((s, p) => s + p.totalProfit, 0);

    return {
      totalJenis,
      totalSisaStok,
      totalTerjualPcs,
      totalOmzetTerjual,
      totalKeuntungan
    };
  }, [enrichedProducts]);

  const handleUnlockAdmin = (e) => {
    e.preventDefault();
    if (adminInput.trim() === ADMIN_CODE) {
      if (setIsAdmin) setIsAdmin(true);
      setAdminInput('');
      setAuthError('');
    } else {
      setAuthError('Kode admin salah.');
    }
  };

  const handleAddProduct = (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    const name = newForm.name.trim();
    const price = Number(newForm.price || 0);
    const costPrice = Number(newForm.costPrice || 0);
    const stock = Math.max(0, parseInt(String(newForm.stock || '0'), 10) || 0);

    if (!name || price <= 0) return;

    const newItem = {
      id: `PRD-${Date.now().toString().slice(-6)}`,
      name,
      category: (newForm.category || 'Umum').trim(),
      costPrice,
      price,
      stock
    };

    actions.saveProducts([newItem, ...products]);
    setNewForm({ name: '', category: 'Umum', costPrice: '', price: '', stock: '' });
  };

  const startEdit = (prod) => {
    if (!isAdmin) return;
    setEditingId(prod.id);
    setEditForm({
      name: prod.name,
      category: prod.category || 'Umum',
      costPrice: Number(prod.costPrice || 0),
      price: Number(prod.price || 0),
      stock: Number(prod.stock ?? 0)
    });
  };

  const saveEdit = (id) => {
    if (!isAdmin) return;
    const updated = products.map(p =>
      p.id === id
        ? {
            ...p,
            name: editForm.name.trim() || p.name,
            category: (editForm.category || 'Umum').trim(),
            costPrice: Number(editForm.costPrice || 0),
            price: Number(editForm.price || 0),
            stock: Math.max(0, parseInt(String(editForm.stock || '0'), 10) || 0)
          }
        : p
    );
    actions.saveProducts(updated);
    setEditingId(null);
  };

  const handleDelete = (prod) => {
    if (!isAdmin) return;
    if (!window.confirm(`Hapus barang "${prod.name}" dari daftar?`)) return;
    actions.saveProducts(products.filter(p => p.id !== prod.id));
  };

  const handleExportPDF = () => {
    exportInventoryPDF(
      filteredProducts,
      settings,
      isAdmin,
      pdfMode,
      search.trim(),
      isAdmin ? signatureConfig : null
    );
  };

  const previewMargin = Number(newForm.price || 0) - Number(newForm.costPrice || 0);

  return (
    <div className="space-y-4 pb-6">
      {isAdmin ? (
        <div className="card-3d p-3 bg-gradient-to-r from-slate-900 to-slate-800 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Mode Admin Aktif: Harga Modal, Harga Jual, Keuntungan & TTD PDF Terbuka</span>
          </div>
          {setIsAdmin && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setIsAdmin(false);
              }}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" /> Kunci Admin
            </button>
          )}
        </div>
      ) : (
        <div className="card-3d p-3 bg-slate-50 border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="flex items-center gap-2 font-semibold">
            <Lock className="w-4 h-4 text-amber-500 shrink-0" />
            Harga Modal, Keuntungan, TTD Laporan & edit barang terkunci khusus Admin.
          </span>
          {setIsAdmin && (
            <form onSubmit={handleUnlockAdmin} className="flex items-center gap-1.5">
              <input
                type="password"
                value={adminInput}
                onChange={e => {
                  setAdminInput(e.target.value);
                  if (authError) setAuthError('');
                }}
                placeholder="Kode admin..."
                className="input-3d px-2.5 py-1.5 text-xs font-bold w-32"
              />
              <button type="submit" className="btn-3d-emerald px-3 py-1.5 text-xs flex items-center gap-1">
                <Unlock className="w-3.5 h-3.5" /> Buka
              </button>
              {authError && <span className="text-[11px] font-bold text-rose-600">{authError}</span>}
            </form>
          )}
        </div>
      )}

      <div className={`grid grid-cols-2 ${isAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3`}>
        <div className="card-3d p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Jenis Barang</span>
            <Package className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
            {inventoryStats.totalJenis} Item
          </p>
        </div>

        <div className="card-3d p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Barang Terjual</span>
            <ShoppingBag className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-indigo-700 mt-1">
            {inventoryStats.totalTerjualPcs} Pcs
          </p>
        </div>

        <div className="card-3d p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Total Harga Terjual</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-emerald-700 mt-1">
            {formatRupiah(inventoryStats.totalOmzetTerjual)}
          </p>
        </div>

        <div className="card-3d p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Sisa Stok</span>
            <Layers className="w-4 h-4 text-cyan-600" />
          </div>
          <p className="text-base sm:text-lg font-extrabold text-cyan-700 mt-1">
            {inventoryStats.totalSisaStok} Pcs
          </p>
        </div>

        {isAdmin && (
          <div className="card-3d p-3.5 border-emerald-300 bg-slate-900 text-white col-span-2 lg:col-span-1">
            <div className="flex items-center justify-between text-emerald-400 text-xs font-bold">
              <span>Total Keuntungan</span>
              {inventoryStats.totalKeuntungan >= 0 ? (
                <TrendingUp className="w-4 h-4" />
              ) : (
                <TrendingDown className="w-4 h-4 text-rose-400" />
              )}
            </div>
            <p
              className={`text-base sm:text-lg font-extrabold mt-1 ${
                inventoryStats.totalKeuntungan >= 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {inventoryStats.totalKeuntungan >= 0
                ? `+${formatRupiah(inventoryStats.totalKeuntungan)}`
                : `-${formatRupiah(Math.abs(inventoryStats.totalKeuntungan))}`}
            </p>
          </div>
        )}
      </div>

      {isAdmin && (
        <form onSubmit={handleAddProduct} className="card-3d p-4 space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600" /> Tambah Barang Baru (Harga Modal & Harga Jual)
            </h2>
            {Number(newForm.price || 0) > 0 && (
              <span
                className={`text-xs font-extrabold px-2.5 py-1 rounded-xl ${
                  previewMargin >= 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {previewMargin >= 0
                  ? `Untung: +${formatRupiah(previewMargin)}/pcs`
                  : `Rugi: -${formatRupiah(Math.abs(previewMargin))}/pcs`}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
            <div className="lg:col-span-2">
              <label className="block font-bold text-slate-600 mb-1">Nama Barang</label>
              <input
                type="text"
                required
                placeholder="Contoh: Beras 5 Kg"
                value={newForm.name}
                onChange={e => setNewForm({ ...newForm, name: e.target.value })}
                className="input-3d w-full px-3 py-2 font-bold"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-600 mb-1">Harga Modal</label>
              <RupiahInput
                value={newForm.costPrice}
                placeholder="0"
                onChange={val => setNewForm({ ...newForm, costPrice: val })}
              />
            </div>

            <div>
              <label className="block font-bold text-slate-600 mb-1">Harga Jual</label>
              <RupiahInput
                value={newForm.price}
                placeholder="0"
                onChange={val => setNewForm({ ...newForm, price: val })}
              />
            </div>

            <div>
              <label className="block font-bold text-slate-600 mb-1">Stok Awal</label>
              <input
                type="number"
                min="0"
                placeholder="0"
                value={newForm.stock}
                onChange={e => setNewForm({ ...newForm, stock: e.target.value })}
                className="input-3d w-full px-3 py-2 font-bold text-center"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="btn-3d-emerald w-full py-2.5 px-4 flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> Tambah
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Bar Pencarian, Editor TTD Khusus Admin & Cetak PDF F4 */}
      <div className="card-3d p-3 space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari nama barang atau kategori..."
              className="input-3d w-full pl-9 pr-3 py-2 text-xs font-semibold"
            />
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-100 border border-slate-200 rounded-xl px-2.5 py-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-600 shrink-0" />
              <select
                value={pdfMode}
                onChange={e => setPdfMode(e.target.value)}
                className="bg-transparent text-xs font-extrabold text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="detailed">
                  {isAdmin
                    ? 'PDF F4: Rincian Lengkap (+ Modal & Keuntungan)'
                    : 'PDF F4: Rincian Lengkap Semua Barang'}
                </option>
                <option value="summary">
                  {isAdmin
                    ? 'PDF F4: Hanya Total / Rekap Lengkap (+ Keuntungan)'
                    : 'PDF F4: Hanya Total / Rekap Lengkap'}
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportPDF}
              disabled={filteredProducts.length === 0}
              className="btn-3d-dark px-4 py-2 text-xs flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-400" />
              Cetak PDF F4
            </button>
          </div>
        </div>

        {/* Pengaturan TTD Sebelum Export (Hanya Muncul Saat Mode Admin Aktif) */}
        {isAdmin && (
          <div className="pt-2.5 border-t border-slate-200/80">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-extrabold text-slate-700 flex items-center gap-1.5">
                <FileSignature className="w-3.5 h-3.5 text-emerald-600" />
                Pengaturan Tanda Tangan Pengesahan PDF F4 (Khusus Admin)
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                Kasir mencetak tanpa blok TTD
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Mengetahui (Judul Pengesah)
                </label>
                <input
                  type="text"
                  value={signatureConfig.mengetahui}
                  onChange={e =>
                    setSignatureConfig({ ...signatureConfig, mengetahui: e.target.value })
                  }
                  placeholder="Koordinator Expo"
                  className="input-3d w-full px-2.5 py-1.5 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Nama Pejabat / Penandatangan
                </label>
                <input
                  type="text"
                  value={signatureConfig.nama}
                  onChange={e =>
                    setSignatureConfig({ ...signatureConfig, nama: e.target.value })
                  }
                  placeholder="Nama lengkap & gelar..."
                  className="input-3d w-full px-2.5 py-1.5 text-xs font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Jabatan (Di Bawah Nama)
                </label>
                <input
                  type="text"
                  value={signatureConfig.jabatan}
                  onChange={e =>
                    setSignatureConfig({ ...signatureConfig, jabatan: e.target.value })
                  }
                  placeholder="Contoh: Koordinator UMKM / Ketua Panitia"
                  className="input-3d w-full px-2.5 py-1.5 text-xs font-bold"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Tabel Data Barang */}
      <div className="card-3d overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-gradient-to-r from-slate-900 to-slate-800 text-white">
              <tr>
                <th className="p-3">Nama Barang</th>
                {isAdmin && <th className="p-3 text-right">Harga Modal</th>}
                <th className="p-3 text-right">Harga Jual</th>
                <th className="p-3 text-center">Barang Terjual</th>
                <th className="p-3 text-right">Total Harga Terjual</th>
                <th className="p-3 text-center">Sisa Stok</th>
                {isAdmin && <th className="p-3 text-right">Keuntungan</th>}
                {isAdmin && <th className="p-3 text-center">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 8 : 5} className="p-6 text-center text-slate-400">
                    Belum ada data barang.
                  </td>
                </tr>
              ) : (
                filteredProducts.map(prod => {
                  const isEditing = editingId === prod.id && isAdmin;
                  const sisa = Number(prod.stock ?? 0);
                  const cost = Number(prod.costPrice || 0);
                  const sell = Number(prod.price || 0);

                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/90">
                      <td className="p-3 font-extrabold text-slate-900">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editForm.name}
                            onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                            className="input-3d w-full min-w-[140px] px-2.5 py-1.5 text-xs font-bold"
                          />
                        ) : (
                          prod.name
                        )}
                      </td>

                      {isAdmin && (
                        <td className="p-3 text-right whitespace-nowrap font-bold text-amber-800">
                          {isEditing ? (
                            <RupiahInput
                              value={editForm.costPrice}
                              onChange={val => setEditForm({ ...editForm, costPrice: val })}
                              className="w-32 ml-auto"
                            />
                          ) : (
                            formatRupiah(cost)
                          )}
                        </td>
                      )}

                      <td className="p-3 text-right whitespace-nowrap font-extrabold text-slate-800">
                        {isEditing ? (
                          <RupiahInput
                            value={editForm.price}
                            onChange={val => setEditForm({ ...editForm, price: val })}
                            className="w-32 ml-auto"
                          />
                        ) : (
                          formatRupiah(sell)
                        )}
                      </td>

                      <td className="p-3 text-center whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-xl font-extrabold text-xs bg-indigo-50 text-indigo-700 border border-indigo-200/70">
                          {prod.soldQty} Pcs
                        </span>
                      </td>

                      <td className="p-3 text-right whitespace-nowrap font-extrabold text-emerald-700">
                        {formatRupiah(prod.soldRevenue)}
                      </td>

                      <td className="p-3 text-center whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={editForm.stock}
                            onChange={e => setEditForm({ ...editForm, stock: e.target.value })}
                            className="input-3d w-20 px-2 py-1 text-center font-extrabold text-xs"
                          />
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-xl font-extrabold text-xs ${
                              sisa <= 0
                                ? 'bg-rose-100 text-rose-700'
                                : sisa <= 5
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {sisa} Pcs
                          </span>
                        )}
                      </td>

                      {isAdmin && (
                        <td className="p-3 text-right whitespace-nowrap">
                          <div className="flex flex-col items-end gap-0.5">
                            <span
                              className={`px-2 py-0.5 rounded-lg font-extrabold text-[11px] ${
                                prod.totalProfit >= 0
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {prod.totalProfit >= 0
                                ? `+${formatRupiah(prod.totalProfit)}`
                                : `-${formatRupiah(Math.abs(prod.totalProfit))}`}
                            </span>
                            <span className="text-[10px] text-slate-500 font-semibold">
                              (
                              {prod.unitProfit >= 0
                                ? `+${formatRupiah(prod.unitProfit)}`
                                : `-${formatRupiah(Math.abs(prod.unitProfit))}`}
                              /pcs)
                            </span>
                          </div>
                        </td>
                      )}

                      {isAdmin && (
                        <td className="p-3 text-center whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => saveEdit(prod.id)}
                                className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                title="Simpan"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="p-1.5 rounded-lg bg-slate-200 text-slate-700"
                                title="Batal"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => startEdit(prod)}
                                className="p-1.5 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 border border-amber-200"
                                title="Edit Modal, Harga & Stok"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDelete(prod)}
                                className="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 border border-rose-200"
                                title="Hapus Barang"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}