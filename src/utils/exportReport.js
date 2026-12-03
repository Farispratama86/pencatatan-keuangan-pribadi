import { formatRupiah, formatMonthYear } from './formatters';

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

const RUPIAH_NUM_FMT = '"Rp "#,##0;-"Rp "#,##0;"Rp 0"';

function applyCellStyle(cell, { font, fill, alignment, border = THIN_BORDER, numFmt } = {}) {
  if (font) cell.font = font;
  if (fill) cell.fill = fill;
  if (alignment) cell.alignment = alignment;
  if (border) cell.border = border;
  if (numFmt) cell.numFmt = numFmt;
}

function buildSummaryMetrics({ budgetAmount, monthlyData, selectedMonth }) {
  const hasBudget = budgetAmount > 0;
  const totalIncome = monthlyData.totalMasuk || 0;
  const totalExpense = monthlyData.totalKeluar || 0;
  const effectiveBudget = hasBudget ? budgetAmount + totalIncome : 0;
  const remaining = hasBudget ? effectiveBudget - totalExpense : 0;
  const isOverBudget = hasBudget && remaining < 0;
  const usedPercent =
    hasBudget && effectiveBudget > 0 ? Math.round((totalExpense / effectiveBudget) * 100) : 0;

  const [year, month] = selectedMonth.split('-').map(Number);
  const daysInMonth = new Date(year, month, 0).getDate();
  const avgExpensePerDay = Math.round(totalExpense / daysInMonth);
  const topCategory = monthlyData.byCategory?.[0] || null;
  const transferCount = monthlyData.monthTxs.filter((t) => t.type === 'pindah').length;

  let budgetStatusText = 'Belum diatur';
  let budgetNote = 'Atur Budget Bulanan di website agar sisa atau minus terhitung otomatis.';

  if (hasBudget) {
    if (isOverBudget) {
      budgetStatusText = 'MINUS / OVER BUDGET';
      budgetNote = `Pengeluaran melebihi total budget aktif sebesar ${formatRupiah(
        Math.abs(remaining)
      )} (${usedPercent}% terpakai). Perlu penyesuaian pengeluaran pada pos terbesar.`;
    } else if (usedPercent >= 80) {
      budgetStatusText = 'HAMPIR HABIS';
      budgetNote = `Budget tersisa ${formatRupiah(
        remaining
      )} (${usedPercent}% terpakai). Harap berhati-hati karena penggunaan sudah mendekati batas.`;
    } else {
      budgetStatusText = 'AMAN';
      budgetNote = `Budget masih aman dengan sisa ${formatRupiah(
        remaining
      )} (${usedPercent}% terpakai dari total dana budget aktif ${formatRupiah(effectiveBudget)}).`;
    }
  }

  return {
    hasBudget,
    budgetAmount,
    totalIncome,
    totalExpense,
    effectiveBudget,
    remaining,
    isOverBudget,
    usedPercent,
    avgExpensePerDay,
    topCategory,
    transferCount,
    budgetStatusText,
    budgetNote,
  };
}

