import React, { useState, useMemo, useEffect } from 'react';
import {
  Ticket, Users, CheckCircle2, AlertCircle, Search,
  FileDown, Pencil, Check, X, Phone, User, Trash2,
  Gift, Sparkles, Plus, Trophy, Split, RefreshCw
} from 'lucide-react';
import { formatRupiah, getWitaDateTime } from '../utils/storage';
import { exportCouponReportPDF } from '../utils/pdf';

const STORAGE_MANUAL_COUPONS = 'pos_manual_coupons_v1';
const STORAGE_PRIZES = 'pos_raffle_prizes_v1';
const STORAGE_WINNERS = 'pos_raffle_winners_v1';

export default function KuponView({ transactions, settings, actions, isAdmin }) {
  const today = getWitaDateTime().date;
  const [keyword, setKeyword] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'month' | 'custom'
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'COMPLETE' | 'INCOMPLETE'
  const [viewMode, setViewMode] = useState('nota'); // 'nota' | 'peserta' | 'undi'

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({
    customerName: '',
    customerPhone: '',
    couponCount: 1,
    couponSplits: [] // [{ name: '', phone: '', count: 1 }]
  });

  // =========================================================================
  // STATE TAMBAHAN: KUPON MANUAL & UNDIAN HADIAH (TERISOLASI & AMAN)
  // =========================================================================
  const [manualCoupons, setManualCoupons] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_MANUAL_COUPONS) || '[]');
    } catch {
      return [];
    }
  });

  const [prizes, setPrizes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_PRIZES) || '[]');
    } catch {
      return [];
    }
  });

  const [winners, setWinners] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_WINNERS) || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_MANUAL_COUPONS, JSON.stringify(manualCoupons));
  }, [manualCoupons]);

  useEffect(() => {
    localStorage.setItem(STORAGE_PRIZES, JSON.stringify(prizes));
  }, [prizes]);

  useEffect(() => {
    localStorage.setItem(STORAGE_WINNERS, JSON.stringify(winners));
  }, [winners]);

  // Form Kupon Manual
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState({
    code: '',
    customerName: '',
    customerPhone: '',
    couponCount: 1,
    note: ''
  });

  // Form Hadiah & Animasi Undi (Khusus Admin)
  const [prizeNameInput, setPrizeNameInput] = useState('');
  const [prizeQtyInput, setPrizeQtyInput] = useState(1);
  const [selectedPrizeId, setSelectedPrizeId] = useState('');
  const [isRolling, setIsRolling] = useState(false);
  const [rollingPreview, setRollingPreview] = useState(null);
  const [excludePreviousWinners, setExcludePreviousWinners] = useState(true);

  // =========================================================================
  // LOGIKA ASLI TRANSAKSI KUPON (TIDAK DIUBAH)
  // =========================================================================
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

      const hasSplits = Array.isArray(t.couponSplits) && t.couponSplits.some(s => (s.name || '').trim() && (s.phone || '').trim());
      const hasInfo = Boolean(((t.customerName || '').trim() && (t.customerPhone || '').trim()) || hasSplits);
      if (statusFilter === 'COMPLETE' && !hasInfo) return false;
      if (statusFilter === 'INCOMPLETE' && hasInfo) return false;

      if (q) {
        const matchId = t.id.toLowerCase().includes(q);
        const matchName = (t.customerName || '').toLowerCase().includes(q);
        const matchPhone = (t.customerPhone || '').toLowerCase().includes(q);
        const matchSummary = (t.summary || '').toLowerCase().includes(q);
        const matchSplit = Array.isArray(t.couponSplits) && t.couponSplits.some(
          s => (s.name || '').toLowerCase().includes(q) || (s.phone || '').toLowerCase().includes(q)
        );
        return matchId || matchName || matchPhone || matchSummary || matchSplit;
      }
      return true;
    });
  }, [transactions, keyword, dateFilter, startDate, endDate, statusFilter, today]);

  // Filter kupon manual sesuai keyword & status
  const filteredManualCoupons = useMemo(() => {
    const q = keyword.toLowerCase().trim();
    return manualCoupons.filter(m => {
      if (dateFilter === 'today' && m.date !== today) return false;
      if (dateFilter === 'month' && (!m.date || !m.date.startsWith(today.slice(0, 7)))) return false;
      if (dateFilter === 'custom') {
        if (startDate && m.date < startDate) return false;
        if (endDate && m.date > endDate) return false;
      }

      const hasInfo = Boolean((m.customerName || '').trim() && (m.customerPhone || '').trim());
      if (statusFilter === 'COMPLETE' && !hasInfo) return false;
      if (statusFilter === 'INCOMPLETE' && hasInfo) return false;

      if (q) {
        return (
          (m.code || '').toLowerCase().includes(q) ||
          (m.customerName || '').toLowerCase().includes(q) ||
          (m.customerPhone || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [manualCoupons, keyword, dateFilter, startDate, endDate, statusFilter, today]);

  const stats = useMemo(() => {
    const txKupon = couponTransactions.reduce((s, t) => s + Number(t.couponCount || 0), 0);
    const manualKupon = filteredManualCoupons.reduce((s, m) => s + Number(m.couponCount || 0), 0);
    const totalKupon = txKupon + manualKupon;
    const totalNota = couponTransactions.length + filteredManualCoupons.length;

    const lengkapTx = couponTransactions.filter(t => {
      const hasSplits = Array.isArray(t.couponSplits) && t.couponSplits.some(s => (s.name || '').trim() && (s.phone || '').trim());
      return Boolean(((t.customerName || '').trim() && (t.customerPhone || '').trim()) || hasSplits);
    }).length;

    const lengkapManual = filteredManualCoupons.filter(
      m => (m.customerName || '').trim() && (m.customerPhone || '').trim()
    ).length;

    const lengkap = lengkapTx + lengkapManual;
    const belumLengkap = totalNota - lengkap;
    return { totalKupon, totalNota, lengkap, belumLengkap, manualKupon };
  }, [couponTransactions, filteredManualCoupons]);

  // Rekap akumulasi kupon per peserta (mendukung 1 nota banyak nama + kupon manual)
  const groupedParticipants = useMemo(() => {
    const map = {};

    const addEntry = (rawName, rawPhone, count, belanja, fallbackKey) => {
      const phone = (rawPhone || '').trim();
      const name = (rawName || '').trim();
      const key = phone ? `PHONE:${phone}` : name ? `NAME:${name.toLowerCase()}` : fallbackKey;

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
      map[key].totalKupon += Number(count || 0);
      map[key].totalBelanja += Number(belanja || 0);
      map[key].notaCount += 1;
    };

    couponTransactions.forEach(t => {
      const totalCoupon = Number(t.couponCount || 0);
      const splits = Array.isArray(t.couponSplits) ? t.couponSplits.filter(s => Number(s.count || 0) > 0) : [];

      if (splits.length > 0) {
        const allocated = splits.reduce((acc, s) => acc + Number(s.count || 0), 0);
        splits.forEach((s, i) => {
          addEntry(
            s.name || t.customerName,
            s.phone || t.customerPhone,
            Number(s.count || 0),
            i === 0 ? Number(t.total || 0) : 0,
            `NOTA:${t.id}:SPLIT:${i}`
          );
        });
        const remaining = totalCoupon - allocated;
        if (remaining > 0) {
          addEntry(t.customerName, t.customerPhone, remaining, 0, `NOTA:${t.id}:REM`);
        }
      } else {
        addEntry(t.customerName, t.customerPhone, totalCoupon, Number(t.total || 0), `NOTA:${t.id}`);
      }
    });

    filteredManualCoupons.forEach(m => {
      addEntry(m.customerName, m.customerPhone, Number(m.couponCount || 0), 0, `MANUAL:${m.id}`);
    });

    return Object.values(map).sort((a, b) => b.totalKupon - a.totalKupon);
  }, [couponTransactions, filteredManualCoupons]);

  // =========================================================================
  // EDIT NOTA (MENDUKUNG 1 NAMA ATAU PECAH BANYAK NAMA)
  // =========================================================================
  const startEdit = (tx) => {
    setEditingId(tx.id);
    setEditForm({
      customerName: tx.customerName || '',
      customerPhone: tx.customerPhone || '',
      couponCount: Number(tx.couponCount || 1),
      couponSplits: Array.isArray(tx.couponSplits) ? tx.couponSplits.map(s => ({ ...s })) : []
    });
  };

  const addSplitRow = () => {
    const maxCount = isAdmin
      ? Math.max(0, parseInt(String(editForm.couponCount || '0'), 10) || 0)
      : Number(editForm.couponCount || 1);

    const used = editForm.couponSplits.reduce((s, r) => s + Number(r.count || 0), 0);
    const defaultNewCount = Math.max(1, maxCount - used);

    setEditForm(prev => ({
      ...prev,
      couponSplits: [
        ...prev.couponSplits,
        {
          name: prev.couponSplits.length === 0 ? prev.customerName : '',
          phone: prev.couponSplits.length === 0 ? prev.customerPhone : '',
          count: prev.couponSplits.length === 0 ? 1 : defaultNewCount
        }
      ]
    }));
  };

  const updateSplitRow = (idx, field, value) => {
    setEditForm(prev => {
      const next = [...prev.couponSplits];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, couponSplits: next };
    });
  };

  const removeSplitRow = (idx) => {
    setEditForm(prev => ({
      ...prev,
      couponSplits: prev.couponSplits.filter((_, i) => i !== idx)
    }));
  };

  const saveEdit = (tx) => {
    const nextCouponCount = isAdmin
      ? Math.max(0, parseInt(String(editForm.couponCount || '0'), 10) || 0)
      : Number(tx.couponCount || 0);

    const cleanedSplits = (editForm.couponSplits || [])
      .map(s => ({
        name: (s.name || '').trim(),
        phone: (s.phone || '').trim(),
        count: Math.max(0, parseInt(String(s.count || '0'), 10) || 0)
      }))
      .filter(s => s.count > 0 && (s.name || s.phone));

    const totalSplitCoupons = cleanedSplits.reduce((s, item) => s + item.count, 0);
    if (cleanedSplits.length > 0 && totalSplitCoupons > nextCouponCount) {
      alert(`Total pecahan kupon (${totalSplitCoupons}) melebihi jumlah kupon nota (${nextCouponCount}).`);
      return;
    }

    const primaryName = editForm.customerName.trim() || (cleanedSplits[0]?.name || '');
    const primaryPhone = editForm.customerPhone.trim() || (cleanedSplits[0]?.phone || '');

    actions.updateTransaction({
      ...tx,
      customerName: primaryName,
      customerPhone: primaryPhone,
      couponCount: nextCouponCount,
      couponSplits: cleanedSplits
    });
    setEditingId(null);
  };

  const handleDeleteTx = (tx) => {
    if (!window.confirm(`Hapus transaksi ${tx.id} beserta ${tx.couponCount} kuponnya & kembalikan stok barang?`)) {
      return;
    }
    actions.deleteTransaction(tx.id, true);
  };

  // =========================================================================
  // HANDLER KUPON MANUAL
  // =========================================================================
  const handleAddManualCoupon = (e) => {
    e.preventDefault();
    const count = Math.max(1, parseInt(String(manualForm.couponCount || '1'), 10) || 1);
    const newEntry = {
      id: `MNL-${Date.now()}`,
      code: manualForm.code.trim() || `KUPON-${String(manualCoupons.length + 1).padStart(4, '0')}`,
      customerName: manualForm.customerName.trim(),
      customerPhone: manualForm.customerPhone.trim(),
      couponCount: count,
      note: manualForm.note.trim(),
      date: today,
      time: getWitaDateTime().time || '00:00'
    };
    setManualCoupons(prev => [newEntry, ...prev]);
    setManualForm({ code: '', customerName: '', customerPhone: '', couponCount: 1, note: '' });
    setShowManualModal(false);
  };

  const handleDeleteManualCoupon = (id) => {
    if (!window.confirm('Hapus data kupon manual ini?')) return;
    setManualCoupons(prev => prev.filter(m => m.id !== id));
  };

  // =========================================================================
  // HANDLER UNDIAN & HADIAH (KHUSUS ADMIN)
  // =========================================================================
  const handleAddPrize = (e) => {
    e.preventDefault();
    if (!prizeNameInput.trim()) return;
    const newPrize = {
      id: `PRZ-${Date.now()}`,
      name: prizeNameInput.trim(),
      qty: Math.max(1, parseInt(String(prizeQtyInput || '1'), 10) || 1)
    };
    setPrizes(prev => [...prev, newPrize]);
    if (!selectedPrizeId) setSelectedPrizeId(newPrize.id);
    setPrizeNameInput('');
    setPrizeQtyInput(1);
  };

  const handleDeletePrize = (id) => {
    if (!window.confirm('Hapus hadiah ini?')) return;
    setPrizes(prev => prev.filter(p => p.id !== id));
    if (selectedPrizeId === id) setSelectedPrizeId('');
  };

  // Pool tiket individual untuk diundi (1 kupon = 1 tiket peluang)
  const raffleTicketPool = useMemo(() => {
    const winnerKeys = new Set(
      winners.map(w => (w.customerPhone ? `PHONE:${w.customerPhone}` : `NAME:${w.customerName.toLowerCase()}`))
    );

    const tickets = [];
    const pushTickets = (name, phone, count, sourceRef) => {
      const cleanName = (name || '').trim();
      const cleanPhone = (phone || '').trim();
      if (!cleanName && !cleanPhone) return; // Hanya kupon yang sudah ada identitasnya yang sah diundi

      const participantKey = cleanPhone ? `PHONE:${cleanPhone}` : `NAME:${cleanName.toLowerCase()}`;
      if (excludePreviousWinners && winnerKeys.has(participantKey)) return;

      for (let i = 1; i <= count; i++) {
        tickets.push({
          ticketId: `${sourceRef}#${i}`,
          sourceRef,
          customerName: cleanName || '(Tanpa Nama)',
          customerPhone: cleanPhone || '-',
          participantKey
        });
      }
    };

    transactions.forEach(t => {
      const totalCoupon = Number(t.couponCount || 0);
      if (totalCoupon <= 0) return;

      const splits = Array.isArray(t.couponSplits) ? t.couponSplits.filter(s => Number(s.count || 0) > 0) : [];
      if (splits.length > 0) {
        const allocated = splits.reduce((acc, s) => acc + Number(s.count || 0), 0);
        splits.forEach((s, idx) => {
          pushTickets(s.name || t.customerName, s.phone || t.customerPhone, Number(s.count || 0), `${t.id}-S${idx + 1}`);
        });
        const rem = totalCoupon - allocated;
        if (rem > 0) {
          pushTickets(t.customerName, t.customerPhone, rem, t.id);
        }
      } else {
        pushTickets(t.customerName, t.customerPhone, totalCoupon, t.id);
      }
    });

    manualCoupons.forEach(m => {
      pushTickets(m.customerName, m.customerPhone, Number(m.couponCount || 0), m.code || m.id);
    });

    return tickets;
  }, [transactions, manualCoupons, winners, excludePreviousWinners]);

  const handleDrawRaffle = () => {
    const activePrize = prizes.find(p => p.id === selectedPrizeId) || prizes[0];
    if (!activePrize) {
      alert('Silakan tambahkan dan pilih hadiah terlebih dahulu.');
      return;
    }

    const wonCount = winners.filter(w => w.prizeId === activePrize.id).length;
    if (wonCount >= activePrize.qty) {
      alert(`Kuota pemenang untuk hadiah "${activePrize.name}" sudah penuh (${activePrize.qty}/${activePrize.qty}).`);
      return;
    }

    if (raffleTicketPool.length === 0) {
      alert('Tidak ada kupon peserta yang memenuhi syarat untuk diundi (pastikan nama/no. HP sudah diisi).');
      return;
    }

    setIsRolling(true);
    let ticks = 0;
    const maxTicks = 28;
    const interval = setInterval(() => {
      const rand = raffleTicketPool[Math.floor(Math.random() * raffleTicketPool.length)];
      setRollingPreview(rand);
      ticks += 1;

      if (ticks >= maxTicks) {
        clearInterval(interval);
        const finalWinner = raffleTicketPool[Math.floor(Math.random() * raffleTicketPool.length)];
        setRollingPreview(finalWinner);
        setIsRolling(false);

        setWinners(prev => [
          {
            id: `WIN-${Date.now()}`,
            prizeId: activePrize.id,
            prizeName: activePrize.name,
            customerName: finalWinner.customerName,
            customerPhone: finalWinner.customerPhone,
            ticketId: finalWinner.ticketId,
            drawnAt: `${today} ${getWitaDateTime().time || ''}`
          },
          ...prev
        ]);
      }
    }, 75);
  };

  const handleDeleteWinner = (id) => {
    if (!window.confirm('Batalkan/hapus pemenang ini?')) return;
    setWinners(prev => prev.filter(w => w.id !== id));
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
          {stats.manualKupon > 0 && (
            <p className="text-[11px] opacity-90 mt-0.5">Termasuk {stats.manualKupon} kupon manual</p>
          )}
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Nota / Kupon Terdaftar</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-slate-900 mt-2">{stats.totalNota} Data</p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Data Peserta Lengkap</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-emerald-700 mt-2">{stats.lengkap} Data</p>
        </div>

        <div className="card-3d p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold">
            <span>Belum Isi Nama/HP</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-lg sm:text-xl font-extrabold text-rose-600 mt-2">{stats.belumLengkap} Data</p>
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
              placeholder="Cari nama peserta, nomor telepon, kode kupon, atau ID nota..."
              className="input-3d w-full pl-9 pr-3 py-2 text-xs font-semibold"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowManualModal(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center gap-1.5 border-b-2 border-amber-700 shadow-sm"
            >
              <Plus className="w-4 h-4" /> + Kupon Manual
            </button>
            <button
              onClick={handleExportPDF}
              disabled={couponTransactions.length === 0}
              className="btn-3d-rose flex items-center justify-center gap-2 px-4 py-2 text-xs"
            >
              <FileDown className="w-4 h-4" /> Cetak PDF Kupon ({stats.totalKupon})
            </button>
          </div>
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
            {/* SUB MENU UNDI - HANYA MUNCUL UNTUK ADMIN */}
            {isAdmin && (
              <button
                onClick={() => setViewMode('undi')}
                className={`px-3 py-1.5 text-xs font-bold flex items-center gap-1 ${
                  viewMode === 'undi'
                    ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white'
                    : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                }`}
              >
                <Gift className="w-3.5 h-3.5" /> Undi Hadiah
              </button>
            )}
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

      {/* =====================================================================
          MODE 3: SUB MENU UNDI HADIAH (KHUSUS ADMIN)
         ===================================================================== */}
      {viewMode === 'undi' && isAdmin ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Kolom Kiri: Pengaturan Hadiah oleh Admin */}
          <div className="card-3d p-4 space-y-3">
            <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm border-b border-slate-100 pb-2">
              <Gift className="w-4 h-4 text-purple-600" />
              <span>Daftar Hadiah Undian</span>
            </div>

            <form onSubmit={handleAddPrize} className="space-y-2">
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Nama Hadiah</label>
                <input
                  type="text"
                  required
                  value={prizeNameInput}
                  onChange={e => setPrizeNameInput(e.target.value)}
                  placeholder="Contoh: Kulkas 2 Pintu / Voucher 500rb"
                  className="input-3d w-full px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div className="flex gap-2 items-end">
                <div className="w-24">
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Jumlah</label>
                  <input
                    type="number"
                    min="1"
                    value={prizeQtyInput}
                    onChange={e => setPrizeQtyInput(e.target.value)}
                    className="input-3d w-full px-2.5 py-2 text-xs font-extrabold text-center"
                  />
                </div>
                <button
                  type="submit"
                  className="flex-1 py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center justify-center gap-1 border-b-2 border-purple-800"
                >
                  <Plus className="w-4 h-4" /> Tambah Hadiah
                </button>
              </div>
            </form>

            <div className="space-y-1.5 pt-2 max-h-72 overflow-y-auto">
              {prizes.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Belum ada hadiah ditambahkan.</p>
              ) : (
                prizes.map(p => {
                  const wonCount = winners.filter(w => w.prizeId === p.id).length;
                  const isSelected = (selectedPrizeId || prizes[0]?.id) === p.id;
                  return (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPrizeId(p.id)}
                      className={`p-2.5 rounded-xl border cursor-pointer flex items-center justify-between transition ${
                        isSelected
                          ? 'bg-purple-50 border-purple-400 ring-1 ring-purple-300'
                          : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">{p.name}</p>
                        <p className="text-[11px] font-semibold text-slate-500">
                          Terundi: <span className="text-purple-700 font-bold">{wonCount} / {p.qty}</span> pemenang
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeletePrize(p.id);
                        }}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100"
                        title="Hapus Hadiah"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Kolom Tengah: Mesin Pengundian */}
          <div className="card-3d p-5 flex flex-col justify-between bg-gradient-to-b from-slate-900 to-slate-800 text-white">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4" /> Mesin Undian Kupon
                </span>
                <span className="text-[11px] bg-white/10 px-2.5 py-0.5 rounded-full font-bold">
                  {raffleTicketPool.length} Kupon Siap Diundi
                </span>
              </div>

              <div className="pt-1">
                <label className="text-[11px] text-slate-300 font-semibold block mb-1">Hadiah yang Sedang Diundi:</label>
                <select
                  value={selectedPrizeId || prizes[0]?.id || ''}
                  onChange={e => setSelectedPrizeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-600 text-white text-xs font-extrabold"
                >
                  {prizes.length === 0 && <option value="">-- Tambahkan Hadiah Dulu --</option>}
                  {prizes.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Kuota: {p.qty})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Layar Hasil Kocokan */}
            <div className="my-5 p-5 rounded-2xl bg-gradient-to-br from-amber-500/20 via-purple-500/20 to-slate-900 border border-amber-400/40 text-center space-y-1.5 min-h-[140px] flex flex-col items-center justify-center">
              {rollingPreview ? (
                <>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/30">
                    {rollingPreview.ticketId}
                  </span>
                  <p className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    {rollingPreview.customerName}
                  </p>
                  <p className="text-xs font-bold text-amber-300">{rollingPreview.customerPhone}</p>
                </>
              ) : (
                <p className="text-xs text-slate-400 font-semibold">
                  Klik tombol di bawah untuk mulai mengundi pemenang
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center gap-2 text-[11px] text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={excludePreviousWinners}
                  onChange={e => setExcludePreviousWinners(e.target.checked)}
                  className="rounded"
                />
                <span>Kecualikan peserta yang sudah menang sebelumnya</span>
              </label>

              <button
                onClick={handleDrawRaffle}
                disabled={isRolling || prizes.length === 0 || raffleTicketPool.length === 0}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:opacity-50 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg"
              >
                <RefreshCw className={`w-4 h-4 ${isRolling ? 'animate-spin' : ''}`} />
                {isRolling ? 'MENGACAK KUPON...' : 'MULAI UNDI SEKARANG'}
              </button>
            </div>
          </div>

          {/* Kolom Kanan: Daftar Pemenang */}
          <div className="card-3d p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2 text-slate-900 font-extrabold text-sm">
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>Daftar Pemenang ({winners.length})</span>
              </div>
            </div>

            <div className="space-y-2 max-h-96 overflow-y-auto">
              {winners.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">Belum ada pemenang yang diundi.</p>
              ) : (
                winners.map((w, idx) => (
                  <div key={w.id} className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block text-[10px] font-extrabold px-2 py-0.5 rounded bg-purple-600 text-white mb-1">
                        #{winners.length - idx} • {w.prizeName}
                      </span>
                      <p className="text-xs font-extrabold text-slate-900">{w.customerName}</p>
                      <p className="text-[11px] font-bold text-slate-600">{w.customerPhone}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">Kupon: {w.ticketId} • {w.drawnAt}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteWinner(w.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100"
                      title="Hapus Pemenang"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : viewMode === 'nota' ? (
        /* =====================================================================
           MODE 1: REKAP PER NOTA + KUPON MANUAL (BISA 1 NAMA ATAU PECAH NAMA)
           ===================================================================== */
        <div className="space-y-4">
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
                      const splits = Array.isArray(tx.couponSplits) ? tx.couponSplits : [];
                      const effectiveCouponCount = isEditing ? Number(editForm.couponCount || 0) : Number(tx.couponCount || 0);

                      return (
                        <React.Fragment key={tx.id}>
                          <tr className="hover:bg-amber-50/40">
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
                                    placeholder="Nama pelanggan utama..."
                                    className="w-full bg-transparent text-xs font-bold focus:outline-none"
                                  />
                                </div>
                              ) : splits.length > 0 ? (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800">
                                    <Split className="w-3 h-3" /> {splits.length} Nama Peserta
                                  </span>
                                  {splits.map((s, i) => (
                                    <div key={i} className="text-xs font-extrabold text-slate-900">
                                      • {s.name || '(Tanpa Nama)'} <span className="text-amber-700 font-bold">({s.count} kupon)</span>
                                    </div>
                                  ))}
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
                              ) : splits.length > 0 ? (
                                <div className="space-y-1 pt-4">
                                  {splits.map((s, i) => (
                                    <div key={i} className="text-xs font-bold text-slate-700">
                                      {s.phone || '-'}
                                    </div>
                                  ))}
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
                                  {effectiveCouponCount > 1 && (
                                    <button
                                      type="button"
                                      onClick={addSplitRow}
                                      className="px-2 py-1.5 rounded-lg bg-indigo-100 text-indigo-800 border border-indigo-300 font-bold flex items-center gap-1 hover:bg-indigo-200"
                                      title="Bagi kupon ke beberapa nama berbeda"
                                    >
                                      <Split className="w-3.5 h-3.5" /> + Bagi Nama
                                    </button>
                                  )}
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

                          {/* Baris Pecah Nama (Jika Nota Mendapat Beberapa Kupon & Dipecah ke Beberapa Nama) */}
                          {isEditing && editForm.couponSplits.length > 0 && (
                            <tr className="bg-indigo-50/70">
                              <td colSpan="6" className="p-3">
                                <div className="space-y-2 max-w-3xl">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[11px] font-extrabold text-indigo-900">
                                      Pembagian Kupon ke Beberapa Nama (Total Kupon Nota: {effectiveCouponCount})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={addSplitRow}
                                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                                    >
                                      + Tambah Nama Lain
                                    </button>
                                  </div>
                                  {editForm.couponSplits.map((sp, idx) => (
                                    <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                                      <input
                                        type="text"
                                        value={sp.name}
                                        onChange={e => updateSplitRow(idx, 'name', e.target.value)}
                                        placeholder={`Nama penerima kupon #${idx + 1}`}
                                        className="col-span-5 input-3d px-2.5 py-1.5 text-xs font-bold bg-white"
                                      />
                                      <input
                                        type="tel"
                                        value={sp.phone}
                                        onChange={e => updateSplitRow(idx, 'phone', e.target.value)}
                                        placeholder="No. HP / WA"
                                        className="col-span-4 input-3d px-2.5 py-1.5 text-xs font-bold bg-white"
                                      />
                                      <input
                                        type="number"
                                        min="1"
                                        max={effectiveCouponCount}
                                        value={sp.count}
                                        onChange={e => updateSplitRow(idx, 'count', e.target.value)}
                                        className="col-span-2 input-3d px-2 py-1.5 text-xs font-extrabold text-center bg-white"
                                        title="Jumlah kupon"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => removeSplitRow(idx)}
                                        className="col-span-1 p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200 flex justify-center"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Tabel Daftar Kupon Manual (Jika Ada) */}
          {filteredManualCoupons.length > 0 && (
            <div className="card-3d overflow-hidden">
              <div className="bg-amber-600 text-white px-3.5 py-2 text-xs font-extrabold flex items-center justify-between">
                <span>Daftar Kupon Manual ({filteredManualCoupons.length} Data)</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-amber-50 text-amber-950 border-b border-amber-200">
                    <tr>
                      <th className="p-3">Kode Kupon Manual</th>
                      <th className="p-3">Nama Peserta</th>
                      <th className="p-3">No. Telepon</th>
                      <th className="p-3">Keterangan</th>
                      <th className="p-3 text-center">Jumlah Kupon</th>
                      <th className="p-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredManualCoupons.map(m => (
                      <tr key={m.id} className="hover:bg-amber-50/40">
                        <td className="p-3 font-extrabold text-slate-800">
                          {m.code}
                          <span className="block text-[10px] font-normal text-slate-500">{m.date}</span>
                        </td>
                        <td className="p-3 font-extrabold text-slate-900">{m.customerName || '(Belum diisi)'}</td>
                        <td className="p-3 font-bold text-slate-700">{m.customerPhone || '(Belum diisi)'}</td>
                        <td className="p-3 text-slate-600">{m.note || '-'}</td>
                        <td className="p-3 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 font-extrabold">
                            <Ticket className="w-3.5 h-3.5 text-amber-600" /> {m.couponCount} Kupon
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <button
                            onClick={() => handleDeleteManualCoupon(m.id)}
                            className="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200"
                            title="Hapus Kupon Manual"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* =====================================================================
           MODE 2: REKAP AKUMULASI TOTAL KUPON PER PESERTA
           ===================================================================== */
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

      {/* =====================================================================
          MODAL INPUT KUPON MANUAL
         ===================================================================== */}
      {showManualModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Ticket className="w-4 h-4 text-amber-600" /> Input Kupon Undian Manual
              </h3>
              <button onClick={() => setShowManualModal(false)} className="p-1 rounded-lg bg-slate-100 text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddManualCoupon} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nomor / Kode Kupon Manual (Opsional)</label>
                <input
                  type="text"
                  value={manualForm.code}
                  onChange={e => setManualForm({ ...manualForm, code: e.target.value })}
                  placeholder="Kosongkan untuk nomor otomatis..."
                  className="input-3d w-full px-3 py-2 font-semibold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Nama Peserta *</label>
                <input
                  type="text"
                  required
                  value={manualForm.customerName}
                  onChange={e => setManualForm({ ...manualForm, customerName: e.target.value })}
                  placeholder="Nama lengkap peserta..."
                  className="input-3d w-full px-3 py-2 font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">No. Telepon / WA *</label>
                  <input
                    type="tel"
                    required
                    value={manualForm.customerPhone}
                    onChange={e => setManualForm({ ...manualForm, customerPhone: e.target.value })}
                    placeholder="08xxxxxxxxxx"
                    className="input-3d w-full px-3 py-2 font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Jumlah Kupon</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={manualForm.couponCount}
                    onChange={e => setManualForm({ ...manualForm, couponCount: e.target.value })}
                    className="input-3d w-full px-3 py-2 font-extrabold text-center"
                  />
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Keterangan (Opsional)</label>
                <input
                  type="text"
                  value={manualForm.note}
                  onChange={e => setManualForm({ ...manualForm, note: e.target.value })}
                  placeholder="Contoh: Kupon fisik buku #012"
                  className="input-3d w-full px-3 py-2 font-semibold"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowManualModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold border-b-2 border-amber-700"
                >
                  Simpan Kupon Manual
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}