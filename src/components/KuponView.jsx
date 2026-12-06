import React, { useState, useMemo, useEffect } from 'react';
import {
  Ticket, Users, CheckCircle2, AlertCircle, Search,
  FileDown, Pencil, Check, X, Phone, User, Trash2,
  Sparkles, Gift, Plus, RotateCcw, History, Split, Hash, Trophy
} from 'lucide-react';
import { formatRupiah, getWitaDateTime } from '../utils/storage';
import { exportCouponReportPDF } from '../utils/pdf';

const PRIZES_KEY = 'umkm_pos_raffle_prizes_v1';
const PRIZES_INITIAL_KEY = 'umkm_pos_raffle_prizes_initial_v1';
const WINNERS_KEY = 'umkm_pos_raffle_winners_v1';
const WINNERS_INITIAL_KEY = 'umkm_pos_raffle_winners_initial_v1';
const ALLOCATIONS_KEY = 'umkm_pos_coupon_allocations_v1';
const ALLOCATIONS_INITIAL_KEY = 'umkm_pos_coupon_allocations_initial_v1';
const MANUAL_NUMBERS_KEY = 'umkm_pos_manual_coupon_numbers_v1';
const MANUAL_NUMBERS_INITIAL_KEY = 'umkm_pos_manual_coupon_numbers_initial_v1';
const DRAW_CONFIG_KEY = 'umkm_pos_raffle_draw_config_v1';

const DEFAULT_PRIZES = [
  { id: 'HDH-1', name: 'Hadiah Utama', qty: 1, description: 'Hadiah utama undian' },
  { id: 'HDH-2', name: 'Hadiah Hiburan', qty: 3, description: 'Paket bingkisan menarik' }
];

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function parseNumberToken(val) {
  const str = String(val || '').trim();
  const match = str.match(/(\d+)$/);
  return match ? parseInt(match[1], 10) : null;
}

function formatSequentialNumber(num, prefix = '', padLength = 4) {
  const cleanPrefix = String(prefix || '');
  const digits = String(Math.max(1, num)).padStart(padLength, '0');
  return `${cleanPrefix}${digits}`;
}