export async function exportMonthlyExcel({ selectedMonth, monthlyData, budgetAmount = 0 }) {
  const ExcelModule = await import('exceljs/dist/exceljs.min.js');
  const ExcelJS = ExcelModule.default || window.ExcelJS;
  if (!ExcelJS) {
    throw new Error('Gagal memuat modul ExcelJS.');
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'CHESSMANN MONEY';
  workbook.created = new Date();

  const monthLabel = formatMonthYear(selectedMonth);
  const metrics = buildSummaryMetrics({ budgetAmount, monthlyData, selectedMonth });
  const sheet = workbook.addWorksheet(`Rekap ${monthLabel}`.slice(0, 31), {
    views: [{ state: 'frozen', ySplit: 2 }],
  });

  sheet.columns = [
    { key: 'no', width: 6 },
    { key: 'date', width: 14 },
    { key: 'time', width: 10 },
    { key: 'type', width: 15 },
    { key: 'category', width: 22 },
    { key: 'note', width: 34 },
    { key: 'method', width: 22 },
    { key: 'amount', width: 19 },
    { key: 'receipt', width: 28 },
  ];

  // 1. JUDUL UTAMA
  sheet.mergeCells('A1:I1');
  const titleCell = sheet.getCell('A1');
  titleCell.value = `LAPORAN KEUANGAN PRIBADI — ${monthLabel.toUpperCase()}`;
  applyCellStyle(titleCell, {
    font: { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } },
    alignment: { vertical: 'middle', horizontal: 'center' },
    border: false,
  });
  sheet.getRow(1).height = 30;

  sheet.mergeCells('A2:I2');
  const subTitleCell = sheet.getCell('A2');
  const printedAt = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date());
  subTitleCell.value = `Sumber: CHESSMANN MONEY  •  Dicetak pada: ${printedAt} WIB  •  Total Transaksi: ${monthlyData.monthTxs.length} catatan`;
  applyCellStyle(subTitleCell, {
    font: { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF065F46' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFECFDF5' } },
    alignment: { vertical: 'middle', horizontal: 'center' },
    border: { bottom: { style: 'medium', color: { argb: 'FF059669' } } },
  });
  sheet.getRow(2).height = 22;

  let rowIdx = 4;

  // 2. SUB-BAGIAN: RINGKASAN BUDGET & ARUS KAS
  sheet.mergeCells(`A${rowIdx}:I${rowIdx}`);
  const summarySectionCell = sheet.getCell(`A${rowIdx}`);
  summarySectionCell.value = '1. RINGKASAN BUDGET BULANAN & STATUS SISA / MINUS';
  applyCellStyle(summarySectionCell, {
    font: { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E293B' } },
    alignment: { vertical: 'middle', horizontal: 'left', indent: 1 },
  });
  sheet.getRow(rowIdx).height = 24;
  rowIdx += 1;

  // Sub-header tabel ringkasan
  sheet.mergeCells(`A${rowIdx}:C${rowIdx}`);
  sheet.mergeCells(`D${rowIdx}:E${rowIdx}`);
  sheet.mergeCells(`F${rowIdx}:I${rowIdx}`);
  sheet.getCell(`A${rowIdx}`).value = 'Komponen';
  sheet.getCell(`D${rowIdx}`).value = 'Nominal';
  sheet.getCell(`F${rowIdx}`).value = 'Keterangan';
  for (let c = 1; c <= 9; c += 1) {
    applyCellStyle(sheet.getRow(rowIdx).getCell(c), {
      font: { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF334155' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } },
      alignment: {
        vertical: 'middle',
        horizontal: c === 4 ? 'right' : 'left',
        indent: c === 1 || c === 6 ? 1 : 0,
      },
    });
  }
  sheet.getRow(rowIdx).height = 20;
  rowIdx += 1;

  const summaryRows = [
    {
      label: 'Budget Awal Bulanan',
      value: metrics.hasBudget ? metrics.budgetAmount : 'Belum diatur',
      note: metrics.hasBudget
        ? `Target budget dasar bulan ${monthLabel}`
        : 'Belum ada target budget yang disimpan',
      bg: 'FFFFFFFF',
      valColor: 'FF0F172A',
    },
    {
      label: 'Tambahan Uang Masuk (+Budget)',
      value: metrics.totalIncome,
      note: 'Otomatis menambah dana budget aktif bulan ini',
      bg: 'FFF0FDF4',
      valColor: 'FF166534',
    },
    {
      label: 'Total Budget Aktif',
      value: metrics.hasBudget ? metrics.effectiveBudget : 'Belum diatur',
      note: 'Budget Awal + Tambahan Uang Masuk',
      bg: 'FFF8FAFC',
      valColor: 'FF0F172A',
      bold: true,
    },
    {
      label: 'Total Pengeluaran (1 Bulan)',
      value: metrics.totalExpense,
      note: `Rata-rata ${formatRupiah(metrics.avgExpensePerDay)}/hari`,
      bg: 'FFFFF1F2',
      valColor: 'FF9F1239',
    },
    {
      label: metrics.isOverBudget ? 'Status Budget: MINUS (Over Budget)' : 'Status Budget: SISA BUDGET',
      value: metrics.hasBudget ? metrics.remaining : '-',
      note: metrics.hasBudget
        ? `${metrics.budgetStatusText} (${metrics.usedPercent}% terpakai)`
        : 'Atur budget agar sisa/minus terhitung',
      bg: !metrics.hasBudget
        ? 'FFF8FAFC'
        : metrics.isOverBudget
        ? 'FFFEE2E2'
        : metrics.usedPercent >= 80
        ? 'FFFEF3C7'
        : 'FFDCFCE7',
      valColor: !metrics.hasBudget
        ? 'FF475569'
        : metrics.isOverBudget
        ? 'FF991B1B'
        : metrics.usedPercent >= 80
        ? 'FF92400E'
        : 'FF166534',
      bold: true,
    },
    {
      label: 'Arus Kas Bersih (Masuk - Keluar)',
      value: monthlyData.selisih,
      note:
        monthlyData.selisih >= 0
          ? 'Surplus kas bulan ini (tidak termasuk pindah saldo)'
          : 'Defisit arus kas bulan ini (keluar > masuk)',
      bg: 'FFFFFFFF',
      valColor: monthlyData.selisih >= 0 ? 'FF166534' : 'FF9F1239',
    },
  ];

  summaryRows.forEach((item) => {
    sheet.mergeCells(`A${rowIdx}:C${rowIdx}`);
    sheet.mergeCells(`D${rowIdx}:E${rowIdx}`);
    sheet.mergeCells(`F${rowIdx}:I${rowIdx}`);

    const cLabel = sheet.getCell(`A${rowIdx}`);
    const cVal = sheet.getCell(`D${rowIdx}`);
    const cNote = sheet.getCell(`F${rowIdx}`);

    cLabel.value = item.label;
    cVal.value = item.value;
    cNote.value = item.note;

    for (let c = 1; c <= 9; c += 1) {
      const cell = sheet.getRow(rowIdx).getCell(c);
      const isValCol = c === 4 || c === 5;
      applyCellStyle(cell, {
        font: {
          name: 'Calibri',
          size: 10,
          bold: Boolean(item.bold || isValCol),
          color: { argb: isValCol ? item.valColor : 'FF1E293B' },
        },
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: item.bg } },
        alignment: {
          vertical: 'middle',
          horizontal: isValCol && typeof item.value === 'number' ? 'right' : 'left',
          indent: c === 1 || c === 6 ? 1 : 0,
        },
        numFmt: isValCol && typeof item.value === 'number' ? RUPIAH_NUM_FMT : undefined,
      });
    }
    sheet.getRow(rowIdx).height = 21;
    rowIdx += 1;
  });

  rowIdx += 1;

  // 3. SUB-BAGIAN: TABEL DAFTAR TRANSAKSI
  sheet.mergeCells(`A${rowIdx}:I${rowIdx}`);
  const txSectionCell = sheet.getCell(`A${rowIdx}`);
  txSectionCell.value = '2. DAFTAR TRANSAKSI BULAN INI';
  applyCellStyle(txSectionCell, {
    font: { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } },
    alignment: { vertical: 'middle', horizontal: 'left', indent: 1 },
  });
  sheet.getRow(rowIdx).height = 24;
  rowIdx += 1;

  const txHeaders = [
    'No',
    'Tanggal',
    'Jam',
    'Tipe',
    'Kategori',
    'Keterangan',
    'Metode / Kantong',
    'Nominal (Rp)',
    'Link Struk',
  ];
  const txHeaderRow = sheet.getRow(rowIdx);
  txHeaders.forEach((h, idx) => {
    const cell = txHeaderRow.getCell(idx + 1);
    cell.value = h;
    applyCellStyle(cell, {
      font: { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF134E4A' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFCCFBF1' } },
      alignment: {
        vertical: 'middle',
        horizontal: idx === 7 ? 'right' : idx === 0 || idx === 1 || idx === 2 || idx === 3 ? 'center' : 'left',
      },
    });
  });
  txHeaderRow.height = 22;
  rowIdx += 1;

  const sortedTxs = [...monthlyData.monthTxs].sort((a, b) => {
    const d = String(a.date_key).localeCompare(String(b.date_key));
    if (d !== 0) return d;
    return String(a.time_str).localeCompare(String(b.time_str));
  });

  if (sortedTxs.length === 0) {
    sheet.mergeCells(`A${rowIdx}:I${rowIdx}`);
    const emptyCell = sheet.getCell(`A${rowIdx}`);
    emptyCell.value = 'Belum ada transaksi pada bulan ini.';
    applyCellStyle(emptyCell, {
      font: { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } },
      alignment: { vertical: 'middle', horizontal: 'center' },
    });
    sheet.getRow(rowIdx).height = 22;
    rowIdx += 1;
  } else {
    sortedTxs.forEach((tx, index) => {
      const row = sheet.getRow(rowIdx);
      const isEven = index % 2 === 1;
      const zebraBg = isEven ? 'FFF8FAFC' : 'FFFFFFFF';
      const typeLabel =
        tx.type === 'keluar' ? 'Uang Keluar' : tx.type === 'masuk' ? 'Uang Masuk' : 'Pindah Saldo';
      const methodLabel =
        tx.type === 'pindah' && tx.to_payment_method
          ? `${tx.payment_method} → ${tx.to_payment_method}`
          : tx.payment_method;
      const hasHttpReceipt = tx.receipt_url && tx.receipt_url.startsWith('http');

      row.getCell(1).value = index + 1;
      row.getCell(2).value = tx.date_key;
      row.getCell(3).value = `${tx.time_str} WIB`;
      row.getCell(4).value = typeLabel;
      row.getCell(5).value = tx.category || (tx.type === 'pindah' ? 'Pindah Saldo' : 'Lainnya');
      row.getCell(6).value = tx.note || '-';
      row.getCell(7).value = methodLabel;
      row.getCell(8).value =
        tx.type === 'keluar' ? -Math.abs(Number(tx.amount)) : Number(tx.amount);
      row.getCell(9).value = hasHttpReceipt ? { text: 'Lihat Struk', hyperlink: tx.receipt_url } : '-';

      const typeColors =
        tx.type === 'keluar'
          ? { bg: 'FFFFE4E6', fg: 'FF9F1239' }
          : tx.type === 'masuk'
          ? { bg: 'FFDCFCE7', fg: 'FF166534' }
          : { bg: 'FFE0F2FE', fg: 'FF075985' };

      for (let c = 1; c <= 9; c += 1) {
        const cell = row.getCell(c);
        const isTypeCol = c === 4;
        const isAmountCol = c === 8;
        const isLinkCol = c === 9 && hasHttpReceipt;
        applyCellStyle(cell, {
          font: {
            name: 'Calibri',
            size: 10,
            bold: isTypeCol || isAmountCol,
            underline: isLinkCol,
            color: {
              argb: isTypeCol || isAmountCol ? typeColors.fg : isLinkCol ? 'FF0284C7' : 'FF1E293B',
            },
          },
          fill: {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isTypeCol ? typeColors.bg : zebraBg },
          },
          alignment: {
            vertical: 'middle',
            horizontal:
              c === 8
                ? 'right'
                : c === 1 || c === 2 || c === 3 || c === 4
                ? 'center'
                : 'left',
            wrapText: c === 6,
          },
          numFmt: isAmountCol ? RUPIAH_NUM_FMT : undefined,
        });
      }
      row.height = 20;
      rowIdx += 1;
    });

    // Baris Total Keluar & Masuk
    sheet.mergeCells(`A${rowIdx}:G${rowIdx}`);
    sheet.getCell(`A${rowIdx}`).value = 'TOTAL UANG MASUK BULAN INI';
    sheet.getCell(`H${rowIdx}`).value = metrics.totalIncome;
    sheet.getCell(`I${rowIdx}`).value = '';
    for (let c = 1; c <= 9; c += 1) {
      applyCellStyle(sheet.getRow(rowIdx).getCell(c), {
        font: { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF166534' } },
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } },
        alignment: { vertical: 'middle', horizontal: c === 8 ? 'right' : 'right' },
        numFmt: c === 8 ? RUPIAH_NUM_FMT : undefined,
      });
    }
    sheet.getRow(rowIdx).height = 21;
    rowIdx += 1;

    sheet.mergeCells(`A${rowIdx}:G${rowIdx}`);
    sheet.getCell(`A${rowIdx}`).value = 'TOTAL UANG KELUAR BULAN INI';
    sheet.getCell(`H${rowIdx}`).value = -Math.abs(metrics.totalExpense);
    sheet.getCell(`I${rowIdx}`).value = '';
    for (let c = 1; c <= 9; c += 1) {
      applyCellStyle(sheet.getRow(rowIdx).getCell(c), {
        font: { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF9F1239' } },
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE4E6' } },
        alignment: { vertical: 'middle', horizontal: c === 8 ? 'right' : 'right' },
        numFmt: c === 8 ? RUPIAH_NUM_FMT : undefined,
      });
    }
    sheet.getRow(rowIdx).height = 21;
    rowIdx += 1;
  }

  rowIdx += 1;

  // 4. SUB-BAGIAN: RINCIAN PER KATEGORI & METODE PEMBAYARAN
  sheet.mergeCells(`A${rowIdx}:I${rowIdx}`);
  const breakdownSectionCell = sheet.getCell(`A${rowIdx}`);
  breakdownSectionCell.value = '3. RINCIAN PENGELUARAN PER KATEGORI & METODE PEMBAYARAN';
  applyCellStyle(breakdownSectionCell, {
    font: { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF3730A3' } },
    alignment: { vertical: 'middle', horizontal: 'left', indent: 1 },
  });
  sheet.getRow(rowIdx).height = 24;
  rowIdx += 1;

  // Header side-by-side: Kiri (A-E) Kategori, Kanan (F-I) Metode
  sheet.mergeCells(`A${rowIdx}:C${rowIdx}`);
  sheet.getCell(`A${rowIdx}`).value = 'Kategori Pengeluaran';
  sheet.getCell(`D${rowIdx}`).value = 'Total (Rp)';
  sheet.getCell(`E${rowIdx}`).value = 'Porsi';
  sheet.getCell(`F${rowIdx}`).value = 'Metode Pembayaran';
  sheet.getCell(`G${rowIdx}`).value = 'Keluar (Rp)';
  sheet.getCell(`H${rowIdx}`).value = 'Masuk (Rp)';
  sheet.getCell(`I${rowIdx}`).value = 'Selisih Metode';
  for (let c = 1; c <= 9; c += 1) {
    applyCellStyle(sheet.getRow(rowIdx).getCell(c), {
      font: { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF312E81' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE0E7FF' } },
      alignment: {
        vertical: 'middle',
        horizontal: c === 4 || c === 7 || c === 8 || c === 9 ? 'right' : c === 5 ? 'center' : 'left',
      },
    });
  }
  sheet.getRow(rowIdx).height = 21;
  rowIdx += 1;

  const maxBreakdownRows = Math.max(
    monthlyData.byCategory.length,
    monthlyData.byMethod.length,
    1
  );

  for (let i = 0; i < maxBreakdownRows; i += 1) {
    const cat = monthlyData.byCategory[i];
    const met = monthlyData.byMethod[i];
    const row = sheet.getRow(rowIdx);
    const bg = i % 2 === 1 ? 'FFF8FAFC' : 'FFFFFFFF';

    sheet.mergeCells(`A${rowIdx}:C${rowIdx}`);
    row.getCell(1).value = cat ? cat.category : i === 0 ? 'Belum ada pengeluaran' : '';
    row.getCell(4).value = cat ? cat.amount : '';
    row.getCell(5).value = cat ? `${cat.percent}%` : '';

    row.getCell(6).value = met ? met.method : '';
    row.getCell(7).value = met ? met.keluar : '';
    row.getCell(8).value = met ? met.masuk : '';
    row.getCell(9).value = met ? met.masuk - met.keluar : '';

    for (let c = 1; c <= 9; c += 1) {
      const cell = row.getCell(c);
      const isMoney = (c === 4 && cat) || ((c === 7 || c === 8 || c === 9) && met);
      applyCellStyle(cell, {
        font: {
          name: 'Calibri',
          size: 10,
          bold: c === 1 || c === 6,
          color: {
            argb:
              c === 7
                ? 'FF9F1239'
                : c === 8
                ? 'FF166534'
                : 'FF1E293B',
          },
        },
        fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } },
        alignment: {
          vertical: 'middle',
          horizontal: isMoney ? 'right' : c === 5 ? 'center' : 'left',
        },
        numFmt: isMoney ? RUPIAH_NUM_FMT : undefined,
      });
    }
    row.height = 20;
    rowIdx += 1;
  }

  rowIdx += 1;

  // 5. SUB-BAGIAN: CATATAN KECIL / KESIMPULAN
  sheet.mergeCells(`A${rowIdx}:I${rowIdx}`);
  const notesSectionCell = sheet.getCell(`A${rowIdx}`);
  notesSectionCell.value = '4. CATATAN KECIL & KESIMPULAN BULANAN';
  applyCellStyle(notesSectionCell, {
    font: { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB45309' } },
    alignment: { vertical: 'middle', horizontal: 'left', indent: 1 },
  });
  sheet.getRow(rowIdx).height = 24;
  rowIdx += 1;

  const notesList = [
    `• Status Budget (${metrics.budgetStatusText}): ${metrics.budgetNote}`,
    metrics.topCategory
      ? `• Pos Pengeluaran Terbesar: Kategori "${metrics.topCategory.category}" sebesar ${formatRupiah(
          metrics.topCategory.amount
        )} (${metrics.topCategory.percent}% dari total pengeluaran).`
      : '• Pos Pengeluaran Terbesar: Belum ada pengeluaran tercatat pada bulan ini.',
    `• Rata-rata Pengeluaran Harian: ${formatRupiah(metrics.avgExpensePerDay)}/hari sepanjang bulan ${monthLabel}.`,
    `• Catatan Pindah Saldo: Terdapat ${metrics.transferCount} transaksi pindah saldo antar kantong (tidak dihitung sebagai pengeluaran maupun pemasukan budget).`,
  ];

  notesList.forEach((noteText) => {
    sheet.mergeCells(`A${rowIdx}:I${rowIdx}`);
    const cell = sheet.getCell(`A${rowIdx}`);
    cell.value = noteText;
    applyCellStyle(cell, {
      font: { name: 'Calibri', size: 10, color: { argb: 'FF78350F' } },
      fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFBEB' } },
      alignment: { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 },
    });
    sheet.getRow(rowIdx).height = 22;
    rowIdx += 1;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Laporan_CatatUang_${selectedMonth}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportMonthlyCSV({ selectedMonth, monthlyData, budgetAmount = 0 }) {
  const monthLabel = formatMonthYear(selectedMonth);
  const metrics = buildSummaryMetrics({ budgetAmount, monthlyData, selectedMonth });
  const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const lines = [
    'sep=;',
    `LAPORAN KEUANGAN CHESSMANN MONEY (${monthLabel})`,
    `Budget Awal;${metrics.hasBudget ? metrics.budgetAmount : 0}`,
    `Tambahan Uang Masuk;${metrics.totalIncome}`,
    `Total Budget Aktif;${metrics.hasBudget ? metrics.effectiveBudget : 0}`,
    `Total Pengeluaran;${metrics.totalExpense}`,
    `Sisa / Minus Budget;${metrics.hasBudget ? metrics.remaining : 0};${metrics.budgetStatusText}`,
    '',
    'Tanggal;Jam;Tipe;Kategori;Keterangan;Metode Pembayaran;Tujuan Pindah;Nominal;Link Struk',
    ...monthlyData.monthTxs.map((tx) =>
      [
        tx.date_key,
        `${tx.time_str} WIB`,
        tx.type === 'keluar' ? 'Uang Keluar' : tx.type === 'masuk' ? 'Uang Masuk' : 'Pindah Saldo',
        escapeCsv(tx.category || 'Lainnya'),
        escapeCsv(tx.note || ''),
        tx.payment_method,
        tx.to_payment_method || '-',
        tx.type === 'keluar' ? -Math.abs(Number(tx.amount)) : Number(tx.amount),
        tx.receipt_url && tx.receipt_url.startsWith('http') ? tx.receipt_url : '-',
      ].join(';')
    ),
    '',
    `CATATAN;${escapeCsv(metrics.budgetNote)}`,
  ];

  // UTF-8 BOM agar karakter dan kolom langsung rapi di Excel Windows/Indonesia
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Rekap_CatatUang_${selectedMonth}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
