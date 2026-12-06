import React, { useState, useMemo } from 'react';
import {
  Ticket, Users, CheckCircle2, AlertCircle, Search,
  FileDown, Pencil, Check, X, Phone, User, Trash2
} from 'lucide-react';
import { formatRupiah, getWitaDateTime } from '../utils/storage';
import { exportCouponReportPDF } from '../utils/pdf';

export default function KuponView({ transactions, settings, actions, isAdmin }) {
  const today = getWitaDateTime().date;
  const [keyword, setKeyword] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'month' | 'custom'
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'COMPLETE' | 'INCOMPLETE'
  const [viewMode, setViewMode] = useState('nota'); // 'nota' | 'peserta'

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ customerName: '', customerPhone: '', couponCount: 1 });

  // Ambil hanya transaksi yang mendapatkan kupon undian
  const couponTransactions = useMemo(() => {
    const q = keyword.toLowerCase().trim();
    return transactions.filter(t => {
      const count = Number(t.couponCount || 0);
      if (count <= 0) return false;

      if (dateFilter === 'today' && t.date !== today) return false;
      if (dateFilter === 'month' && (!t.date || !t.date.startsWith(today.slice(0, 7)))) return false;
      if (dateFilter === 'custom') {
        if (startDate && t.date < startDate) return false;
        if (endDate && t.date > endDate) return false;
      }

      const hasInfo = Boolean((t.customerName || '').trim() && (t.customerPhone || '').trim());
      if (statusFilter === 'COMPLETE' && !hasInfo) return false;
      if (statusFilter === 'INCOMPLETE' && hasInfo) return false;

      if (q) {
        const matchId = t.id.toLowerCase().includes(q);
        const matchName = (t.customerName || '').toLowerCase().includes(q);
        const matchPhone = (t.customerPhone || '').toLowerCase().includes(q);
        const matchSummary = (t.summary || '').toLowerCase().includes(q);
        return matchId || matchName || matchPhone || matchSummary;
      }
      return true;
    });
  }, [transactions, keyword, dateFilter, startDate, endDate, statusFilter, today]);

  const stats = useMemo(() => {
    const totalKupon = couponTransactions.reduce((s, t) => s + Number(t.couponCount || 0), 0);
    const totalNota = couponTransactions.length;
    const lengkap = couponTransactions.filter(
      t => (t.customerName || '').trim() && (t.customerPhone || '').trim()
    ).length;
    const belumLengkap = totalNota - lengkap;
    return { totalKupon, totalNota, lengkap, belumLengkap };
  }, [couponTransactions]);

  // Rekap akumulasi kupon per peserta (berdasarkan Nomor Telepon atau Nama)
  const groupedParticipants = useMemo(() => {
    const map = {};
    couponTransactions.forEach(t => {
      const phone = (t.customerPhone || '').trim();
      const name = (t.customerName || '').trim();
      const key = phone ? `PHONE:${phone}` : name ? `NAME:${name.toLowerCase()}` : `NOTA:${t.id}`;

      if (!map[key]) {
        map[key] = {
          key,
          customerName: name || '(Nama Belum Diisi)',
          customerPhone: phone || '(No. HP Belum Diisi)',
          totalKupon: 0,
          totalBelanja: 0,
          notaCount: 0
        };
      }
      if (name && map[key].customerName === '(Nama Belum Diisi)') {
        map[key].customerName = name;
      }
      map[key].totalKupon += Number(t.couponCount || 0);
      map[key].totalBelanja += Number(t.total || 0);
      map[key].notaCount += 1;
    });

    return Object.values(map).sort((a, b) => b.totalKupon - a.totalKupon);
  }, [couponTransactions]);

  const startEdit = (tx) => {
    setEditingId(tx.id);
    setEditForm({
      customerName: tx.customerName || '',
      customerPhone: tx.customerPhone || '',
      couponCount: Number(tx.couponCount || 1)
    });
  };

  const saveEdit = (tx) => {
    const nextCouponCount = isAdmin
      ? Math.max(0, parseInt(String(editForm.couponCount || '0'), 10) || 0)
      : Number(tx.couponCount || 0);

    actions.updateTransaction({
      ...tx,
      customerName: editForm.customerName.trim(),
      customerPhone: editForm.customerPhone.trim(),
      couponCount: nextCouponCount
    });
    setEditingId(null);
  };

  const handleDeleteTx = (tx) => {
    if (!window.confirm(`Hapus transaksi ${tx.id} beserta ${tx.couponCount} kuponnya & kembalikan stok barang?`)) {
      return;
    }
    actions.deleteTransaction(tx.id, true);
  };

  const handleExportPDF = () => {
    const label =
      dateFilter === 'today'
        ? `Hari Ini (${today})`
        : dateFilter === 'month'
        ? `Bulan Ini (${today.slice(0, 7)})`
        : dateFilter === 'custom'
        ? `${startDate} s/d ${endDate}`
        : 'Semua Waktu';
    exportCouponReportPDF(couponTransactions, settings, label);
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Kartu Statistik Kupon Undian */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          className="bg-gradient-to-br from-amber-500 via-amber-600 to-orange-600 text-white p-4 rounded-2xl border-b-4 border-amber-800"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 12px 24px -6px rgba(217,119,6,0.4)' }}
        >
          <div className="flex items-center justify-between text-xs font-bold opacity-90">
            <span>Total {settings.couponName || 'Kupon Undian'}</span>
            <Ticket className="w-4 h-4" />
          </div>
          <p className="text-xl sm:text-2xl font-extrabold mt-2">{stats.totalKupon} Kupon</p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Nota Dapat Kupon</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-2">{stats.totalNota} Nota</p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Data Peserta Lengkap</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-emerald-700 mt-2">{stats.lengkap} Nota</p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Belum Isi Nama/HP</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-rose-600 mt-2">{stats.belumLengkap} Nota</p>
        </div>
      </div>

      {/* Filter, Mode Tampilan & Export PDF */}
      <div className="card-3d p-3.5 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2.5 justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={keyword}
              onChange={e => setKeyword(e.target.value)}
              placeholder="Cari nama peserta, nomor telepon, atau ID nota..."
              className="input-3d w-full pl-9 pr-3 py-2 text-xs font-semibold"
            />
          </div>
          <button
            onClick={handleExportPDF}
            disabled={couponTransactions.length === 0}
            className="btn-3d-rose flex items-center justify-center gap-2 px-4 py-2 text-xs"
          >
            <FileDown className="w-4 h-4" /> Cetak PDF Kupon ({stats.totalKupon})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'Semua' },
            { id: 'today', label: 'Hari Ini' },
            { id: 'month', label: 'Bulan Ini' },
            { id: 'custom', label: 'Tanggal' }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setDateFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border-b-2 transition ${
                dateFilter === tab.id
                  ? 'bg-slate-900 text-white border-slate-950'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="input-3d px-2.5 py-1.5 text-xs bg-white font-bold"
          >
            <option value="ALL">Semua Status Data</option>
            <option value="INCOMPLETE">Belum Isi Nama / No. HP</option>
            <option value="COMPLETE">Sudah Lengkap</option>
          </select>

          <div className="ml-auto flex rounded-xl overflow-hidden border border-slate-200">
            <button
              onClick={() => setViewMode('nota')}
              className={`px-3 py-1.5 text-xs font-bold ${
                viewMode === 'nota' ? 'bg-amber-500 text-white' : 'bg-white text-slate-600'
              }`}
            >
              Per Nota (Edit Nama/HP)
            </button>
            <button
              onClick={() => setViewMode('peserta')}
              className={`px-3 py-1.5 text-xs font-bold ${
                viewMode === 'peserta' ? 'bg-amber-500 text-white' : 'bg-white text-slate-600'
              }`}
            >
              Akumulasi Peserta
            </button>
          </div>
        </div>

        {dateFilter === 'custom' && (
          <div className="flex items-center gap-2 pt-1">
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input-3d px-2.5 py-1.5 text-xs" />
            <span className="text-xs text-slate-400 font-bold">s/d</span>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="input-3d px-2.5 py-1.5 text-xs" />
          </div>
        )}
      </div>

      {/* Mode 1: Rekap Per Nota (Bisa Edit Langsung Nama & Nomor Telepon) */}
      {viewMode === 'nota' ? (
        <div className="card-3d overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-gradient-to-r from-slate-900 to-slate-800 text-white">
                <tr>
                  <th className="p-3">Nota & Waktu</th>
                  <th className="p-3">Nama Pelanggan</th>
                  <th className="p-3">No. Telepon / WA</th>
                  <th className="p-3 text-right">Belanja</th>
                  <th className="p-3 text-center">Kupon Didapat</th>
                  <th className="p-3 text-center">Edit Nama & HP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {couponTransactions.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-slate-400">
                      Belum ada transaksi yang mendapatkan kupon undian pada filter ini.
                    </td>
                  </tr>
                ) : (
                  couponTransactions.map(tx => {
                    const isEditing = editingId === tx.id;
                    return (
                      <tr key={tx.id} className="hover:bg-amber-50/40">
                        <td className="p-3 whitespace-nowrap">
                          <span className="font-extrabold text-slate-800 block">{tx.id}</span>
                          <span className="text-[11px] text-slate-500">{tx.date} • {tx.time}</span>
                        </td>

                        <td className="p-3">
                          {isEditing ? (
                            <div className="input-3d flex items-center px-2 py-1 min-w-[140px]">
                              <User className="w-3.5 h-3.5 text-slate-400 mr-1.5 shrink-0" />
                              <input
                                type="text"
                                value={editForm.customerName}
                                onChange={e => setEditForm({ ...editForm, customerName: e.target.value })}
                                placeholder="Nama pelanggan..."
                                className="w-full bg-transparent text-xs font-bold focus:outline-none"
                              />
                            </div>
                          ) : tx.customerName ? (
                            <span className="font-extrabold text-slate-900">{tx.customerName}</span>
                          ) : (
                            <span className="text-[11px] italic text-rose-500 font-semibold">Belum diisi</span>
                          )}
                        </td>

                        <td className="p-3 whitespace-nowrap">
                          {isEditing ? (
                            <div className="input-3d flex items-center px-2 py-1 min-w-[140px]">
                              <Phone className="w-3.5 h-3.5 text-slate-400 mr-1.5 shrink-0" />
                              <input
                                type="tel"
                                value={editForm.customerPhone}
                                onChange={e => setEditForm({ ...editForm, customerPhone: e.target.value })}
                                placeholder="08xxxxxxxxxx"
                                className="w-full bg-transparent text-xs font-bold focus:outline-none"
                              />
                            </div>
                          ) : tx.customerPhone ? (
                            <span className="font-bold text-slate-700">{tx.customerPhone}</span>
                          ) : (
                            <span className="text-[11px] italic text-rose-500 font-semibold">Belum diisi</span>
                          )}
                        </td>

                        <td className="p-3 text-right font-bold text-slate-700 whitespace-nowrap">
                          {formatRupiah(tx.total)}
                        </td>

                        <td className="p-3 text-center whitespace-nowrap">
                          {isEditing && isAdmin ? (
                            <input
                              type="number"
                              min="0"
                              value={editForm.couponCount}
                              onChange={e => setEditForm({ ...editForm, couponCount: e.target.value })}
                              className="input-3d w-16 px-2 py-1 text-center font-extrabold text-xs"
                            />
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 font-extrabold">
                              <Ticket className="w-3.5 h-3.5 text-amber-600" />
                              {tx.couponCount} Kupon
                            </span>
                          )}
                        </td>

                        <td className="p-3 text-center whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => saveEdit(tx)}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold flex items-center gap-1 hover:bg-emerald-700 shadow"
                              >
                                <Check className="w-3.5 h-3.5" /> Simpan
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
                                onClick={() => startEdit(tx)}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold inline-flex items-center gap-1"
                              >
                                <Pencil className="w-3 h-3" /> Edit Nama/HP
                              </button>
                              {isAdmin && (
                                <button
                                  onClick={() => handleDeleteTx(tx)}
                                  className="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 border border-rose-200"
                                  title="Hapus Transaksi & Kembalikan Stok"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Mode 2: Rekap Akumulasi Total Kupon Per Peserta */
        <div className="card-3d overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-gradient-to-r from-amber-600 to-orange-600 text-white">
                <tr>
                  <th className="p-3">No</th>
                  <th className="p-3">Nama Peserta</th>
                  <th className="p-3">No. Telepon</th>
                  <th className="p-3 text-center">Jumlah Transaksi</th>
                  <th className="p-3 text-right">Total Belanja</th>
                  <th className="p-3 text-center">Total Kupon Undian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groupedParticipants.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-slate-400">Belum ada data peserta undian.</td>
                  </tr>
                ) : (
                  groupedParticipants.map((p, idx) => (
                    <tr key={p.key} className="hover:bg-amber-50/40">
                      <td className="p-3 font-bold text-slate-500">{idx + 1}</td>
                      <td className="p-3 font-extrabold text-slate-900">{p.customerName}</td>
                      <td className="p-3 font-bold text-slate-700">{p.customerPhone}</td>
                      <td className="p-3 text-center font-semibold">{p.notaCount} Nota</td>
                      <td className="p-3 text-right font-bold">{formatRupiah(p.totalBelanja)}</td>
                      <td className="p-3 text-center">
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-amber-100 text-amber-900 font-extrabold">
                          <Ticket className="w-3.5 h-3.5 text-amber-600" /> {p.totalKupon} Kupon
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}