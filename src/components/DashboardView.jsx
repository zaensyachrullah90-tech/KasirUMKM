import React, { useState, useMemo } from 'react';
import {
  TrendingUp, TrendingDown, Receipt, Percent, Gift,
  Ticket, ShoppingBag, Package, Award, Calendar,
  ShieldCheck, Wallet
} from 'lucide-react';
import { formatRupiah, getWitaDateTime } from '../utils/storage';

export default function DashboardView({ transactions, products, settings, isAdmin }) {
  const today = getWitaDateTime().date;
  const [filterType, setFilterType] = useState('today');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);

  const filteredTx = useMemo(() => {
    return transactions.filter(t => {
      if (filterType === 'today') return t.date === today;
      if (filterType === 'month') return t.date && t.date.startsWith(today.slice(0, 7));
      if (filterType === 'custom') {
        if (startDate && t.date < startDate) return false;
        if (endDate && t.date > endDate) return false;
      }
      return true;
    });
  }, [transactions, filterType, startDate, endDate, today]);

  const productCostMap = useMemo(() => {
    const mapById = {};
    const mapByName = {};
    products.forEach(p => {
      const cost = Number(p.costPrice || 0);
      if (p.id) mapById[String(p.id)] = cost;
      if (p.name) mapByName[String(p.name).toLowerCase()] = cost;
    });
    return { mapById, mapByName };
  }, [products]);

  const stats = useMemo(() => {
    const totalPenjualan = filteredTx.reduce((sum, t) => sum + Number(t.total || 0), 0);
    const totalDiskon = filteredTx.reduce((sum, t) => sum + Number(t.discount || 0), 0);
    const hadiahKeluar = filteredTx.filter(t => t.gift && t.gift !== '-').length;
    const totalKupon = filteredTx.reduce((sum, t) => sum + Number(t.couponCount || 0), 0);

    let totalBarangTerjual = 0;
    let totalModalTerjual = 0;
    const itemMap = {};

    filteredTx.forEach(t => {
      const txSub = Number(t.subtotal || 0);
      const txTot = Number(t.total || 0);
      const ratio = txSub > 0 ? txTot / txSub : 1;

      (t.items || []).forEach(i => {
        const qty = Number(i.qty || 0);
        const grossRev = Number(i.price || 0) * qty;
        const netRev = Math.round(grossRev * ratio);

        const unitCost =
          i.costPrice !== undefined
            ? Number(i.costPrice || 0)
            : (productCostMap.mapById[String(i.id)] ??
               productCostMap.mapByName[String(i.name || '').toLowerCase()] ??
               0);
        const costTotal = unitCost * qty;

        totalBarangTerjual += qty;
        totalModalTerjual += costTotal;

        if (!itemMap[i.name]) {
          itemMap[i.name] = { name: i.name, qty: 0, rev: 0, cost: 0 };
        }
        itemMap[i.name].qty += qty;
        itemMap[i.name].rev += netRev;
        itemMap[i.name].cost += costTotal;
      });
    });

    const totalSisaBarang = products.reduce((sum, p) => sum + Number(p.stock ?? 0), 0);
    const labaRugi = totalPenjualan - totalModalTerjual;

    const topProducts = Object.values(itemMap)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      totalPenjualan,
      jumlahTransaksi: filteredTx.length,
      totalDiskon,
      hadiahKeluar,
      totalKupon,
      totalBarangTerjual,
      totalSisaBarang,
      totalModalTerjual,
      labaRugi,
      topProducts
    };
  }, [filteredTx, products, productCostMap]);

  const isProfit = stats.labaRugi >= 0;

  return (
    <div className="space-y-4 pb-6">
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
            onClick={() => setFilterType(tab.id)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border-b-2 transition-all ${
              filterType === tab.id
                ? 'bg-slate-900 text-white border-slate-950 shadow-md -translate-y-0.5'
                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70'
            }`}
          >
            {tab.label}
          </button>
        ))}

        {filterType === 'custom' && (
          <div className="flex items-center gap-2 w-full sm:w-auto mt-1 sm:mt-0 sm:ml-auto">
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="input-3d px-2.5 py-1.5 text-xs"
            />
            <span className="text-xs text-slate-400 font-bold">s/d</span>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="input-3d px-2.5 py-1.5 text-xs"
            />
          </div>
        )}
      </div>

      {/* Baris 1: Total Penjualan, Jumlah Transaksi, Total Barang Terjual, Total Sisa Barang */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          className="bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 text-white p-4 rounded-2xl border-b-4 border-emerald-900"
          style={{ boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 12px 24px -6px rgba(5,150,105,0.4)' }}
        >
          <div className="flex items-center justify-between text-emerald-100 text-xs font-bold">
            <span>Total Penjualan</span>
            <TrendingUp className="w-4 h-4" />
          </div>
          <p className="text-lg sm:text-2xl font-extrabold mt-2 tracking-tight">
            {formatRupiah(stats.totalPenjualan)}
          </p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Jumlah Transaksi</span>
            <Receipt className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-lg sm:text-2xl font-extrabold text-slate-900 mt-2">
            {stats.jumlahTransaksi} Nota
          </p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Total Barang Terjual</span>
            <ShoppingBag className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-lg sm:text-2xl font-extrabold text-indigo-700 mt-2">
            {stats.totalBarangTerjual} Pcs
          </p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Total Sisa Barang</span>
            <Package className="w-4 h-4 text-cyan-600" />
          </div>
          <p className="text-lg sm:text-2xl font-extrabold text-cyan-700 mt-2">
            {stats.totalSisaBarang} Pcs
          </p>
        </div>
      </div>

      {/* Baris 2: Total Kupon Undian, Total Diskon, Hadiah Keluar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="card-3d p-4 border-amber-200 bg-gradient-to-r from-amber-50/70 to-white">
          <div className="flex items-center justify-between text-amber-800 text-xs font-bold">
            <span>Total {settings.couponName || 'Kupon Undian'}</span>
            <Ticket className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-amber-900 mt-2">
            {stats.totalKupon} Kupon
          </p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Total Diskon</span>
            <Percent className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-2">
            {formatRupiah(stats.totalDiskon)}
          </p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Hadiah Keluar</span>
            <Gift className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-2">
            {stats.hadiahKeluar} Item
          </p>
        </div>
      </div>

      {/* Panel Khusus Admin: Keuntungan & Kerugian */}
      {isAdmin && (
        <div className="card-3d p-4 border-2 border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 text-white space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-extrabold flex items-center gap-2 text-emerald-400">
              <ShieldCheck className="w-4 h-4" /> Laporan Keuntungan & Kerugian (Khusus Admin)
            </h3>
            <span
              className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ${
                isProfit
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
              }`}
            >
              {isProfit ? 'STATUS: UNTUNG' : 'STATUS: RUGI'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-3">
              <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                <Wallet className="w-3.5 h-3.5 text-blue-400" /> Omzet Penjualan Bersih
              </span>
              <p className="text-base sm:text-lg font-extrabold text-white mt-1">
                {formatRupiah(stats.totalPenjualan)}
              </p>
            </div>

            <div className="bg-slate-800/80 border border-slate-700 rounded-xl p-3">
              <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                <TrendingDown className="w-3.5 h-3.5 text-amber-400" /> Total Modal Barang Terjual
              </span>
              <p className="text-base sm:text-lg font-extrabold text-amber-300 mt-1">
                {formatRupiah(stats.totalModalTerjual)}
              </p>
            </div>

            <div
              className={`rounded-xl p-3 border ${
                isProfit
                  ? 'bg-emerald-950/80 border-emerald-500/50'
                  : 'bg-rose-950/80 border-rose-500/50'
              }`}
            >
              <span className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
                {isProfit ? (
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
                )}
                {isProfit ? 'Keuntungan Bersih' : 'Kerugian Bersih'}
              </span>
              <p
                className={`text-base sm:text-xl font-extrabold mt-1 ${
                  isProfit ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {isProfit
                  ? `+${formatRupiah(stats.labaRugi)}`
                  : `-${formatRupiah(Math.abs(stats.labaRugi))}`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 5 Produk Terlaris */}
      <div className="card-3d p-4">
        <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2 mb-3">
          <Award className="w-4 h-4 text-emerald-600" /> 5 Produk Terlaris
        </h3>
        {stats.topProducts.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">Belum ada data penjualan pada filter ini.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {stats.topProducts.map((item, i) => {
              const itemProfit = item.rev - item.cost;
              return (
                <div key={item.name} className="py-2.5 flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-gradient-to-b from-slate-800 to-slate-950 text-white font-extrabold flex items-center justify-center text-[11px] shadow-sm shrink-0">
                      {i + 1}
                    </span>
                    <span className="font-bold text-slate-800 truncate">{item.name}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-slate-600 font-semibold">{item.qty} terjual</span>
                    <span className="font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/60">
                      {formatRupiah(item.rev)}
                    </span>
                    {isAdmin && (
                      <span
                        className={`font-extrabold px-2 py-0.5 rounded-md text-[11px] ${
                          itemProfit >= 0
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {itemProfit >= 0
                          ? `Laba +${formatRupiah(itemProfit)}`
                          : `Rugi -${formatRupiah(Math.abs(itemProfit))}`}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}