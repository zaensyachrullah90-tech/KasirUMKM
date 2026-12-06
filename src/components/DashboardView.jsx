import React, { useState, useMemo } from 'react';
import { TrendingUp, Receipt, Gift, Percent, Calendar } from 'lucide-react';
import { formatRupiah, getWitaDateTime } from '../utils/storage';

export default function DashboardView({ transactions }) {
  const today = getWitaDateTime().date;
  const [preset, setPreset] = useState('today');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);

  const filtered = useMemo(() => {
    return transactions.filter(t => {
      if (preset === 'all') return true;
      if (preset === 'today') return t.date === today;
      if (preset === 'month') return t.date && t.date.startsWith(today.slice(0, 7));
      if (preset === 'custom') {
        if (startDate && t.date < startDate) return false;
        if (endDate && t.date > endDate) return false;
        return true;
      }
      return true;
    });
  }, [transactions, preset, startDate, endDate, today]);

  const stats = useMemo(() => {
    const omzet = filtered.reduce((s, t) => s + Number(t.total || 0), 0);
    const diskon = filtered.reduce((s, t) => s + Number(t.discount || 0), 0);
    const hadiahCount = filtered.filter(t => t.gift && t.gift !== '-').length;

    const itemMap = {};
    filtered.forEach(t => {
      (t.items || []).forEach(i => {
        if (!itemMap[i.name]) itemMap[i.name] = { qty: 0, revenue: 0 };
        itemMap[i.name].qty += Number(i.qty || 0);
        itemMap[i.name].revenue += Number(i.qty || 0) * Number(i.price || 0);
      });
    });

    const topProducts = Object.entries(itemMap)
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return { omzet, count: filtered.length, diskon, hadiahCount, topProducts };
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div className="card-3d p-3 flex flex-wrap items-center gap-2">
        <Calendar className="w-4 h-4 text-emerald-600 ml-1" />
        {[
          { id: 'today', label: 'Hari Ini' },
          { id: 'month', label: 'Bulan Ini' },
          { id: 'all', label: 'Semua Waktu' },
          { id: 'custom', label: 'Pilih Tanggal' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setPreset(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all border-b-2 ${
              preset === tab.id
                ? 'bg-slate-900 text-white border-slate-950 shadow-md -translate-y-0.5'
                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70'
            }`}
          >
            {tab.label}
          </button>
        ))}

        {preset === 'custom' && (
          <div className="flex items-center gap-2 w-full sm:w-auto mt-1 sm:mt-0">
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="input-3d px-2.5 py-1.5 text-xs" />
            <span className="text-xs text-slate-400 font-semibold">s/d</span>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="input-3d px-2.5 py-1.5 text-xs" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          className="bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 text-white p-4 rounded-2xl border-b-4 border-emerald-900 relative overflow-hidden"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 14px 26px -6px rgba(5,150,105,0.4)' }}
        >
          <div className="flex items-center justify-between opacity-90 text-xs font-semibold">
            <span>Total Penjualan</span>
            <TrendingUp className="w-4 h-4" />
          </div>
          <p className="text-base sm:text-xl font-extrabold mt-2.5 tracking-tight">{formatRupiah(stats.omzet)}</p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Jumlah Transaksi</span>
            <span className="w-7 h-7 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-sm">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <p className="text-base sm:text-xl font-extrabold text-slate-800 mt-2.5">{stats.count} Nota</p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Total Diskon</span>
            <span className="w-7 h-7 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center shadow-sm">
              <Percent className="w-4 h-4" />
            </span>
          </div>
          <p className="text-base sm:text-xl font-extrabold text-slate-800 mt-2.5">{formatRupiah(stats.diskon)}</p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
            <span>Hadiah Keluar</span>
            <span className="w-7 h-7 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center shadow-sm">
              <Gift className="w-4 h-4" />
            </span>
          </div>
          <p className="text-base sm:text-xl font-extrabold text-slate-800 mt-2.5">{stats.hadiahCount} Item</p>
        </div>
      </div>

      <div className="card-3d p-4">
        <h3 className="font-extrabold text-slate-800 text-sm mb-3">5 Produk Terlaris</h3>
        {stats.topProducts.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">Belum ada data penjualan pada filter ini.</p>
        ) : (
          <div className="space-y-2.5">
            {stats.topProducts.map((p, i) => (
              <div key={p.name} className="flex items-center justify-between text-xs bg-slate-50/90 border border-slate-200/70 p-3 rounded-xl shadow-sm">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-lg bg-gradient-to-b from-slate-700 to-slate-900 text-white font-extrabold flex items-center justify-center text-[11px] shadow">
                    {i + 1}
                  </span>
                  <span className="font-bold text-slate-800">{p.name}</span>
                </div>
                <div className="text-right">
                  <span className="font-extrabold text-emerald-700">{p.qty} terjual</span>
                  <p className="text-[11px] font-semibold text-slate-500">{formatRupiah(p.revenue)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}