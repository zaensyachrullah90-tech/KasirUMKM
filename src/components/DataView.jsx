import React, { useState, useMemo } from 'react';
import { FileDown, Search, Printer, Pencil, Trash2, Check, X } from 'lucide-react';
import { formatRupiah, formatRibuan, parseRibuan } from '../utils/storage';
import { exportSalesReportPDF, exportReceiptPDF } from '../utils/pdf';

export default function DataView({ transactions, settings, actions, isAdmin }) {
  const [keyword, setKeyword] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('ALL');

  const [editingTxId, setEditingTxId] = useState(null);
  const [editTxForm, setEditTxForm] = useState({ paymentMethod: 'Tunai', discount: '', gift: '', total: '' });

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
        return matchId || matchSummary || matchGift;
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
      paymentMethod: tx.paymentMethod || 'Tunai',
      discount: formatRibuan(tx.discount || 0),
      gift: tx.gift || '-',
      total: formatRibuan(tx.total || 0)
    });
  };

  const saveEditTx = (tx) => {
    const updatedTx = {
      ...tx,
      paymentMethod: editTxForm.paymentMethod,
      discount: parseRibuan(editTxForm.discount),
      gift: editTxForm.gift.trim() || '-',
      total: parseRibuan(editTxForm.total)
    };
    actions.updateTransaction(updatedTx);
    setEditingTxId(null);
  };

  const handleDeleteTx = (tx) => {
    if (!window.confirm(`Hapus transaksi ${tx.id} dan kembalikan stok barangnya?`)) return;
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
              placeholder="Cari ID nota, barang, atau hadiah..."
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
                <th className="p-3">Detail Barang</th>
                <th className="p-3">Promo / Hadiah</th>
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
                        <p className="text-slate-800 font-semibold">{tx.summary}</p>
                        {isEditing ? (
                          <select
                            value={editTxForm.paymentMethod}
                            onChange={e => setEditTxForm({ ...editTxForm, paymentMethod: e.target.value })}
                            className="input-3d mt-1 px-2 py-1 text-[11px] bg-white font-bold"
                          >
                            <option value="Tunai">Tunai</option>
                            <option value="QRIS">QRIS</option>
                            <option value="Transfer">Transfer</option>
                          </select>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">{tx.paymentMethod}</span>
                        )}
                      </td>

                      <td className="p-3">
                        {isEditing ? (
                          <div className="space-y-1 min-w-[120px]">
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
                          </div>
                        ) : (
                          <>
                            {tx.discount > 0 && (
                              <span className="inline-block bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md text-[10px] font-bold mr-1">
                                Disc -{formatRupiah(tx.discount)}
                              </span>
                            )}
                            {tx.gift && tx.gift !== '-' && (
                              <span className="inline-block bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md text-[10px] font-bold">
                                Hadiah: {tx.gift}
                              </span>
                            )}
                            {tx.discount <= 0 && (!tx.gift || tx.gift === '-') && '-'}
                          </>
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
                                title="Simpan"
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