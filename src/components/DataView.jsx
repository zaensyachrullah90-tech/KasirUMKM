import React, { useState, useMemo } from 'react';
import { FileDown, Search, Printer, Pencil, Trash2, Check, X, Ticket } from 'lucide-react';
import { formatRupiah, formatRibuan, parseRibuan } from '../utils/storage';
import { exportSalesReportPDF, exportReceiptPDF } from '../utils/pdf';

export default function DataView({ transactions, settings, actions, isAdmin }) {
  const [keyword, setKeyword] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');

  const [editingTxId, setEditingTxId] = useState(null);
  const [editTxForm, setEditTxForm] = useState({
    items: [],
    paymentMethod: 'Tunai',
    discount: '0',
    gift: '-',
    total: '0',
    couponCount: 0,
    customerName: '',
    customerPhone: ''
  });

  const filtered = useMemo(() => {
    const q = keyword.toLowerCase().trim();
    return transactions.filter(t => {
      if (startDate && t.date < startDate) return false;
      if (endDate && t.date > endDate) return false;
      if (paymentFilter !== 'ALL' && t.paymentMethod !== paymentFilter) return false;
      if (q) {
        const matchId = t.id.toLowerCase().includes(q);
        const matchSummary = (t.summary || '').toLowerCase().includes(q);
        const matchGift = (t.gift || '').toLowerCase().includes(q);
        const matchCustomer = (t.customerName || '').toLowerCase().includes(q);
        return matchId || matchSummary || matchGift || matchCustomer;
      }
      return true;
    });
  }, [transactions, keyword, startDate, endDate, paymentFilter]);

  const handleExportPDF = () => {
    const label = startDate || endDate
      ? `${startDate || 'Awal'} s/d ${endDate || 'Sekarang'}`
      : 'Semua Data Terfilter';
    exportSalesReportPDF(filtered, settings, label);
  };

  const startEditTx = (tx) => {
    setEditingTxId(tx.id);
    setEditTxForm({
      items: (tx.items || []).map(i => ({ ...i })),
      paymentMethod: tx.paymentMethod || 'Tunai',
      discount: formatRibuan(tx.discount || 0),
      gift: tx.gift || '-',
      total: formatRibuan(tx.total || 0),
      couponCount: Number(tx.couponCount || 0),
      customerName: tx.customerName || '',
      customerPhone: tx.customerPhone || ''
    });
  };

  const handleEditItemQty = (idx, rawQty) => {
    const newQty = Math.max(0, parseInt(String(rawQty || '0'), 10) || 0);
    const nextItems = editTxForm.items.map((item, i) =>
      i === idx ? { ...item, qty: newQty } : item
    );
    const newSubtotal = nextItems.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 0), 0);
    const disc = parseRibuan(editTxForm.discount);
    const nextTotal = Math.max(0, newSubtotal - disc);

    setEditTxForm(prev => ({
      ...prev,
      items: nextItems,
      total: formatRibuan(nextTotal)
    }));
  };

  const saveEditTx = (tx) => {
    const cleanedItems = editTxForm.items.filter(i => Number(i.qty || 0) > 0);
    if (cleanedItems.length === 0) {
      if (window.confirm('Semua qty barang menjadi 0. Hapus transaksi ini & kembalikan semua stok?')) {
        actions.deleteTransaction(tx.id, true);
        setEditingTxId(null);
      }
      return;
    }

    const nextSubtotal = cleanedItems.reduce((s, i) => s + Number(i.price || 0) * Number(i.qty || 0), 0);
    const nextDiscount = parseRibuan(editTxForm.discount);
    const nextTotal = parseRibuan(editTxForm.total);

    const updatedTx = {
      ...tx,
      items: cleanedItems,
      summary: cleanedItems.map(i => `${i.name} (${i.qty}x)`).join(', '),
      subtotal: nextSubtotal,
      discount: nextDiscount,
      total: nextTotal,
      gift: editTxForm.gift.trim() || '-',
      paymentMethod: editTxForm.paymentMethod,
      couponCount: Math.max(0, parseInt(String(editTxForm.couponCount || '0'), 10) || 0),
      customerName: editTxForm.customerName.trim(),
      customerPhone: editTxForm.customerPhone.trim()
    };

    actions.updateTransaction(updatedTx);
    setEditingTxId(null);
  };

  const handleDeleteTx = (tx) => {
    if (!window.confirm(`Hapus transaksi ${tx.id}? Stok barang, pendapatan, dan kupon akan otomatis kembali seperti awal.`)) {
      return;
    }
    actions.deleteTransaction(tx.id, true);
  };

  return (
    <div className="space-y-3.5">
      <div className="card-3d p-3.5 space-y-2.5">
        <div className="flex flex-col sm:flex-row gap-2.5 justify-between">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={keyword}
              onChange={e => setKeyword(e.target.value)}
              placeholder="Cari ID nota, barang, peserta kupon, atau hadiah..."
              className="input-3d w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <button
            onClick={handleExportPDF}
            disabled={filtered.length === 0}
            className="btn-3d-rose flex items-center justify-center gap-2 px-4 py-2 text-xs"
          >
            <FileDown className="w-4 h-4" /> Cetak Laporan PDF ({filtered.length})
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <input
            type="date"
            value={startDate}
            onChange={e => setStartDate(e.target.value)}
            className="input-3d px-2 py-1.5 text-xs"
          />
          <input
            type="date"
            value={endDate}
            onChange={e => setEndDate(e.target.value)}
            className="input-3d px-2 py-1.5 text-xs"
          />
          <select
            value={paymentFilter}
            onChange={e => setPaymentFilter(e.target.value)}
            className="input-3d px-2 py-1.5 text-xs bg-white"
          >
            <option value="ALL">Semua Bayar</option>
            <option value="Tunai">Tunai</option>
            <option value="QRIS">QRIS</option>
            <option value="Transfer">Transfer</option>
          </select>
        </div>
      </div>

      <div className="card-3d overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-gradient-to-r from-slate-900 to-slate-800 text-white">
              <tr>
                <th className="p-3">Waktu (WITA)</th>
                <th className="p-3">Detail Barang & Qty</th>
                <th className="p-3">Promo / Kupon</th>
                <th className="p-3 text-right">Total</th>
                <th className="p-3 text-center">Struk & Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-6 text-center text-slate-400">Tidak ada transaksi ditemukan.</td>
                </tr>
              ) : (
                filtered.map(tx => {
                  const isEditing = editingTxId === tx.id;
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/90">
                      <td className="p-3 whitespace-nowrap">
                        <span className="font-extrabold text-slate-800 block">{tx.id}</span>
                        <span className="text-slate-500 text-[11px]">{tx.date} • {tx.time}</span>
                      </td>

                      <td className="p-3">
                        {isEditing ? (
                          <div className="space-y-1.5 min-w-[170px]">
                            {editTxForm.items.map((item, idx) => (
                              <div key={item.id || idx} className="flex items-center justify-between gap-2 bg-slate-100 px-2 py-1 rounded-lg">
                                <span className="font-semibold text-[11px] truncate">{item.name}</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={item.qty}
                                  onChange={e => handleEditItemQty(idx, e.target.value)}
                                  className="input-3d w-14 px-1.5 py-0.5 text-center font-extrabold text-xs"
                                />
                              </div>
                            ))}
                            <select
                              value={editTxForm.paymentMethod}
                              onChange={e => setEditTxForm({ ...editTxForm, paymentMethod: e.target.value })}
                              className="input-3d w-full px-2 py-1 text-[11px] bg-white font-bold"
                            >
                              <option value="Tunai">Tunai</option>
                              <option value="QRIS">QRIS</option>
                              <option value="Transfer">Transfer</option>
                            </select>
                          </div>
                        ) : (
                          <>
                            <p className="text-slate-800 font-semibold">{tx.summary}</p>
                            <span className="text-[11px] text-slate-400 font-medium">{tx.paymentMethod}</span>
                          </>
                        )}
                      </td>

                      <td className="p-3">
                        {isEditing ? (
                          <div className="space-y-1 min-w-[140px]">
                            <input
                              type="text"
                              value={editTxForm.discount}
                              onChange={e => setEditTxForm({ ...editTxForm, discount: formatRibuan(e.target.value) })}
                              placeholder="Diskon Rp"
                              className="input-3d w-full px-2 py-1 text-[11px]"
                            />
                            <input
                              type="text"
                              value={editTxForm.gift}
                              onChange={e => setEditTxForm({ ...editTxForm, gift: e.target.value })}
                              placeholder="Hadiah"
                              className="input-3d w-full px-2 py-1 text-[11px]"
                            />
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] font-bold text-slate-500">Kupon:</span>
                              <input
                                type="number"
                                min="0"
                                value={editTxForm.couponCount}
                                onChange={e => setEditTxForm({ ...editTxForm, couponCount: e.target.value })}
                                className="input-3d w-14 px-1.5 py-0.5 text-center font-bold text-[11px]"
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {tx.discount > 0 && (
                              <span className="inline-block bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md text-[10px] font-bold">
                                Disc -{formatRupiah(tx.discount)}
                              </span>
                            )}
                            {tx.gift && tx.gift !== '-' && (
                              <span className="inline-block bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md text-[10px] font-bold">
                                Hadiah: {tx.gift}
                              </span>
                            )}
                            {Number(tx.couponCount || 0) > 0 && (
                              <span className="inline-flex items-center gap-0.5 bg-orange-100 text-orange-800 px-2 py-0.5 rounded-md text-[10px] font-bold">
                                <Ticket className="w-3 h-3" /> {tx.couponCount} Kupon
                              </span>
                            )}
                            {tx.discount <= 0 && (!tx.gift || tx.gift === '-') && Number(tx.couponCount || 0) <= 0 && '-'}
                          </div>
                        )}
                      </td>

                      <td className="p-3 text-right font-extrabold text-slate-900 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editTxForm.total}
                            onChange={e => setEditTxForm({ ...editTxForm, total: formatRibuan(e.target.value) })}
                            className="input-3d w-24 px-2 py-1 text-right font-bold text-xs"
                          />
                        ) : (
                          formatRupiah(tx.total)
                        )}
                      </td>

                      <td className="p-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isEditing ? (
                            <>
                              <button
                                onClick={() => saveEditTx(tx)}
                                className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                                title="Simpan & Update Stok/Pendapatan"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingTxId(null)}
                                className="p-1.5 rounded-lg bg-slate-200 text-slate-700"
                                title="Batal"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => exportReceiptPDF(tx, settings)}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700"
                                title="Cetak Struk PDF"
                              >
                                <Printer className="w-3.5 h-3.5" />
                              </button>
                              {isAdmin && (
                                <>
                                  <button
                                    onClick={() => startEditTx(tx)}
                                    className="p-1.5 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 border border-amber-200"
                                    title="Edit Transaksi"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteTx(tx)}
                                    className="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 border border-rose-200"
                                    title="Hapus Transaksi & Kembalikan Stok"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </>
                          )}
                        </div>
                      </td>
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