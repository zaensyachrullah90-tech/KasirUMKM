import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatRupiah, getWitaDateTime } from './storage';

export function exportSalesReportPDF(transactions, settings, filterLabel) {
  const doc = new jsPDF('p', 'mm', 'a4');
  const { date, time } = getWitaDateTime();

  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.storeName || 'LAPORAN PENJUALAN UMKM', 14, 16);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(settings.storeAddress || '', 14, 21);
  doc.text(`Periode Filter: ${filterLabel}`, 14, 27);
  doc.text(`Dicetak pada: ${date} ${time}`, 14, 32);

  const totalOmzet = transactions.reduce((acc, t) => acc + Number(t.total || 0), 0);
  const totalDiskon = transactions.reduce((acc, t) => acc + Number(t.discount || 0), 0);

  doc.setFillColor(241, 245, 249);
  doc.rect(14, 36, 182, 14, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Total Transaksi: ${transactions.length}`, 18, 44);
  doc.text(`Total Diskon: ${formatRupiah(totalDiskon)}`, 75, 44);
  doc.text(`Total Omzet: ${formatRupiah(totalOmzet)}`, 135, 44);

  const rows = transactions.map((t, idx) => [
    idx + 1,
    `${t.date}\n${t.time}`,
    t.summary || (t.items || []).map(i => `${i.name} (${i.qty}x)`).join(', '),
    formatRupiah(t.discount),
    t.gift && t.gift !== '-' ? t.gift : '-',
    formatRupiah(t.total)
  ]);

  autoTable(doc, {
    startY: 54,
    head: [['No', 'Waktu', 'Barang Terjual', 'Diskon', 'Hadiah', 'Total']],
    body: rows,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 30 },
      2: { cellWidth: 64 },
      3: { cellWidth: 24, halign: 'right' },
      4: { cellWidth: 26 },
      5: { cellWidth: 28, halign: 'right', fontStyle: 'bold' }
    }
  });

  doc.save(`Laporan_Penjualan_${date}.pdf`);
}

export function exportCouponReportPDF(couponTransactions, settings, filterLabel) {
  const doc = new jsPDF('p', 'mm', 'a4');
  const { date, time } = getWitaDateTime();

  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text(`REKAP ${String(settings.couponName || 'KUPON UNDIAN').toUpperCase()}`, 14, 16);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text(`${settings.storeName || ''} • ${settings.storeAddress || ''}`, 14, 21);
  doc.text(`Filter: ${filterLabel} | Dicetak: ${date} ${time}`, 14, 26);

  const totalKupon = couponTransactions.reduce((sum, t) => sum + Number(t.couponCount || 0), 0);

  doc.setFillColor(254, 243, 199);
  doc.rect(14, 30, 182, 13, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Total Nota Berkupon: ${couponTransactions.length}`, 18, 38);
  doc.text(`Total Kupon Undian Keluar: ${totalKupon} Kupon`, 105, 38);

  const rows = couponTransactions.map((t, idx) => [
    idx + 1,
    `${t.id}\n${t.date}`,
    t.customerName || '(Belum diisi)',
    t.customerPhone || '(Belum diisi)',
    formatRupiah(t.total),
    `${t.couponCount} Kupon`
  ]);

  autoTable(doc, {
    startY: 47,
    head: [['No', 'Nota & Tgl', 'Nama Peserta', 'No. Telepon', 'Total Belanja', 'Jumlah Kupon']],
    body: rows,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 30 },
      2: { cellWidth: 44, fontStyle: 'bold' },
      3: { cellWidth: 36 },
      4: { cellWidth: 32, halign: 'right' },
      5: { cellWidth: 30, halign: 'center', fontStyle: 'bold' }
    }
  });

  doc.save(`Rekap_Kupon_Undian_${date}.pdf`);
}

export function exportReceiptPDF(tx, settings) {
  const doc = new jsPDF({ unit: 'mm', format: [80, 160] });
  let y = 10;

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(settings.storeName || 'STRUK PENJUALAN', 40, y, { align: 'center' });
  y += 5;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  if (settings.storeAddress) {
    doc.text(settings.storeAddress, 40, y, { align: 'center' });
    y += 4;
  }
  doc.text('------------------------------------------', 40, y, { align: 'center' });
  y += 4;
  doc.text(`No: ${tx.id}`, 6, y);
  y += 4;
  doc.text(`Tgl: ${tx.date} ${tx.time}`, 6, y);
  y += 4;
  if (tx.customerName || tx.customerPhone) {
    doc.text(`Plg: ${tx.customerName || '-'} (${tx.customerPhone || '-'})`, 6, y);
    y += 4;
  }
  doc.text('------------------------------------------', 40, y, { align: 'center' });
  y += 5;

  (tx.items || []).forEach(item => {
    doc.setFont('helvetica', 'bold');
    doc.text(item.name, 6, y);
    y += 4;
    doc.setFont('helvetica', 'normal');
    doc.text(`${item.qty} x ${formatRupiah(item.price)}`, 6, y);
    doc.text(formatRupiah(item.qty * item.price), 74, y, { align: 'right' });
    y += 5;
  });

  doc.text('------------------------------------------', 40, y, { align: 'center' });
  y += 4;
  doc.text('Subtotal:', 6, y);
  doc.text(formatRupiah(tx.subtotal), 74, y, { align: 'right' });
  y += 4;

  if (tx.discount > 0) {
    doc.text('Diskon:', 6, y);
    doc.text(`-${formatRupiah(tx.discount)}`, 74, y, { align: 'right' });
    y += 4;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('TOTAL:', 6, y);
  doc.text(formatRupiah(tx.total), 74, y, { align: 'right' });
  y += 5;

  if (tx.gift && tx.gift !== '-') {
    doc.setFontSize(8);
    doc.text(`Hadiah Gratis: ${tx.gift}`, 6, y);
    y += 4;
  }

  if (Number(tx.couponCount || 0) > 0) {
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Dapat ${tx.couponCount} ${settings.couponName || 'Kupon Undian'}`, 6, y);
    y += 5;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Terima kasih atas kunjungan Anda!', 40, y + 3, { align: 'center' });

  doc.save(`Struk_${tx.id}.pdf`);
}