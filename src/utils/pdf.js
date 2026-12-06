import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatRupiah, getWitaDateTime } from './storage';

export function exportReceiptPDF(tx, settings = {}) {
  const doc = new jsPDF({ unit: 'mm', format: [80, 170] });
  const storeName = (settings.storeName || 'TOKO UMKM').toUpperCase();
  const storeAddress = settings.storeAddress || '';

  let y = 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(storeName, 40, y, { align: 'center' });
  y += 4.5;

  if (storeAddress) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(storeAddress, 40, y, { align: 'center' });
    y += 4.5;
  }

  doc.setLineWidth(0.3);
  doc.line(5, y, 75, y);
  y += 4.5;

  doc.setFontSize(8);
  doc.text(`No. Nota : ${tx.id}`, 5, y);
  y += 4;
  doc.text(`Tanggal  : ${tx.date} (${tx.time})`, 5, y);
  y += 4;
  doc.text(`Metode   : ${tx.paymentMethod || 'Tunai'}`, 5, y);
  y += 4;

  if (tx.customerName) {
    doc.text(`Pelanggan: ${tx.customerName}`, 5, y);
    y += 4;
  }

  doc.line(5, y, 75, y);
  y += 4.5;

  (tx.items || []).forEach(item => {
    doc.setFont('helvetica', 'bold');
    doc.text(String(item.name), 5, y);
    y += 3.8;
    doc.setFont('helvetica', 'normal');
    doc.text(`${item.qty} x ${formatRupiah(item.price)}`, 7, y);
    doc.text(formatRupiah(item.qty * item.price), 75, y, { align: 'right' });
    y += 4.5;
  });

  doc.line(5, y, 75, y);
  y += 4.5;

  doc.text('Subtotal:', 5, y);
  doc.text(formatRupiah(tx.subtotal), 75, y, { align: 'right' });
  y += 4;

  if (Number(tx.discount || 0) > 0) {
    doc.text('Diskon:', 5, y);
    doc.text(`-${formatRupiah(tx.discount)}`, 75, y, { align: 'right' });
    y += 4;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('TOTAL BAYAR:', 5, y);
  doc.text(formatRupiah(tx.total), 75, y, { align: 'right' });
  y += 5;

  doc.setFontSize(8);
  if (tx.gift && tx.gift !== '-') {
    doc.text(`Hadiah Gratis: ${tx.gift}`, 5, y);
    y += 4;
  }

  if (Number(tx.couponCount || 0) > 0) {
    doc.text(`Perolehan Kupon: ${tx.couponCount} ${settings.couponName || 'Kupon Undian'}`, 5, y);
    y += 4.5;
  }

  doc.line(5, y, 75, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.text('Terima kasih atas kunjungan Anda!', 40, y, { align: 'center' });

  doc.save(`Struk_${tx.id}.pdf`);
}

export function exportSalesReportPDF(transactions = [], settings = {}, filterLabel = 'Semua Waktu') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { date, time } = getWitaDateTime();
  const storeName = (settings.storeName || 'TOKO UMKM').toUpperCase();
  const storeAddress = settings.storeAddress || 'Kalimantan Selatan';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(storeName, 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(storeAddress, 14, 20);

  doc.setLineWidth(0.6);
  doc.line(14, 23, 196, 23);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('LAPORAN RINCIAN PENJUALAN RESMI', 14, 30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Periode Filter : ${filterLabel}`, 14, 35);
  doc.text(`Waktu Cetak    : ${date} ${time}`, 14, 39.5);

  const totalSales = transactions.reduce((s, t) => s + Number(t.total || 0), 0);
  const totalDiscount = transactions.reduce((s, t) => s + Number(t.discount || 0), 0);
  const totalCoupons = transactions.reduce((s, t) => s + Number(t.couponCount || 0), 0);

  autoTable(doc, {
    startY: 44,
    head: [['No', 'ID Nota', 'Tanggal & Jam', 'Rincian Barang', 'Metode', 'Diskon', 'Total']],
    body: transactions.map((t, idx) => [
      idx + 1,
      t.id,
      `${t.date}\n${t.time}`,
      t.summary || '-',
      t.paymentMethod || 'Tunai',
      formatRupiah(t.discount || 0),
      formatRupiah(t.total || 0)
    ]),
    foot: [[
      '', '', '', `TOTAL (${transactions.length} Nota | ${totalCoupons} Kupon)`, '',
      formatRupiah(totalDiscount),
      formatRupiah(totalSales)
    ]],
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' }
  });

  doc.save(`Laporan_Penjualan_${storeName.replace(/\s+/g, '_')}_${date}.pdf`);
}

export function exportCouponReportPDF(couponItems = [], settings = {}, filterLabel = 'Semua Waktu') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const { date, time } = getWitaDateTime();
  const storeName = (settings.storeName || 'TOKO UMKM').toUpperCase();
  const storeAddress = settings.storeAddress || 'Kalimantan Selatan';
  const couponTitle = (settings.couponName || 'KUPON UNDIAN').toUpperCase();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(storeName, 14, 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(storeAddress, 14, 20);

  doc.setLineWidth(0.6);
  doc.line(14, 23, 196, 23);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`LAPORAN DATA PESERTA & ${couponTitle}`, 14, 30);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`Periode Filter : ${filterLabel}`, 14, 35);
  doc.text(`Waktu Cetak    : ${date} ${time}`, 14, 39.5);

  const totalCoupons = couponItems.reduce(
    (sum, item) => sum + Number(item.couponCount ?? 1),
    0
  );
  const totalBelanja = couponItems.reduce(
    (sum, item) => sum + Number(item.total || 0),
    0
  );

  autoTable(doc, {
    startY: 44,
    head: [['No', 'No. Nota / Kupon', 'Tanggal & Jam', 'Nama Pelanggan', 'No. HP / WA', 'Total Belanja', 'Kupon']],
    body: couponItems.map((item, idx) => [
      idx + 1,
      item.couponCode || item.code || item.txId || item.id || '-',
      `${item.date || '-'}\n${item.time || ''}`,
      item.customerName || 'Pelanggan Umum',
      item.customerPhone || '-',
      formatRupiah(item.total || 0),
      `${Number(item.couponCount ?? 1)} Kupon`
    ]),
    foot: [[
      '', '', '', `TOTAL (${couponItems.length} Data)`, '',
      formatRupiah(totalBelanja),
      `${totalCoupons} Kupon`
    ]],
    styles: { fontSize: 8, cellPadding: 2.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    footStyles: { fillColor: [254, 243, 199], textColor: [120, 53, 15], fontStyle: 'bold' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      5: { halign: 'right' },
      6: { halign: 'center', fontStyle: 'bold' }
    }
  });

  doc.save(`Laporan_Kupon_${storeName.replace(/\s+/g, '_')}_${date}.pdf`);
}

export function exportInventoryPDF(
  enrichedProducts = [],
  settings = {},
  isAdmin = false,
  mode = 'detailed',
  filterKeyword = ''
) {
  const isDetailed = mode === 'detailed';
  const doc = new jsPDF({
    orientation: isDetailed && isAdmin ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const { date, time } = getWitaDateTime();
  const storeName = (settings.storeName || 'TOKO UMKM').toUpperCase();
  const storeAddress = settings.storeAddress || 'Kalimantan Selatan';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(storeName, 14, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(storeAddress, 14, 20);

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.7);
  doc.line(14, 23, pageWidth - 14, 23);
  doc.setLineWidth(0.2);
  doc.line(14, 24.2, pageWidth - 14, 24.2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  const reportTitle = isDetailed
    ? isAdmin
      ? 'LAPORAN RINCIAN LENGKAP DATA BARANG, STOK & KEUNTUNGAN'
      : 'LAPORAN RINCIAN LENGKAP DATA BARANG & STOK'
    : isAdmin
    ? 'LAPORAN REKAPITULASI TOTAL DATA BARANG & KEUNTUNGAN'
    : 'LAPORAN REKAPITULASI TOTAL DATA BARANG & STOK';

  doc.text(reportTitle, 14, 31);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Tanggal & Waktu Cetak : ${date} pukul ${time}`, 14, 36.5);
  doc.text(
    `Jenis Laporan         : ${isDetailed ? 'Rincian Per Item Barang + Total Keseluruhan' : 'Rekapitulasi Total Lengkap'}`,
    14,
    41
  );
  doc.text(
    `Otoritas Akses        : ${isAdmin ? 'Admin Terverifikasi (Termasuk Harga Modal & Laba/Rugi)' : 'Umum / Kasir'}${filterKeyword ? ` | Filter: "${filterKeyword}"` : ''}`,
    14,
    45.5
  );

  const totals = enrichedProducts.reduce(
    (acc, p) => {
      const sisaStok = Number(p.stock ?? 0);
      const terjual = Number(p.soldQty || 0);
      const stokAwal = sisaStok + terjual;
      const hargaModal = Number(p.costPrice || 0);
      const hargaJual = Number(p.price || 0);
      const omzetTerjual = Number(p.soldRevenue || 0);
      const modalTerjual = hargaModal * terjual;
      const modalSisaStok = hargaModal * sisaStok;
      const nilaiJualSisaStok = hargaJual * sisaStok;
      const keuntungan = Number(p.totalProfit ?? (omzetTerjual - modalTerjual));

      acc.jenisBarang += 1;
      acc.stokAwal += stokAwal;
      acc.terjual += terjual;
      acc.sisaStok += sisaStok;
      acc.omzetTerjual += omzetTerjual;
      acc.modalTerjual += modalTerjual;
      acc.modalSisaStok += modalSisaStok;
      acc.nilaiJualSisaStok += nilaiJualSisaStok;
      acc.keuntungan += keuntungan;
      return acc;
    },
    {
      jenisBarang: 0,
      stokAwal: 0,
      terjual: 0,
      sisaStok: 0,
      omzetTerjual: 0,
      modalTerjual: 0,
      modalSisaStok: 0,
      nilaiJualSisaStok: 0,
      keuntungan: 0
    }
  );

  let currentY = 50;

  if (!isDetailed) {
    const summaryRows = [
      ['1', 'Total Jenis / Item Barang Terdaftar', `${totals.jenisBarang} Jenis Barang`, 'Jumlah varian produk aktif'],
      ['2', 'Total Keseluruhan Barang (Stok Awal)', `${totals.stokAwal} Pcs`, 'Akumulasi barang terjual + sisa stok'],
      ['3', 'Total Barang Terjual', `${totals.terjual} Pcs`, 'Total kuantitas keluar dari transaksi'],
      ['4', 'Total Sisa Barang Belum Terjual', `${totals.sisaStok} Pcs`, 'Stok fisik tersedia saat ini'],
      ['5', 'Total Nilai Penjualan Barang', formatRupiah(totals.omzetTerjual), 'Pendapatan dari barang terjual'],
      ['6', 'Potensi Nilai Jual Sisa Stok', formatRupiah(totals.nilaiJualSisaStok), 'Estimasi omzet jika seluruh sisa stok terjual']
    ];

    if (isAdmin) {
      summaryRows.push(
        ['7', 'Total Modal Barang Terjual (HPP)', formatRupiah(totals.modalTerjual), 'Akumulasi harga modal atas barang terjual'],
        ['8', 'Total Modal Sisa Stok Gudang', formatRupiah(totals.modalSisaStok), 'Nilai aset modal pada sisa stok belum terjual'],
        [
          '9',
          totals.keuntungan >= 0 ? 'TOTAL KEUNTUNGAN BERSIH (LABA)' : 'TOTAL KERUGIAN BERSIH (RUGI)',
          totals.keuntungan >= 0
            ? `+${formatRupiah(totals.keuntungan)}`
            : `-${formatRupiah(Math.abs(totals.keuntungan))}`,
          'Selisih Total Penjualan dikurangi Total Modal Terjual'
        ]
      );
    }

    autoTable(doc, {
      startY: currentY,
      head: [['No', 'Uraian Rekapitulasi Data Barang', 'Total / Nilai', 'Keterangan']],
      body: summaryRows,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 3, textColor: [15, 23, 42] },
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12 },
        1: { fontStyle: 'bold', cellWidth: 74 },
        2: { halign: 'right', fontStyle: 'bold', cellWidth: 42 },
        3: { textColor: [71, 85, 105] }
      },
      didParseCell: (data) => {
        if (isAdmin && data.section === 'body' && data.row.index === summaryRows.length - 1) {
          data.cell.styles.fillColor = totals.keuntungan >= 0 ? [209, 250, 229] : [254, 226, 226];
          data.cell.styles.textColor = totals.keuntungan >= 0 ? [6, 95, 70] : [153, 27, 27];
          data.cell.styles.fontStyle = 'bold';
        }
      }
    });

    currentY = doc.lastAutoTable.finalY + 12;
  } else {
    const headCols = isAdmin
      ? [[
          'No',
          'Nama Barang',
          'Kategori',
          'Harga Modal',
          'Harga Jual',
          'Stok Awal',
          'Terjual',
          'Sisa Stok',
          'Total Modal',
          'Total Terjual',
          'Keuntungan'
        ]]
      : [[
          'No',
          'Nama Barang',
          'Kategori',
          'Harga Jual',
          'Stok Awal',
          'Terjual',
          'Sisa Stok',
          'Total Terjual'
        ]];

    const bodyRows = enrichedProducts.map((p, idx) => {
      const sisaStok = Number(p.stock ?? 0);
      const terjual = Number(p.soldQty || 0);
      const stokAwal = sisaStok + terjual;
      const hargaModal = Number(p.costPrice || 0);
      const hargaJual = Number(p.price || 0);
      const omzetTerjual = Number(p.soldRevenue || 0);
      const modalTerjual = hargaModal * terjual;
      const keuntungan = Number(p.totalProfit ?? (omzetTerjual - modalTerjual));

      if (isAdmin) {
        return [
          idx + 1,
          p.name,
          p.category || 'Umum',
          formatRupiah(hargaModal),
          formatRupiah(hargaJual),
          `${stokAwal} Pcs`,
          `${terjual} Pcs`,
          `${sisaStok} Pcs`,
          formatRupiah(modalTerjual),
          formatRupiah(omzetTerjual),
          keuntungan >= 0 ? `+${formatRupiah(keuntungan)}` : `-${formatRupiah(Math.abs(keuntungan))}`
        ];
      }

      return [
        idx + 1,
        p.name,
        p.category || 'Umum',
        formatRupiah(hargaJual),
        `${stokAwal} Pcs`,
        `${terjual} Pcs`,
        `${sisaStok} Pcs`,
        formatRupiah(omzetTerjual)
      ];
    });

    const footRow = isAdmin
      ? [[
          '',
          `TOTAL (${totals.jenisBarang} Item)`,
          '',
          '-',
          '-',
          `${totals.stokAwal} Pcs`,
          `${totals.terjual} Pcs`,
          `${totals.sisaStok} Pcs`,
          formatRupiah(totals.modalTerjual),
          formatRupiah(totals.omzetTerjual),
          totals.keuntungan >= 0
            ? `+${formatRupiah(totals.keuntungan)}`
            : `-${formatRupiah(Math.abs(totals.keuntungan))}`
        ]]
      : [[
          '',
          `TOTAL (${totals.jenisBarang} Item)`,
          '',
          '-',
          `${totals.stokAwal} Pcs`,
          `${totals.terjual} Pcs`,
          `${totals.sisaStok} Pcs`,
          formatRupiah(totals.omzetTerjual)
        ]];

    autoTable(doc, {
      startY: currentY,
      head: headCols,
      body: bodyRows,
      foot: footRow,
      theme: 'grid',
      styles: { fontSize: isAdmin ? 7.5 : 8, cellPadding: 2.2, textColor: [15, 23, 42] },
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold', halign: 'center' },
      footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: isAdmin
        ? {
            0: { halign: 'center', cellWidth: 9 },
            1: { fontStyle: 'bold' },
            2: { halign: 'center' },
            3: { halign: 'right' },
            4: { halign: 'right' },
            5: { halign: 'center' },
            6: { halign: 'center' },
            7: { halign: 'center' },
            8: { halign: 'right' },
            9: { halign: 'right', fontStyle: 'bold' },
            10: { halign: 'right', fontStyle: 'bold' }
          }
        : {
            0: { halign: 'center', cellWidth: 10 },
            1: { fontStyle: 'bold' },
            2: { halign: 'center' },
            3: { halign: 'right' },
            4: { halign: 'center' },
            5: { halign: 'center' },
            6: { halign: 'center' },
            7: { halign: 'right', fontStyle: 'bold' }
          }
    });

    currentY = doc.lastAutoTable.finalY + 10;
  }

  if (currentY > pageHeight - 38) {
    doc.addPage();
    currentY = 20;
  }

  const signX = pageWidth - 72;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`${storeAddress}, ${date}`, signX, currentY);
  doc.text('Mengetahui, Pemilik / Admin Toko', signX, currentY + 4.5);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('( ........................................... )', signX, currentY + 21);

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Dokumen resmi dicetak otomatis oleh sistem ${storeName} pada ${date} ${time}.`,
    14,
    pageHeight - 10
  );

  const modeSlug = isDetailed ? 'Rincian_Lengkap' : 'Rekap_Total';
  doc.save(`Laporan_Data_Barang_${modeSlug}_${storeName.replace(/\s+/g, '_')}_${date}.pdf`);
}