export default function KuponView({ transactions = [], settings = {}, actions, isAdmin = false }) {
  const today = getWitaDateTime().date;

  // Filter & mode tampilan utama (kunci mati)
  const [keyword, setKeyword] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'month' | 'custom'
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'COMPLETE' | 'INCOMPLETE'
  const [viewMode, setViewMode] = useState('nota'); // 'nota' | 'peserta'

  // Sub-menu: 'data' (Data Kupon & Peserta) | 'undi' (Khusus Admin)
  const [subMenu, setSubMenu] = useState('data');

  useEffect(() => {
    if (!isAdmin && subMenu === 'undi') {
      setSubMenu('data');
    }
  }, [isAdmin, subMenu]);

  // Edit per nota (kunci mati)
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ customerName: '', customerPhone: '', couponCount: 1 });

  // Alokasi beberapa nama & nomor undian per baris (map: txId -> [{ name, phone, count, startNumber, numbers }])
  const [allocations, setAllocations] = useState(() => {
    const current = readJson(ALLOCATIONS_KEY, {});
    if (!localStorage.getItem(ALLOCATIONS_INITIAL_KEY)) {
      localStorage.setItem(ALLOCATIONS_INITIAL_KEY, JSON.stringify(current));
    }
    return current;
  });

  // Nomor undian manual per transaksi / tiket (map: txId -> [no1, no2, ...])
  const [manualNumbersMap, setManualNumbersMap] = useState(() => {
    const current = readJson(MANUAL_NUMBERS_KEY, {});
    if (!localStorage.getItem(MANUAL_NUMBERS_INITIAL_KEY)) {
      localStorage.setItem(MANUAL_NUMBERS_INITIAL_KEY, JSON.stringify(current));
    }
    return current;
  });

  // Konfigurasi penomoran undian manual & otomatis
  const [drawConfig, setDrawConfig] = useState(() =>
    readJson(DRAW_CONFIG_KEY, {
      prefix: 'UND-',
      startSequence: 1,
      padLength: 4
    })
  );

  const [allocatingTx, setAllocatingTx] = useState(null);
  const [allocRows, setAllocRows] = useState([]);

  // Kupon Manual (mendukung input nomor undian manual / otomatis berurutan)
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualForm, setManualForm] = useState({
    targetTxId: '',
    customerName: '',
    customerPhone: '',
    couponCount: 1,
    manualNumberInput: '',
    note: ''
  });

  // CRUD Hadiah Undian (Khusus Admin)
  const [prizes, setPrizes] = useState(() => {
    const existing = localStorage.getItem(PRIZES_KEY);
    const parsed = existing ? JSON.parse(existing) : DEFAULT_PRIZES;
    if (!localStorage.getItem(PRIZES_INITIAL_KEY)) {
      localStorage.setItem(PRIZES_INITIAL_KEY, JSON.stringify(parsed));
    }
    return parsed;
  });
  const [selectedPrizeId, setSelectedPrizeId] = useState(() => {
    const list = readJson(PRIZES_KEY, DEFAULT_PRIZES);
    return list[0]?.id || '';
  });
  const [prizeForm, setPrizeForm] = useState({ name: '', qty: 1, description: '' });
  const [editingPrizeId, setEditingPrizeId] = useState(null);
  const [editPrizeForm, setEditPrizeForm] = useState({ name: '', qty: 1, description: '' });

  // Riwayat Pemenang Undian & Proses Undi
  const [winners, setWinners] = useState(() => {
    const current = readJson(WINNERS_KEY, []);
    if (!localStorage.getItem(WINNERS_INITIAL_KEY)) {
      localStorage.setItem(WINNERS_INITIAL_KEY, JSON.stringify(current));
    }
    return current;
  });
  const [drawing, setDrawing] = useState(false);
  const [highlightedWinner, setHighlightedWinner] = useState(null);
  const [drawError, setDrawError] = useState('');

  useEffect(() => {
    localStorage.setItem(ALLOCATIONS_KEY, JSON.stringify(allocations));
  }, [allocations]);

  useEffect(() => {
    localStorage.setItem(MANUAL_NUMBERS_KEY, JSON.stringify(manualNumbersMap));
  }, [manualNumbersMap]);

  useEffect(() => {
    localStorage.setItem(DRAW_CONFIG_KEY, JSON.stringify(drawConfig));
  }, [drawConfig]);

  useEffect(() => {
    localStorage.setItem(PRIZES_KEY, JSON.stringify(prizes));
    if (prizes.length > 0 && !prizes.some(p => p.id === selectedPrizeId)) {
      setSelectedPrizeId(prizes[0].id);
    }
  }, [prizes, selectedPrizeId]);

  useEffect(() => {
    localStorage.setItem(WINNERS_KEY, JSON.stringify(winners));
  }, [winners]);

  // Urutan transaksi kronologis agar nomor undian otomatis tersusun rapi dari awal ke akhir
  const chronologicalCouponTxs = useMemo(() => {
    return [...transactions]
      .filter(t => Number(t.couponCount || 0) > 0)
      .reverse();
  }, [transactions]);

  // Hitung nomor undian otomatis & manual secara sinkron untuk semua transaksi berkupon
  const txCouponNumbersMap = useMemo(() => {
    const result = {};
    let nextSeq = Math.max(1, parseInt(String(drawConfig.startSequence || '1'), 10) || 1);
    const prefix = String(drawConfig.prefix || '');
    const padLength = Math.max(1, Math.min(8, parseInt(String(drawConfig.padLength || '4'), 10) || 4));
    const usedNumbers = new Set();

    const reserveUniqueNumber = (candidate) => {
      const trimmed = String(candidate || '').trim();
      if (trimmed && !usedNumbers.has(trimmed)) {
        usedNumbers.add(trimmed);
        const parsedSeq = parseNumberToken(trimmed);
        if (parsedSeq !== null && parsedSeq >= nextSeq) {
          nextSeq = parsedSeq + 1;
        }
        return trimmed;
      }
      while (usedNumbers.has(formatSequentialNumber(nextSeq, prefix, padLength))) {
        nextSeq += 1;
      }
      const generated = formatSequentialNumber(nextSeq, prefix, padLength);
      usedNumbers.add(generated);
      nextSeq += 1;
      return generated;
    };

    chronologicalCouponTxs.forEach(tx => {
      const totalCount = Math.max(0, Number(tx.couponCount || 0));
      const txAlloc = allocations[tx.id];
      const txManualList = Array.isArray(manualNumbersMap[tx.id]) ? manualNumbersMap[tx.id] : [];

      if (Array.isArray(txAlloc) && txAlloc.length > 0) {
        const perRow = txAlloc.map((row, rIdx) => {
          const cnt = Math.max(0, Number(row.count || 0));
          const rowNums = [];
          const rowManuals = Array.isArray(row.numbers)
            ? row.numbers
            : row.manualNumber
            ? String(row.manualNumber).split(',').map(s => s.trim()).filter(Boolean)
            : [];

          for (let i = 0; i < cnt; i++) {
            const explicit = rowManuals[i] || (rIdx === 0 ? txManualList[i] : '');
            rowNums.push(reserveUniqueNumber(explicit));
          }
          return rowNums;
        });
        result[tx.id] = perRow.flat();
        result[`${tx.id}__rows`] = perRow;
      } else {
        const list = [];
        for (let i = 0; i < totalCount; i++) {
          list.push(reserveUniqueNumber(txManualList[i] || ''));
        }
        result[tx.id] = list;
      }
    });

    return result;
  }, [chronologicalCouponTxs, allocations, manualNumbersMap, drawConfig]);

  // Ambil hanya transaksi yang mendapatkan kupon undian (kunci mati)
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

      const txAlloc = allocations[t.id];
      const hasInfo = Array.isArray(txAlloc) && txAlloc.length > 0
        ? txAlloc.every(a => (a.name || '').trim() && (a.phone || '').trim())
        : Boolean((t.customerName || '').trim() && (t.customerPhone || '').trim());

      if (statusFilter === 'COMPLETE' && !hasInfo) return false;
      if (statusFilter === 'INCOMPLETE' && hasInfo) return false;

      if (q) {
        const matchId = (t.id || '').toLowerCase().includes(q);
        const matchName = (t.customerName || '').toLowerCase().includes(q);
        const matchPhone = (t.customerPhone || '').toLowerCase().includes(q);
        const matchSummary = (t.summary || '').toLowerCase().includes(q);
        const nums = txCouponNumbersMap[t.id] || [];
        const matchNum = nums.some(n => String(n).toLowerCase().includes(q));
        const matchAlloc = Array.isArray(txAlloc)
          ? txAlloc.some(
              a =>
                (a.name || '').toLowerCase().includes(q) ||
                (a.phone || '').toLowerCase().includes(q)
            )
          : false;
        return matchId || matchName || matchPhone || matchSummary || matchNum || matchAlloc;
      }
      return true;
    });
  }, [transactions, keyword, dateFilter, startDate, endDate, statusFilter, today, allocations, txCouponNumbersMap]);

  const stats = useMemo(() => {
    const totalKupon = couponTransactions.reduce((s, t) => s + Number(t.couponCount || 0), 0);
    const totalNota = couponTransactions.length;
    const lengkap = couponTransactions.filter(t => {
      const txAlloc = allocations[t.id];
      if (Array.isArray(txAlloc) && txAlloc.length > 0) {
        return txAlloc.every(a => (a.name || '').trim() && (a.phone || '').trim());
      }
      return Boolean((t.customerName || '').trim() && (t.customerPhone || '').trim());
    }).length;
    const belumLengkap = totalNota - lengkap;
    return { totalKupon, totalNota, lengkap, belumLengkap };
  }, [couponTransactions, allocations]);

  // Rekap akumulasi kupon per peserta (mendukung 1 nama atau beberapa nama pada 1 nota)
  const groupedParticipants = useMemo(() => {
    const map = {};

    couponTransactions.forEach(t => {
      const totalTxCoupon = Number(t.couponCount || 0);
      const txAlloc = allocations[t.id];
      const allTxNums = txCouponNumbersMap[t.id] || [];
      const rowNumsList = txCouponNumbersMap[`${t.id}__rows`];

      const entries =
        Array.isArray(txAlloc) && txAlloc.length > 0
          ? txAlloc.map((a, idx) => ({
              name: (a.name || '').trim(),
              phone: (a.phone || '').trim(),
              kupon: Math.max(0, Number(a.count || 0)),
              belanja: Number(t.total || 0),
              numbers: (rowNumsList && rowNumsList[idx]) || []
            }))
          : [
              {
                name: (t.customerName || '').trim(),
                phone: (t.customerPhone || '').trim(),
                kupon: totalTxCoupon,
                belanja: Number(t.total || 0),
                numbers: allTxNums
              }
            ];

      entries.forEach((ent, idx) => {
        const key = ent.phone
          ? `PHONE:${ent.phone}`
          : ent.name
          ? `NAME:${ent.name.toLowerCase()}`
          : `NOTA:${t.id}:${idx}`;

        if (!map[key]) {
          map[key] = {
            key,
            customerName: ent.name || '(Nama Belum Diisi)',
            customerPhone: ent.phone || '(No. HP Belum Diisi)',
            totalKupon: 0,
            totalBelanja: 0,
            notaCount: 0,
            numbers: []
          };
        }
        if (ent.name && map[key].customerName === '(Nama Belum Diisi)') {
          map[key].customerName = ent.name;
        }
        if (ent.phone && map[key].customerPhone === '(No. HP Belum Diisi)') {
          map[key].customerPhone = ent.phone;
        }
        map[key].totalKupon += ent.kupon;
        map[key].numbers = [...map[key].numbers, ...(ent.numbers || [])];
        if (idx === 0) {
          map[key].totalBelanja += ent.belanja;
          map[key].notaCount += 1;
        }
      });
    });

    return Object.values(map).sort((a, b) => b.totalKupon - a.totalKupon);
  }, [couponTransactions, allocations, txCouponNumbersMap]);

  // Set nomor undian yang sudah memenangkan hadiah (1 Nomor Undian = 1 Hadiah saja)
  const wonCouponNumbersSet = useMemo(() => {
    const set = new Set();
    winners.forEach(w => {
      if (w.couponNumber) set.add(String(w.couponNumber).trim());
    });
    return set;
  }, [winners]);

  // Pool nomor undian siap diundi (hanya nomor undian unik yang belum pernah menang)
  const rafflePool = useMemo(() => {
    const pool = [];
    const seenInPool = new Set();

    couponTransactions.forEach(t => {
      const txAlloc = allocations[t.id];
      const allTxNums = txCouponNumbersMap[t.id] || [];
      const rowNumsList = txCouponNumbersMap[`${t.id}__rows`];

      if (Array.isArray(txAlloc) && txAlloc.length > 0) {
        txAlloc.forEach((a, aIdx) => {
          const nums = (rowNumsList && rowNumsList[aIdx]) || [];
          nums.forEach(num => {
            const cleanNum = String(num || '').trim();
            if (!cleanNum || seenInPool.has(cleanNum) || wonCouponNumbersSet.has(cleanNum)) return;
            seenInPool.add(cleanNum);
            pool.push({
              couponNumber: cleanNum,
              txId: t.id,
              customerName: (a.name || t.customerName || 'Peserta Undian').trim(),
              customerPhone: (a.phone || t.customerPhone || '-').trim(),
              total: Number(t.total || 0),
              date: t.date
            });
          });
        });
      } else {
        allTxNums.forEach(num => {
          const cleanNum = String(num || '').trim();
          if (!cleanNum || seenInPool.has(cleanNum) || wonCouponNumbersSet.has(cleanNum)) return;
          seenInPool.add(cleanNum);
          pool.push({
            couponNumber: cleanNum,
            txId: t.id,
            customerName: (t.customerName || 'Peserta Undian').trim(),
            customerPhone: (t.customerPhone || '-').trim(),
            total: Number(t.total || 0),
            date: t.date
          });
        });
      }
    });

    return pool;
  }, [couponTransactions, allocations, txCouponNumbersMap, wonCouponNumbersSet]);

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

    const nextName = editForm.customerName.trim();
    const nextPhone = editForm.customerPhone.trim();

    if (Array.isArray(allocations[tx.id]) && allocations[tx.id].length === 1) {
      setAllocations(prev => ({
        ...prev,
        [tx.id]: [{ ...prev[tx.id][0], name: nextName, phone: nextPhone, count: nextCouponCount }]
      }));
    }

    actions.updateTransaction({
      ...tx,
      customerName: nextName,
      customerPhone: nextPhone,
      couponCount: nextCouponCount
    });
    setEditingId(null);
  };

  const handleDeleteTx = (tx) => {
    if (!window.confirm(`Hapus transaksi ${tx.id} beserta ${tx.couponCount} kuponnya & kembalikan stok barang?`)) {
      return;
    }
    setAllocations(prev => {
      const copy = { ...prev };
      delete copy[tx.id];
      return copy;
    });
    setManualNumbersMap(prev => {
      const copy = { ...prev };
      delete copy[tx.id];
      return copy;
    });
    actions.deleteTransaction(tx.id, true);
  };

  // Buka panel alokasi 1 nama atau beberapa nama + nomor undian manual
  const openAllocation = (tx) => {
    const total = Math.max(1, Number(tx.couponCount || 1));
    const existing = allocations[tx.id];
    const rowNumsList = txCouponNumbersMap[`${tx.id}__rows`];
    const allNums = txCouponNumbersMap[tx.id] || [];

    if (Array.isArray(existing) && existing.length > 0) {
      setAllocRows(
        existing.map((r, idx) => ({
          ...r,
          manualNumberText: (rowNumsList && rowNumsList[idx] ? rowNumsList[idx] : r.numbers || []).join(', ')
        }))
      );
    } else {
      setAllocRows([
        {
          name: tx.customerName || '',
          phone: tx.customerPhone || '',
          count: total,
          manualNumberText: allNums.join(', ')
        }
      ]);
    }
    setAllocatingTx(tx);
  };

  const addAllocationRow = () => {
    setAllocRows(prev => [...prev, { name: '', phone: '', count: 1, manualNumberText: '' }]);
  };

  const removeAllocationRow = (idx) => {
    setAllocRows(prev => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const saveAllocation = () => {
    if (!allocatingTx) return;
    const cleaned = allocRows
      .map(r => {
        const nums = String(r.manualNumberText || '')
          .split(',')
          .map(s => s.trim())
          .filter(Boolean);
        return {
          name: (r.name || '').trim(),
          phone: (r.phone || '').trim(),
          count: Math.max(0, parseInt(String(r.count || '0'), 10) || 0),
          numbers: nums
        };
      })
      .filter(r => r.count > 0);

    const totalAllocated = cleaned.reduce((s, r) => s + r.count, 0);
    const primary = cleaned[0] || { name: '', phone: '' };

    setAllocations(prev => ({
      ...prev,
      [allocatingTx.id]: cleaned
    }));

    setManualNumbersMap(prev => ({
      ...prev,
      [allocatingTx.id]: cleaned.flatMap(r => r.numbers || [])
    }));

    actions.updateTransaction({
      ...allocatingTx,
      customerName: primary.name,
      customerPhone: primary.phone,
      couponCount: isAdmin ? totalAllocated : Number(allocatingTx.couponCount || totalAllocated)
    });

    setAllocatingTx(null);
    setAllocRows([]);
  };

  // Tambah Kupon Manual dengan dukungan input nomor undian manual & otomatis berurutan
  const handleAddManualCoupon = (e) => {
    e.preventDefault();
    const countToAdd = Math.max(1, parseInt(String(manualForm.couponCount || '1'), 10) || 1);
    const name = manualForm.customerName.trim();
    const phone = manualForm.customerPhone.trim();
    const typedNumbers = String(manualForm.manualNumberInput || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    if (manualForm.targetTxId) {
      const target = transactions.find(t => t.id === manualForm.targetTxId);
      if (target) {
        const nextCount = Number(target.couponCount || 0) + countToAdd;
        const nextName = name || target.customerName || '';
        const nextPhone = phone || target.customerPhone || '';

        if (typedNumbers.length > 0) {
          setManualNumbersMap(prev => ({
            ...prev,
            [target.id]: [...(prev[target.id] || []), ...typedNumbers]
          }));
        }

        if (Array.isArray(allocations[target.id]) && allocations[target.id].length > 0) {
          setAllocations(prev => {
            const copy = [...prev[target.id]];
            copy[0] = {
              ...copy[0],
              name: name || copy[0].name,
              phone: phone || copy[0].phone,
              count: Number(copy[0].count || 0) + countToAdd,
              numbers: [...(copy[0].numbers || []), ...typedNumbers]
            };
            return { ...prev, [target.id]: copy };
          });
        }

        actions.updateTransaction({
          ...target,
          customerName: nextName,
          customerPhone: nextPhone,
          couponCount: nextCount
        });
      }
    } else {
      const { date, time } = getWitaDateTime();
      const txId = `KPN-MAN-${Date.now().toString().slice(-6)}`;

      // Jika diinput 1 nomor awal (misal UND-0010) dan kupon > 1, lanjutkan otomatis berurutan
      let expandedNumbers = [...typedNumbers];
      if (typedNumbers.length === 1 && countToAdd > 1) {
        const baseSeq = parseNumberToken(typedNumbers[0]);
        const prefixMatch = typedNumbers[0].match(/^(.*?)(\d+)$/);
        if (baseSeq !== null && prefixMatch) {
          const pfx = prefixMatch[1];
          const pad = prefixMatch[2].length;
          expandedNumbers = Array.from({ length: countToAdd }, (_, idx) =>
            formatSequentialNumber(baseSeq + idx, pfx, pad)
          );
        }
      }

      if (expandedNumbers.length > 0) {
        setManualNumbersMap(prev => ({
          ...prev,
          [txId]: expandedNumbers
        }));
      }

      const manualTx = {
        id: txId,
        date,
        time,
        summary: manualForm.note.trim() || `Kupon Manual (${countToAdd} Kupon)`,
        items: [],
        subtotal: 0,
        discount: 0,
        total: 0,
        gift: '-',
        paymentMethod: 'Kupon Manual',
        couponCount: countToAdd,
        customerName: name,
        customerPhone: phone
      };
      actions.addTransaction(manualTx);
    }

    setManualForm({
      targetTxId: '',
      customerName: '',
      customerPhone: '',
      couponCount: 1,
      manualNumberInput: '',
      note: ''
    });
    setShowManualForm(false);
  };

  // CRUD Hadiah Undian (Khusus Admin)
  const handleAddPrize = (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    const name = prizeForm.name.trim();
    if (!name) return;
    const qty = Math.max(1, parseInt(String(prizeForm.qty || '1'), 10) || 1);
    const item = {
      id: `HDH-${Date.now().toString().slice(-5)}`,
      name,
      qty,
      description: prizeForm.description.trim()
    };
    const next = [...prizes, item];
    setPrizes(next);
    setSelectedPrizeId(item.id);
    setPrizeForm({ name: '', qty: 1, description: '' });
  };

  const startEditPrize = (p) => {
    if (!isAdmin) return;
    setEditingPrizeId(p.id);
    setEditPrizeForm({ name: p.name, qty: Number(p.qty || 1), description: p.description || '' });
  };

  const saveEditPrize = (id) => {
    if (!isAdmin) return;
    setPrizes(prev =>
      prev.map(p =>
        p.id === id
          ? {
              ...p,
              name: editPrizeForm.name.trim() || p.name,
              qty: Math.max(1, parseInt(String(editPrizeForm.qty || '1'), 10) || 1),
              description: editPrizeForm.description.trim()
            }
          : p
      )
    );
    setEditingPrizeId(null);
  };

  const deletePrize = (id) => {
    if (!isAdmin) return;
    setPrizes(prev => prev.filter(p => p.id !== id));
  };

  // Proses Undi: 1 Nomor Undian hanya untuk 1 Hadiah (tidak pernah berulang)
  const handleDrawWinner = () => {
    if (!isAdmin || drawing) return;
    setDrawError('');

    if (rafflePool.length === 0) {
      setDrawError('Tidak ada nomor undian tersisa yang belum memenangkan hadiah.');
      return;
    }

    const prize = prizes.find(p => p.id === selectedPrizeId) || prizes[0];
    if (!prize) {
      setDrawError('Tambahkan atau pilih hadiah terlebih dahulu sebelum mengundi.');
      return;
    }

    const prizeWonCount = winners.filter(w => w.prizeId === prize.id || w.prizeName === prize.name).length;
    if (prizeWonCount >= Number(prize.qty || 1)) {
      setDrawError(`Kuota "${prize.name}" (${prize.qty} hadiah) sudah habis diundi. Pilih hadiah lain atau tambah kuota hadiah.`);
      return;
    }

    setDrawing(true);
    setHighlightedWinner(null);

    let ticks = 0;
    const timer = setInterval(() => {
      const sample = rafflePool[Math.floor(Math.random() * rafflePool.length)];
      setHighlightedWinner(sample);
      ticks += 1;
      if (ticks >= 16) {
        clearInterval(timer);
        const chosen = rafflePool[Math.floor(Math.random() * rafflePool.length)];
        const { date, time } = getWitaDateTime();
        const record = {
          id: `WIN-${Date.now().toString().slice(-6)}`,
          prizeId: prize.id,
          prizeName: prize.name,
          couponNumber: chosen.couponNumber,
          txId: chosen.txId,
          customerName: chosen.customerName || 'Peserta Undian',
          customerPhone: chosen.customerPhone || '-',
          drawnAt: `${date} ${time}`
        };
        setWinners(prev => [record, ...prev]);
        setHighlightedWinner(record);
        setDrawing(false);
      }
    }, 75);
  };

  // Reset & Kembalikan ke Awal (Khusus Admin)
  const handleResetAllRaffle = () => {
    if (!isAdmin) return;
    if (!window.confirm('Reset riwayat pemenang undian, nomor manual & alokasi kupon ke kondisi awal?')) return;
    const initWinners = readJson(WINNERS_INITIAL_KEY, []);
    const initAlloc = readJson(ALLOCATIONS_INITIAL_KEY, {});
    const initManualNums = readJson(MANUAL_NUMBERS_INITIAL_KEY, {});
    setWinners(initWinners);
    setAllocations(initAlloc);
    setManualNumbersMap(initManualNums);
    setHighlightedWinner(null);
    setDrawError('');
    localStorage.setItem(WINNERS_KEY, JSON.stringify(initWinners));
    localStorage.setItem(ALLOCATIONS_KEY, JSON.stringify(initAlloc));
    localStorage.setItem(MANUAL_NUMBERS_KEY, JSON.stringify(initManualNums));
  };

  const handleRestoreInitialPrizes = () => {
    if (!isAdmin) return;
    if (!window.confirm('Kembalikan daftar hadiah undian ke setelan awal?')) return;
    const initPrizes = readJson(PRIZES_INITIAL_KEY, DEFAULT_PRIZES);
    setPrizes(initPrizes);
    localStorage.setItem(PRIZES_KEY, JSON.stringify(initPrizes));
    if (initPrizes[0]) setSelectedPrizeId(initPrizes[0].id);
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

  const activePrize = prizes.find(p => p.id === selectedPrizeId) || prizes[0];
  const activePrizeClaimed = activePrize
    ? winners.filter(w => w.prizeId === activePrize.id || w.prizeName === activePrize.name).length
    : 0;

  return (
    <div className="space-y-4 pb-6">
      {/* Navigasi Sub-Menu: Data Kupon & Sub-Menu Undi (Hanya Muncul Saat Admin Aktif) */}
      <div className="card-3d p-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSubMenu('data')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border-b-2 transition ${
              subMenu === 'data'
                ? 'bg-slate-900 text-white border-slate-950 shadow'
                : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70'
            }`}
          >
            <Ticket className="w-3.5 h-3.5 text-amber-400" /> Data Kupon & Peserta
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setSubMenu('undi')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 border-b-2 transition ${
                subMenu === 'undi'
                  ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white border-rose-800 shadow-md'
                  : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Arena Undi & Hadiah (Admin)
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowManualForm(v => !v)}
          className="btn-3d-emerald px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5"
        >
          <Plus className="w-3.5 h-3.5" /> Kupon Manual
        </button>
      </div>

      {/* Form Input Kupon Manual + Nomor Undian Manual / Otomatis */}
      {showManualForm && (
        <form onSubmit={handleAddManualCoupon} className="card-3d p-4 space-y-3 border-amber-300 bg-amber-50/40">
          <div className="flex items-center justify-between">
            <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Ticket className="w-4 h-4 text-amber-600" /> Tambah Kupon Manual & Nomor Undian
            </h3>
            <button
              type="button"
              onClick={() => setShowManualForm(false)}
              className="p-1 rounded-lg text-slate-500 hover:bg-slate-200/70"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
            <div>
              <label className="block font-bold text-slate-600 mb-1">Tempel ke Nota (Opsional)</label>
              <select
                value={manualForm.targetTxId}
                onChange={e => setManualForm({ ...manualForm, targetTxId: e.target.value })}
                className="input-3d w-full px-2.5 py-2 text-xs font-bold bg-white"
              >
                <option value="">-- Nota Kupon Manual Baru --</option>
                {transactions.slice(0, 50).map(t => (
                  <option key={t.id} value={t.id}>
                    {t.id} ({t.customerName || 'Umum'})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-600 mb-1">Nama Peserta</label>
              <input
                type="text"
                value={manualForm.customerName}
                onChange={e => setManualForm({ ...manualForm, customerName: e.target.value })}
                placeholder="Nama peserta..."
                className="input-3d w-full px-3 py-2 text-xs font-bold bg-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-600 mb-1">No. HP / WA</label>
              <input
                type="tel"
                value={manualForm.customerPhone}
                onChange={e => setManualForm({ ...manualForm, customerPhone: e.target.value })}
                placeholder="08xxxxxxxxxx"
                className="input-3d w-full px-3 py-2 text-xs font-bold bg-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-600 mb-1">Jumlah Kupon</label>
              <input
                type="number"
                min="1"
                required
                value={manualForm.couponCount}
                onChange={e => setManualForm({ ...manualForm, couponCount: e.target.value })}
                className="input-3d w-full px-3 py-2 text-xs font-extrabold text-center bg-white"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-600 mb-1">No. Undian Manual (Opsional)</label>
              <input
                type="text"
                value={manualForm.manualNumberInput}
                onChange={e => setManualForm({ ...manualForm, manualNumberInput: e.target.value })}
                placeholder="Contoh: UND-0005 atau 0005,0006"
                className="input-3d w-full px-2.5 py-2 text-xs font-bold bg-white"
              />
            </div>

            <div className="flex items-end gap-1.5">
              <input
                type="text"
                value={manualForm.note}
                onChange={e => setManualForm({ ...manualForm, note: e.target.value })}
                placeholder="Keterangan..."
                className="input-3d flex-1 px-2.5 py-2 text-xs font-semibold bg-white"
              />
              <button type="submit" className="btn-3d-emerald px-3 py-2 text-xs font-extrabold shrink-0">
                Simpan
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-500">
            Jika nomor undian dikosongkan atau diisi nomor awal, kupon berikutnya otomatis berurutan dan tersinkron dengan sistem.
          </p>
        </form>
      )}

      {/* Panel Alokasi Multi-Nama (Satu Nama atau Beberapa Nama pada 1 Nota) + Nomor Undian */}
      {allocatingTx && (
        <div className="card-3d p-4 space-y-3 border-2 border-amber-400 bg-white">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Split className="w-4 h-4 text-amber-600" />
                Atur Nama & Nomor Undian Nota {allocatingTx.id} (Total Kupon: {allocatingTx.couponCount})
              </h3>
              <p className="text-[11px] text-slate-500">
                Bisa 1 nama atau dibagi ke beberapa nama berbeda. Pisahkan nomor undian manual dengan koma jika lebih dari satu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAllocatingTx(null)}
              className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2">
            {allocRows.map((row, idx) => (
              <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs">
                <div className="sm:col-span-4">
                  <input
                    type="text"
                    value={row.name}
                    onChange={e => {
                      const next = [...allocRows];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setAllocRows(next);
                    }}
                    placeholder={`Nama peserta ke-${idx + 1}...`}
                    className="input-3d w-full px-3 py-1.5 font-bold"
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="tel"
                    value={row.phone}
                    onChange={e => {
                      const next = [...allocRows];
                      next[idx] = { ...next[idx], phone: e.target.value };
                      setAllocRows(next);
                    }}
                    placeholder="No. HP / WA..."
                    className="input-3d w-full px-3 py-1.5 font-bold"
                  />
                </div>
                <div className="sm:col-span-3">
                  <input
                    type="text"
                    value={row.manualNumberText || ''}
                    onChange={e => {
                      const next = [...allocRows];
                      next[idx] = { ...next[idx], manualNumberText: e.target.value };
                      setAllocRows(next);
                    }}
                    placeholder="No. undian (opsional)"
                    className="input-3d w-full px-2.5 py-1.5 font-bold"
                  />
                </div>
                <div className="sm:col-span-1 flex items-center gap-1">
                  <input
                    type="number"
                    min="1"
                    value={row.count}
                    onChange={e => {
                      const next = [...allocRows];
                      next[idx] = { ...next[idx], count: e.target.value };
                      setAllocRows(next);
                    }}
                    className="input-3d w-full px-1.5 py-1.5 text-center font-extrabold"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  {allocRows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeAllocationRow(idx)}
                      className="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200"
                      title="Hapus baris"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={addAllocationRow}
              className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 font-extrabold text-xs flex items-center gap-1 hover:bg-amber-200"
            >
              <Plus className="w-3.5 h-3.5" /> Tambah Nama Lain
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAllocatingTx(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-200 text-slate-700 font-bold text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={saveAllocation}
                className="btn-3d-emerald px-4 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" /> Simpan Alokasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-MENU UNDI SUPER KEREN (KHUSUS ADMIN) */}
      {isAdmin && subMenu === 'undi' ? (
        <div className="space-y-4">
          {/* Panggung Utama Pengundian: 1 Nomor Undian = 1 Hadiah */}
          <div
            className="rounded-3xl p-5 text-white bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 border-b-4 border-amber-500 space-y-4"
            style={{ boxShadow: '0 20px 40px -12px rgba(15, 23, 42, 0.55)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-extrabold px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30">
                  <Trophy className="w-3 h-3" /> Aturan Ketat: 1 Nomor Undian = 1 Hadiah
                </span>
                <h2 className="text-base sm:text-lg font-extrabold mt-1.5 flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-400" /> Arena Pengundian Kupon Super Keren
                </h2>
                <p className="text-xs text-slate-300">
                  Nomor undian tersedia: <strong className="text-emerald-400">{rafflePool.length} Nomor</strong> • Sudah menang (terkunci): <strong className="text-amber-300">{wonCouponNumbersSet.size} Nomor</strong>
                </p>
              </div>

              <button
                type="button"
                onClick={handleResetAllRaffle}
                className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/40 text-xs font-extrabold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset & Kembalikan ke Awal
              </button>
            </div>

            {/* Sinkronisasi Nomor Undian Manual & Otomatis */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-white/5 border border-white/10 rounded-2xl p-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1 flex items-center gap-1">
                  <Hash className="w-3 h-3 text-amber-400" /> Awalan Nomor Undian
                </label>
                <input
                  type="text"
                  value={drawConfig.prefix}
                  onChange={e => setDrawConfig({ ...drawConfig, prefix: e.target.value })}
                  placeholder="UND-"
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700 text-white font-bold focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Nomor Urut Awal Otomatis
                </label>
                <input
                  type="number"
                  min="1"
                  value={drawConfig.startSequence}
                  onChange={e =>
                    setDrawConfig({
                      ...drawConfig,
                      startSequence: Math.max(1, parseInt(String(e.target.value || '1'), 10) || 1)
                    })
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700 text-white font-extrabold focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-300 mb-1">
                  Panjang Digit Nomor
                </label>
                <input
                  type="number"
                  min="1"
                  max="8"
                  value={drawConfig.padLength}
                  onChange={e =>
                    setDrawConfig({
                      ...drawConfig,
                      padLength: Math.max(1, Math.min(8, parseInt(String(e.target.value || '4'), 10) || 4))
                    })
                  }
                  className="w-full px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700 text-white font-extrabold focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {/* Pilih Hadiah & Tombol Undi */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-200 mb-1">
                  Pilih Hadiah yang Sedang Diundi
                  {activePrize && (
                    <span className="ml-2 text-amber-300">
                      (Terundi: {activePrizeClaimed} / {activePrize.qty})
                    </span>
                  )}
                </label>
                <select
                  value={selectedPrizeId}
                  onChange={e => {
                    setSelectedPrizeId(e.target.value);
                    setDrawError('');
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-extrabold focus:outline-none focus:border-amber-400"
                >
                  {prizes.length === 0 ? (
                    <option value="">Belum ada hadiah — tambahkan di bawah</option>
                  ) : (
                    prizes.map(p => {
                      const claimed = winners.filter(w => w.prizeId === p.id || w.prizeName === p.name).length;
                      return (
                        <option key={p.id} value={p.id}>
                          {p.name} — Kuota {claimed}/{p.qty} {p.description ? `(${p.description})` : ''}
                        </option>
                      );
                    })
                  )}
                </select>
              </div>

              <button
                type="button"
                onClick={handleDrawWinner}
                disabled={drawing || rafflePool.length === 0}
                className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 hover:brightness-110 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 transition"
              >
                <Sparkles className={`w-4 h-4 ${drawing ? 'animate-spin' : ''}`} />
                {drawing ? 'Mengacak Nomor...' : 'UNDI 1 NOMOR SEKARANG'}
              </button>
            </div>

            {drawError && (
              <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold">
                {drawError}
              </div>
            )}

            {/* Layar Display Pemenang / Nomor Undian Terpilih */}
            {highlightedWinner && (
              <div className="p-5 rounded-2xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 text-slate-950 shadow-2xl flex flex-col sm:flex-row items-center justify-between gap-3 border-2 border-amber-200">
                <div>
                  <span className="text-[10px] uppercase tracking-widest font-extrabold bg-slate-950 text-amber-300 px-2.5 py-0.5 rounded-full">
                    {drawing ? 'SEDANG MENGACAK NOMOR UNDIAN...' : 'PEMENANG SAH • 1 NOMOR 1 HADIAH'}
                  </span>
                  <div className="flex flex-wrap items-baseline gap-2.5 mt-2">
                    <span className="text-2xl sm:text-3xl font-black tracking-wider bg-white/85 px-3 py-1 rounded-xl border border-amber-900/20">
                      #{highlightedWinner.couponNumber}
                    </span>
                    <span className="text-lg sm:text-xl font-extrabold">
                      {highlightedWinner.customerName || 'Peserta Undian'}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900/85 mt-1">
                    No. HP: {highlightedWinner.customerPhone || '-'} • Nota: {highlightedWinner.txId}
                  </p>
                </div>

                {highlightedWinner.prizeName && (
                  <div className="bg-slate-950 text-amber-300 px-4 py-3 rounded-2xl text-center min-w-[150px] shadow-lg">
                    <span className="text-[10px] uppercase tracking-wider font-bold block text-amber-200/80">
                      Hadiah Diperoleh
                    </span>
                    <span className="text-sm font-extrabold">{highlightedWinner.prizeName}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* CRUD Hadiah Undian (Khusus Admin) */}
          <div className="card-3d p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Gift className="w-4 h-4 text-emerald-600" /> Kelola Hadiah Undian (CRUD Admin)
              </h3>
              <button
                type="button"
                onClick={handleRestoreInitialPrizes}
                className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Kembalikan Hadiah ke Awal
              </button>
            </div>

            <form onSubmit={handleAddPrize} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
              <input
                type="text"
                required
                value={prizeForm.name}
                onChange={e => setPrizeForm({ ...prizeForm, name: e.target.value })}
                placeholder="Nama hadiah undian (contoh: Kulkas / Sepeda / Paket Sembako)..."
                className="input-3d sm:col-span-5 px-3 py-2 font-bold"
              />
              <input
                type="number"
                min="1"
                required
                value={prizeForm.qty}
                onChange={e => setPrizeForm({ ...prizeForm, qty: e.target.value })}
                placeholder="Jumlah"
                className="input-3d sm:col-span-2 px-2 py-2 text-center font-extrabold"
              />
              <input
                type="text"
                value={prizeForm.description}
                onChange={e => setPrizeForm({ ...prizeForm, description: e.target.value })}
                placeholder="Keterangan hadiah..."
                className="input-3d sm:col-span-3 px-3 py-2 font-semibold"
              />
              <button type="submit" className="btn-3d-emerald sm:col-span-2 py-2 px-3 font-extrabold flex items-center justify-center gap-1">
                <Plus className="w-4 h-4" /> Tambah
              </button>
            </form>

            <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden text-xs">
              {prizes.length === 0 ? (
                <p className="p-4 text-center text-slate-400">Belum ada hadiah undian.</p>
              ) : (
                prizes.map(p => {
                  const isEd = editingPrizeId === p.id;
                  const claimed = winners.filter(w => w.prizeId === p.id || w.prizeName === p.name).length;
                  return (
                    <div key={p.id} className="p-3 flex flex-wrap items-center justify-between gap-2 bg-white hover:bg-slate-50">
                      {isEd ? (
                        <div className="flex flex-wrap items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={editPrizeForm.name}
                            onChange={e => setEditPrizeForm({ ...editPrizeForm, name: e.target.value })}
                            className="input-3d px-2.5 py-1 font-bold flex-1 min-w-[140px]"
                          />
                          <input
                            type="number"
                            min="1"
                            value={editPrizeForm.qty}
                            onChange={e => setEditPrizeForm({ ...editPrizeForm, qty: e.target.value })}
                            className="input-3d w-16 px-2 py-1 text-center font-extrabold"
                          />
                          <input
                            type="text"
                            value={editPrizeForm.description}
                            onChange={e => setEditPrizeForm({ ...editPrizeForm, description: e.target.value })}
                            className="input-3d px-2.5 py-1 font-semibold flex-1 min-w-[120px]"
                          />
                        </div>
                      ) : (
                        <div>
                          <span className="font-extrabold text-slate-900">{p.name}</span>
                          <span className="ml-2 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-extrabold text-[11px]">
                            Terundi {claimed}/{p.qty}
                          </span>
                          {p.description && (
                            <span className="block text-[11px] text-slate-500 mt-0.5">{p.description}</span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center gap-1.5">
                        {isEd ? (
                          <>
                            <button
                              type="button"
                              onClick={() => saveEditPrize(p.id)}
                              className="p-1.5 rounded-lg bg-emerald-600 text-white"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPrizeId(null)}
                              className="p-1.5 rounded-lg bg-slate-200 text-slate-700"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditPrize(p)}
                              className="p-1.5 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200"
                              title="Edit Hadiah"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePrize(p.id)}
                              className="p-1.5 rounded-lg bg-rose-100 text-rose-700 hover:bg-rose-200"
                              title="Hapus Hadiah"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Daftar Riwayat Pemenang Undian (1 Nomor = 1 Hadiah) */}
          <div className="card-3d p-4 space-y-2.5">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <History className="w-4 h-4 text-amber-600" /> Daftar Nomor Pemenang Sah ({winners.length})
            </h3>
            {winners.length === 0 ? (
              <p className="text-xs text-slate-400 py-3 text-center">Belum ada nomor undian yang keluar sebagai pemenang.</p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {winners.map((w, i) => (
                  <div key={w.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-amber-300 font-black text-xs">
                        #{w.couponNumber}
                      </span>
                      <div>
                        <span className="font-extrabold text-slate-900">
                          #{winners.length - i} {w.customerName}
                        </span>
                        <span className="text-slate-500 ml-2">({w.customerPhone})</span>
                        <span className="block text-[11px] text-slate-400">
                          Nota: {w.txId} • {w.drawnAt}
                        </span>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-amber-100 text-amber-900 font-extrabold">
                      {w.prizeName}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Kartu Statistik Kupon Undian (Kunci Mati) */}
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

          {/* Filter, Mode Tampilan & Export PDF (Kunci Mati) */}
          <div className="card-3d p-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2.5 justify-between">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={keyword}
                  onChange={e => setKeyword(e.target.value)}
                  placeholder="Cari nama peserta, nomor telepon, no. undian, atau ID nota..."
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

          {/* Mode 1: Rekap Per Nota */}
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
                      <th className="p-3 text-center">Kupon & No. Undian</th>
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
                        const txAlloc = allocations[tx.id];
                        const hasMultiAlloc = Array.isArray(txAlloc) && txAlloc.length > 1;
                        const txNums = txCouponNumbersMap[tx.id] || [];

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
                              ) : hasMultiAlloc ? (
                                <div className="space-y-0.5">
                                  {txAlloc.map((a, idx) => (
                                    <div key={idx} className="text-[11px] font-bold text-slate-800">
                                      {a.name || '(Belum diisi)'}{' '}
                                      <span className="text-amber-700 font-extrabold">({a.count} kupon)</span>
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
                              ) : hasMultiAlloc ? (
                                <div className="space-y-0.5">
                                  {txAlloc.map((a, idx) => (
                                    <div key={idx} className="text-[11px] font-semibold text-slate-600">
                                      {a.phone || '-'}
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

                            <td className="p-3 text-center">
                              {isEditing && isAdmin ? (
                                <input
                                  type="number"
                                  min="0"
                                  value={editForm.couponCount}
                                  onChange={e => setEditForm({ ...editForm, couponCount: e.target.value })}
                                  className="input-3d w-16 px-2 py-1 text-center font-extrabold text-xs"
                                />
                              ) : (
                                <div className="space-y-1">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 font-extrabold">
                                    <Ticket className="w-3 h-3 text-amber-600" />
                                    {tx.couponCount} Kupon
                                  </span>
                                  {txNums.length > 0 && (
                                    <div className="flex flex-wrap justify-center gap-1 max-w-[190px] mx-auto">
                                      {txNums.map(num => {
                                        const isWon = wonCouponNumbersSet.has(num);
                                        return (
                                          <span
                                            key={num}
                                            className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold ${
                                              isWon
                                                ? 'bg-emerald-100 text-emerald-800 line-through'
                                                : 'bg-slate-100 text-slate-700'
                                            }`}
                                          >
                                            {num}
                                          </span>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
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
                                  {Number(tx.couponCount || 0) >= 1 && (
                                    <button
                                      type="button"
                                      onClick={() => openAllocation(tx)}
                                      className="px-2 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold inline-flex items-center gap-1"
                                      title="Atur nama & nomor undian"
                                    >
                                      <Split className="w-3 h-3" /> Multi-Nama/No.
                                    </button>
                                  )}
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
            /* Mode 2: Rekap Akumulasi Total Kupon Per Peserta (Kunci Mati) */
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
        </>
      )}
    </div>
  );
}