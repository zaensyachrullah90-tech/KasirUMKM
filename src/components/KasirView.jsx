import React, { useState, useMemo } from 'react';
import {
  Search, Plus, Minus, Trash2, Gift, Percent,
  CheckCircle2, Printer, ShoppingBag, Sparkles, Ticket, User, Phone
} from 'lucide-react';
import { formatRupiah, getWitaDateTime } from '../utils/storage';
import { exportReceiptPDF } from '../utils/pdf';

export default function KasirView({ products, settings, actions }) {
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('Tunai');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [lastTx, setLastTx] = useState(null);

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return products;
    return products.filter(p => p.name.toLowerCase().includes(q));
  }, [products, search]);

  const addToCart = (product) => {
    setCart(prev => {
      const idx = prev.findIndex(item => item.id === product.id);
      if (idx > -1) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], qty: updated[idx].qty + 1 };
        return updated;
      }
      return [...prev, { id: product.id, name: product.name, price: Number(product.price), qty: 1 }];
    });
  };

  const updateQty = (id, delta) => {
    setCart(prev =>
      prev
        .map(item => (item.id === id ? { ...item, qty: item.qty + delta } : item))
        .filter(item => item.qty > 0)
    );
  };

  const summary = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
    let discount = 0;

    const discEnabled = String(settings.discountEnabled) === 'true';
    const discMin = Number(settings.discountMinSpend || 0);
    const discVal = Number(settings.discountValue || 0);

    if (discEnabled && subtotal > 0 && subtotal >= discMin) {
      if (settings.discountType === 'percent') {
        discount = Math.round((subtotal * discVal) / 100);
      } else {
        discount = Math.min(subtotal, discVal);
      }
    }

    const total = Math.max(0, subtotal - discount);

    const giftEnabled = String(settings.giftEnabled) === 'true';
    const giftMin = Number(settings.giftMinSpend || 0);
    const eligibleGift = giftEnabled && subtotal >= giftMin && subtotal > 0;
    const giftName = eligibleGift ? settings.giftName : '-';
    const remainingForGift = giftEnabled && !eligibleGift && subtotal > 0 ? Math.max(0, giftMin - subtotal) : 0;

    // Hitung Kupon Undian Otomatis
    const couponEnabled = String(settings.couponEnabled) === 'true';
    const couponMin = Math.max(1, Number(settings.couponMinSpend || 50000));
    let couponCount = 0;
    if (couponEnabled && total >= couponMin && total > 0) {
      couponCount = settings.couponMode === 'single' ? 1 : Math.floor(total / couponMin);
    }
    const remainingForCoupon =
      couponEnabled && couponCount === 0 && total > 0 ? Math.max(0, couponMin - total) : 0;

    return {
      subtotal,
      discount,
      total,
      eligibleGift,
      giftName,
      remainingForGift,
      couponCount,
      remainingForCoupon
    };
  }, [cart, settings]);

  const handleCheckout = () => {
    if (cart.length === 0) return;
    const { date, time, timestamp } = getWitaDateTime();
    const tx = {
      id: `TRX-${String(timestamp).slice(-6)}`,
      date,
      time,
      summary: cart.map(i => `${i.name} (${i.qty}x)`).join(', '),
      items: cart,
      subtotal: summary.subtotal,
      discount: summary.discount,
      total: summary.total,
      gift: summary.giftName,
      paymentMethod,
      couponCount: summary.couponCount,
      customerName: summary.couponCount > 0 ? customerName.trim() : '',
      customerPhone: summary.couponCount > 0 ? customerPhone.trim() : ''
    };

    actions.addTransaction(tx);
    setLastTx(tx);
    setCart([]);
    setCustomerName('');
    setCustomerPhone('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      <div className="lg:col-span-7 space-y-3">
        <div className="card-3d p-2">
          <div className="relative">
            <Search className="w-4 h-4 text-emerald-600 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari barang cepat (tanpa ketik panjang)..."
              className="input-3d w-full pl-10 pr-4 py-2.5 text-sm"
            />
          </div>
        </div>

        {products.length === 0 ? (
          <div className="card-3d p-8 text-center text-slate-500 text-sm">
            Belum ada data barang. Masuk ke menu <b>Data Barang</b> atau <b>Pengaturan</b> (kode admin) untuk menambah barang.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {filteredProducts.map((prod) => {
              const inCart = cart.find(c => c.id === prod.id);
              const sisa = Number(prod.stock ?? 0);
              return (
                <button
                  key={prod.id}
                  onClick={() => addToCart(prod)}
                  className="tile-3d p-3.5 text-left flex flex-col justify-between relative min-h-[96px]"
                >
                  {inCart && (
                    <span className="absolute -top-2 -right-2 bg-gradient-to-b from-emerald-500 to-emerald-700 text-white text-xs font-extrabold w-7 h-7 rounded-full flex items-center justify-center shadow-lg border-2 border-white">
                      {inCart.qty}
                    </span>
                  )}
                  <span className="font-bold text-slate-800 text-sm line-clamp-2 leading-snug">{prod.name}</span>
                  <div className="mt-2.5 flex items-center justify-between gap-1 flex-wrap">
                    <span className="px-2 py-1 rounded-lg bg-emerald-50 border border-emerald-200/70 text-emerald-700 font-extrabold text-xs">
                      {formatRupiah(prod.price)}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        sisa <= 0
                          ? 'bg-rose-100 text-rose-700'
                          : sisa <= 5
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      Sisa: {sisa}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-3">
        {lastTx && (
          <div className="card-3d bg-gradient-to-r from-emerald-50 to-teal-50 border-emerald-200 p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-900 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>
                Tersimpan ({lastTx.time})
                {lastTx.couponCount > 0 ? ` • +${lastTx.couponCount} Kupon` : ''}
              </span>
            </div>
            <button
              onClick={() => exportReceiptPDF(lastTx, settings)}
              className="btn-3d-emerald flex items-center gap-1.5 px-3 py-1.5 text-xs"
            >
              <Printer className="w-3.5 h-3.5" /> Struk PDF
            </button>
          </div>
        )}

        <div className="card-3d p-4 space-y-3.5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <h2 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-md">
                <ShoppingBag className="w-3.5 h-3.5" />
              </span>
              Keranjang Kasir
            </h2>
            {cart.length > 0 && (
              <button onClick={() => setCart([])} className="text-xs font-semibold text-rose-500 hover:text-rose-600 flex items-center gap-1">
                <Trash2 className="w-3.5 h-3.5" /> Kosongkan
              </button>
            )}
          </div>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <p className="text-center text-slate-400 text-xs py-7">Ketuk kartu barang di samping untuk mulai transaksi</p>
            ) : (
              cart.map(item => (
                <div key={item.id} className="flex items-center justify-between bg-slate-50/90 border border-slate-200/70 p-2.5 rounded-xl shadow-sm">
                  <div className="min-w-0 pr-2">
                    <p className="text-xs font-bold text-slate-800 truncate">{item.name}</p>
                    <p className="text-xs font-semibold text-emerald-700">{formatRupiah(item.price * item.qty)}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => updateQty(item.id, -1)}
                      className="w-7 h-7 rounded-lg bg-white border border-slate-200 border-b-2 flex items-center justify-center active:translate-y-0.5 shadow-sm"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-extrabold">{item.qty}</span>
                    <button
                      onClick={() => updateQty(item.id, 1)}
                      className="w-7 h-7 rounded-lg bg-gradient-to-b from-emerald-500 to-emerald-600 border-b-2 border-emerald-800 text-white flex items-center justify-center active:translate-y-0.5 shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {summary.eligibleGift && (
            <div className="bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-300/80 border-b-2 text-amber-900 p-2.5 rounded-xl text-xs flex items-center gap-2 font-semibold shadow-sm">
              <Gift className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Dapat Hadiah Gratis: <b>{summary.giftName}</b></span>
            </div>
          )}
          {summary.remainingForGift > 0 && (
            <div className="bg-slate-50 border border-slate-200/70 text-slate-600 p-2 rounded-xl text-[11px] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Tambah <b>{formatRupiah(summary.remainingForGift)}</b> lagi untuk hadiah <b>{settings.giftName}</b></span>
            </div>
          )}

          {/* Info Kupon Undian + Input Nama & No. Telepon */}
          {summary.couponCount > 0 && (
            <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-300 border-b-2 p-3 rounded-xl space-y-2 shadow-sm">
              <div className="flex items-center justify-between text-xs font-extrabold text-amber-900">
                <span className="flex items-center gap-1.5">
                  <Ticket className="w-4 h-4 text-amber-600" />
                  Dapat {summary.couponCount} {settings.couponName || 'Kupon Undian'}!
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="input-3d bg-white flex items-center px-2.5 py-1.5">
                  <User className="w-3.5 h-3.5 text-slate-400 mr-1.5 shrink-0" />
                  <input
                    type="text"
                    value={customerName}
                    onChange={e => setCustomerName(e.target.value)}
                    placeholder="Nama Peserta..."
                    className="w-full bg-transparent text-xs font-bold focus:outline-none"
                  />
                </div>
                <div className="input-3d bg-white flex items-center px-2.5 py-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400 mr-1.5 shrink-0" />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={e => setCustomerPhone(e.target.value)}
                    placeholder="No. Telepon / WA..."
                    className="w-full bg-transparent text-xs font-bold focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
          {summary.remainingForCoupon > 0 && (
            <div className="bg-slate-50 border border-slate-200/70 text-slate-600 p-2 rounded-xl text-[11px] flex items-center gap-1.5">
              <Ticket className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Tambah <b>{formatRupiah(summary.remainingForCoupon)}</b> lagi untuk 1 <b>{settings.couponName || 'Kupon Undian'}</b></span>
            </div>
          )}

          <div className="bg-slate-900 text-white rounded-2xl p-3.5 space-y-1.5 text-xs shadow-inner">
            <div className="flex justify-between text-slate-300">
              <span>Subtotal</span>
              <span className="font-semibold">{formatRupiah(summary.subtotal)}</span>
            </div>
            {summary.discount > 0 && (
              <div className="flex justify-between text-emerald-400 font-semibold">
                <span className="flex items-center gap-1"><Percent className="w-3 h-3" /> Diskon Otomatis</span>
                <span>-{formatRupiah(summary.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-white pt-1.5 border-t border-slate-700/80">
              <span>Total Bayar</span>
              <span className="text-emerald-400">{formatRupiah(summary.total)}</span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-0.5">
            {['Tunai', 'QRIS', 'Transfer'].map(m => (
              <button
                key={m}
                onClick={() => setPaymentMethod(m)}
                className={`py-2 rounded-xl text-xs font-bold border-b-2 transition-all ${
                  paymentMethod === m
                    ? 'bg-slate-900 text-white border-slate-950 shadow-md -translate-y-0.5'
                    : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/70'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <button
            disabled={cart.length === 0}
            onClick={handleCheckout}
            className="btn-3d-emerald w-full py-3.5 text-sm"
          >
            Simpan Transaksi Otomatis
          </button>
        </div>
      </div>
    </div>
  );
}