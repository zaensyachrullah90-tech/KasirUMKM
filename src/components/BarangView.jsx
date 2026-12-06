import React, { useState, useMemo } from 'react';
import {
  Package, Search, Plus, Pencil, Trash2, Check, X,
  Lock, Unlock, ShieldCheck, Layers, TrendingUp, Archive
} from 'lucide-react';
import { ADMIN_CODE, formatRupiah, formatRibuan, parseRibuan } from '../utils/storage';

export default function BarangView({ products, transactions, actions, isAdmin, setIsAdmin }) {
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('ALL'); // 'ALL' | 'AVAILABLE' | 'LOW' | 'EMPTY'
  const [showAdminGate, setShowAdminGate] = useState(false);
  const [adminInput, setAdminInput] = useState('');
  const [authError, setAuthError] = useState('');

  // Form Tambah Barang Baru (Admin)
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Umum');
  const [newPrice, setNewPrice] = useState('');
  const [newStock, setNewStock] = useState('');

  // State Edit Per Item (Admin)
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', category: '', price: '', stock: '' });

  // Hitung total terjual per barang secara real-time dari riwayat transaksi
  const soldMap = useMemo(() => {
    const mapById = {};
    const mapByName = {};
    transactions.forEach(tx => {
      (tx.items || []).forEach(item => {
        const qty = Number(item.qty || 0);
        if (item.id) mapById[item.id] = (mapById[item.id] || 0) + qty;
        if (item.name) mapByName[item.name.toLowerCase()] = (mapByName[item.name.toLowerCase()] || 0) + qty;
      });
    });
    return { mapById, mapByName };
  }, [transactions]);

  const enrichedProducts = useMemo(() => {
    return products.map(p => {
      const sold = soldMap.mapById[p.id] ?? soldMap.mapByName[p.name.toLowerCase()] ?? 0;
      const stock = Number(p.stock ?? 0);
      return { ...p, sold, stock };
    });
  }, [products, soldMap]);

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase().trim();
    return enrichedProducts.filter(p => {
      if (stockFilter === 'AVAILABLE' && p.stock <= 0) return false;
      if (stockFilter === 'LOW' && (p.stock <= 0 || p.stock > 5)) return false;
      if (stockFilter === 'EMPTY' && p.stock > 0) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [enrichedProducts, search, stockFilter]);

  const totals = useMemo(() => {
    return enrichedProducts.reduce(
      (acc, p) => {
        acc.jenis += 1;
        acc.terjual += p.sold;
        acc.sisa += p.stock;
        return acc;
      },
      { jenis: 0, terjual: 0, sisa: 0 }
    );
  }, [enrichedProducts]);

  const handleUnlock = (e) => {
    e.preventDefault();
    if (adminInput.trim() === ADMIN_CODE) {
      setIsAdmin(true);
      setShowAdminGate(false);
      setAdminInput('');
      setAuthError('');
    } else {
      setAuthError('Kode admin salah.');
    }
  };

  const handleAdd = (e) => {
    e.preventDefault();
    const priceNum = parseRibuan(newPrice);
    const stockNum = parseInt(String(newStock || '0').replace(/\D/g, ''), 10) || 0;
    if (!newName.trim() || priceNum <= 0) return;

    const updated = [
      ...products,
      {
        id: `PRD-${Date.now()}`,
        name: newName.trim(),
        category: newCategory.trim() || 'Umum',
        price: priceNum,
        stock: stockNum
      }
    ];
    actions.saveProducts(updated);
    setNewName('');
    setNewPrice('');
    setNewStock('');
  };

  const startEdit = (prod) => {
    setEditingId(prod.id);
    setEditForm({
      name: prod.name,
      category: prod.category || 'Umum',
      price: formatRibuan(prod.price),
      stock: String(prod.stock ?? 0)
    });
  };

  const saveEdit = (id) => {
    const priceNum = parseRibuan(editForm.price);
    const stockNum = parseInt(String(editForm.stock || '0').replace(/\D/g, ''), 10) || 0;
    if (!editForm.name.trim() || priceNum <= 0) return;

    const updated = products.map(p =>
      p.id === id
        ? {
            ...p,
            name: editForm.name.trim(),
            category: editForm.category.trim() || 'Umum',
            price: priceNum,
            stock: stockNum
          }
        : p
    );
    actions.saveProducts(updated);
    setEditingId(null);
  };

  const handleQuickRestock = (id, addQty) => {
    const updated = products.map(p =>
      p.id === id ? { ...p, stock: Math.max(0, Number(p.stock ?? 0) + addQty) } : p
    );
    actions.saveProducts(updated);
  };

  const handleDelete = (prod) => {
    if (!window.confirm(`Hapus barang "${prod.name}" dari database?`)) return;
    actions.saveProducts(products.filter(p => p.id !== prod.id));
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Bar Status Hak Akses (Non-Admin vs Admin) */}
      <div className="card-3d p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          {isAdmin ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-extrabold">
              <ShieldCheck className="w-4 h-4 text-emerald-600" /> Mode Admin (CRUD Aktif)
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-700 font-bold">
              <Lock className="w-3.5 h-3.5 text-slate-500" /> Mode Lihat Stok & Penjualan
            </span>
          )}
        </div>

        {!isAdmin ? (
          <button
            onClick={() => setShowAdminGate(!showAdminGate)}
            className="btn-3d-dark px-3.5 py-1.5 text-xs flex items-center gap-1.5"
          >
            <Unlock className="w-3.5 h-3.5 text-emerald-400" /> Login Admin untuk Edit
          </button>
        ) : (
          <button
            onClick={() => {
              setIsAdmin(false);
              setEditingId(null);
            }}
            className="btn-3d-rose px-3.5 py-1.5 text-xs flex items-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" /> Kunci Admin
          </button>
        )}
      </div>

      {/* Form Login Admin Cepat */}
      {showAdminGate && !isAdmin && (
        <form onSubmit={handleUnlock} className="card-3d p-3.5 bg-slate-900 text-white flex flex-col sm:flex-row gap-2 items-center">
          <input
            type="password"
            value={adminInput}
            onChange={e => {
              setAdminInput(e.target.value);
              setAuthError('');
            }}
            placeholder="Masukkan kode admin..."
            className="w-full sm:flex-1 px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-400"
          />
          <button type="submit" className="btn-3d-emerald w-full sm:w-auto px-5 py-2 text-xs">
            Buka Akses CRUD
          </button>
          {authError && <span className="text-xs text-rose-400 font-semibold">{authError}</span>}
        </form>
      )}

      {/* Kartu Ringkasan Stok & Penjualan Barang */}
      <div className="grid grid-cols-3 gap-3">
        <div className="card-3d p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-bold">
            <span>Jenis Barang</span>
            <Layers className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-base sm:text-xl font-extrabold text-slate-900 mt-1.5">{totals.jenis} Item</p>
        </div>

        <div className="card-3d p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-bold">
            <span>Total Terjual</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-base sm:text-xl font-extrabold text-emerald-700 mt-1.5">{totals.terjual} Pcs</p>
        </div>

        <div className="card-3d p-3.5">
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-bold">
            <span>Sisa Barang</span>
            <Archive className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-base sm:text-xl font-extrabold text-slate-900 mt-1.5">{totals.sisa} Pcs</p>
        </div>
      </div>

      {/* Form Tambah Barang Baru (Khusus Admin) */}
      {isAdmin && (
        <form onSubmit={handleAdd} className="card-3d p-4 space-y-3 border-emerald-200">
          <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-600" /> Tambah Barang Baru
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
            <input
              type="text"
              placeholder="Nama barang..."
              value={newName}
              onChange={e => setNewName(e.target.value)}
              className="input-3d sm:col-span-4 px-3 py-2 font-semibold"
              required
            />
            <input
              type="text"
              placeholder="Kategori (mis: Minuman)"
              value={newCategory}
              onChange={e => setNewCategory(e.target.value)}
              className="input-3d sm:col-span-3 px-3 py-2 font-semibold"
            />
            <div className="input-3d sm:col-span-3 flex items-center overflow-hidden">
              <span className="px-2.5 py-2 bg-slate-200/70 text-slate-700 font-extrabold border-r border-slate-200">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="5.000"
                value={newPrice}
                onChange={e => setNewPrice(formatRibuan(e.target.value))}
                className="w-full px-2.5 py-2 bg-transparent font-bold text-slate-900 focus:outline-none"
                required
              />
            </div>
            <input
              type="number"
              min="0"
              placeholder="Stok Awal"
              value={newStock}
              onChange={e => setNewStock(e.target.value)}
              className="input-3d sm:col-span-2 px-3 py-2 font-bold"
              required
            />
          </div>
          <button type="submit" className="btn-3d-emerald px-5 py-2.5 text-xs flex items-center gap-1.5">
            <Plus className="w-4 h-4" /> Simpan ke Database
          </button>
        </form>
      )}

      {/* Pencarian & Filter Stok */}
      <div className="card-3d p-3 flex flex-col sm:flex-row gap-2.5">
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
        <div className="flex gap-1.5 overflow-x-auto">
          {[
            { id: 'ALL', label: 'Semua' },
            { id: 'AVAILABLE', label: 'Tersedia' },
            { id: 'LOW', label: 'Menipis (≤5)' },
            { id: 'EMPTY', label: 'Habis (0)' }
          ].map(f => (
            <button
              key={f.id}
              onClick={() => setStockFilter(f.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border-b-2 transition ${
                stockFilter === f.id
                  ? 'bg-slate-900 text-white border-slate-950'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabel Data Barang Lengkap (Harga, Terjual, Sisa Barang, CRUD Per Item) */}
      <div className="card-3d overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-gradient-to-r from-slate-900 to-slate-800 text-white">
              <tr>
                <th className="p-3">Nama Barang</th>
                <th className="p-3 text-right">Harga Satuan</th>
                <th className="p-3 text-center">Terjual</th>
                <th className="p-3 text-center">Sisa Barang</th>
                {isAdmin && <th className="p-3 text-center">Aksi CRUD</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 5 : 4} className="p-6 text-center text-slate-400">
                    Belum ada data barang yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredProducts.map(prod => {
                  const isEditing = editingId === prod.id;
                  return (
                    <tr key={prod.id} className="hover:bg-slate-50/90">
                      <td className="p-3">
                        {isEditing ? (
                          <div className="space-y-1.5 min-w-[150px]">
                            <input
                              type="text"
                              value={editForm.name}
                              onChange={e => setEditForm({ ...editForm, name: e.target.value })}
                              className="input-3d w-full px-2.5 py-1.5 text-xs font-bold"
                            />
                            <input
                              type="text"
                              value={editForm.category}
                              onChange={e => setEditForm({ ...editForm, category: e.target.value })}
                              className="input-3d w-full px-2.5 py-1 text-[11px]"
                              placeholder="Kategori"
                            />
                          </div>
                        ) : (
                          <div>
                            <p className="font-extrabold text-slate-800">{prod.name}</p>
                            <span className="inline-block mt-0.5 text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                              {prod.category || 'Umum'}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="p-3 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="input-3d inline-flex items-center overflow-hidden w-28">
                            <span className="px-2 py-1.5 bg-slate-200/70 font-extrabold text-[11px]">Rp</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={editForm.price}
                              onChange={e => setEditForm({ ...editForm, price: formatRibuan(e.target.value) })}
                              className="w-full px-2 py-1.5 bg-transparent font-bold text-xs focus:outline-none"
                            />
                          </div>
                        ) : (
                          <span className="font-extrabold text-emerald-700">{formatRupiah(prod.price)}</span>
                        )}
                      </td>

                      <td className="p-3 text-center whitespace-nowrap">
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-extrabold">
                          {prod.sold} terjual
                        </span>
                      </td>

                      <td className="p-3 text-center whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="number"
                            min="0"
                            value={editForm.stock}
                            onChange={e => setEditForm({ ...editForm, stock: e.target.value })}
                            className="input-3d w-20 px-2 py-1.5 text-center font-extrabold text-xs"
                          />
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <span
                              className={`px-2.5 py-1 rounded-lg font-extrabold ${
                                prod.stock <= 0
                                  ? 'bg-rose-100 text-rose-700'
                                  : prod.stock <= 5
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                              }`}
                            >
                              {prod.stock} sisa
                            </span>
                            {isAdmin && (
                              <button
                                onClick={() => handleQuickRestock(prod.id, 1)}
                                className="w-6 h-6 rounded-lg bg-slate-200 hover:bg-emerald-600 hover:text-white font-extrabold text-xs transition"
                                title="Tambah +1 Stok"
                              >
                                +1
                              </button>
                            )}
                          </div>
                        )}
                      </td>

                      {isAdmin && (
                        <td className="p-3 text-center whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => saveEdit(prod.id)}
                                className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow"
                                title="Simpan Perubahan"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingId(null)}
                                className="p-1.5 rounded-lg bg-slate-200 text-slate-700 hover:bg-slate-300"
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
                                title="Edit Harga / Stok / Nama"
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