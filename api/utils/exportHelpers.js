const PDFDocument = require('pdfkit');
const { Document, Packer, Paragraph, Table, TableRow, TableCell, TextRun, HeadingLevel, AlignmentType, WidthType } = require('docx');
const ExcelJS = require('exceljs');

// Columns used for Word and Excel (Work Update gets its own row in PDF)
const COLUMNS = ['Date', 'Name', 'Login', 'Logout', 'Mode', 'Status', 'Late', 'Extra', 'Total Hours', 'Work Update'];

function getWorkText(r) {
  try {
    const b = JSON.parse(r.work_bullets);
    if (Array.isArray(b)) return b.join('\n');
    return String(b);
  } catch {
    return r.work_bullets || '';
  }
}

function formatRow(r) {
  const totalH = r.total_minutes ? `${Math.floor(r.total_minutes / 60)}h ${r.total_minutes % 60}m` : '-';
  const extraH = r.extra_minutes ? `${Math.floor(r.extra_minutes / 60)}h ${r.extra_minutes % 60}m` : '-';
  const lateMin = r.minutes_late ? `${r.minutes_late}m` : '-';
  return [
    r.report_date || '',
    r.user_name || r.name || '',
    r.login_time || '-',
    r.logout_time || '-',
    r.work_mode || '',
    r.status || '',
    lateMin,
    extraH,
    totalH,
    getWorkText(r),
  ];
}

// ─── PDF ──────────────────────────────────────────────────────────────────────
// Layout: portrait A4, one row per report with two visual lines:
//   Line 1: Date | Name | Login | Logout | Mode | Status | Late | Extra | Total
//   Line 2: Work Update (full width, indented, gray background)

async function exportToPDF(reports, title, res) {
  const doc = new PDFDocument({ margin: 36, size: 'A4', layout: 'portrait' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${title}.pdf"`);
  doc.pipe(res);

  const PAGE_W = 595 - 72; // A4 width minus margins (36*2)
  const LEFT = 36;

  // ── Title block ──
  doc.fontSize(16).font('Helvetica-Bold').fillColor('#1e3a8a')
    .text('Work Report Portal', { align: 'center' });
  doc.fontSize(10).font('Helvetica').fillColor('#374151')
    .text(title.replace(/_/g, ' '), { align: 'center' });
  doc.fontSize(8).fillColor('#6b7280')
    .text(`Generated: ${new Date().toLocaleString('en-IN')}`, { align: 'right' });
  doc.moveDown(0.8);

  // ── Column definitions for the info row ──
  // 9 columns: Date, Name, Login, Logout, Mode, Status, Late, Extra, Total
  const INFO_COLS  = ['Date', 'Name', 'Login', 'Logout', 'Mode', 'Status', 'Late', 'Extra', 'Total'];
  const COL_WIDTHS = [62, 90, 42, 42, 46, 60, 36, 46, 44]; // sums to 468 = PAGE_W
  const INFO_H     = 16;
  const UPDATE_PAD = 4;

  const drawHeaderRow = (y) => {
    doc.rect(LEFT, y, PAGE_W, INFO_H).fill('#1e40af');
    doc.font('Helvetica-Bold').fontSize(7).fillColor('#ffffff');
    let x = LEFT;
    INFO_COLS.forEach((col, i) => {
      doc.text(col, x + 3, y + 4, { width: COL_WIDTHS[i] - 4, lineBreak: false });
      x += COL_WIDTHS[i];
    });
    return y + INFO_H;
  };

  let curY = drawHeaderRow(doc.y);

  reports.forEach((r, idx) => {
    const row     = formatRow(r);
    const workTxt = row[9]; // last element is Work Update

    // Measure how tall the work-update text will be
    const UPDATE_W = PAGE_W - 8;
    const updateLines = doc.heightOfString(workTxt || '—', {
      width: UPDATE_W,
      fontSize: 7,
      lineGap: 1,
    });
    const UPDATE_H = Math.max(14, updateLines + UPDATE_PAD * 2);

    const TOTAL_H = INFO_H + UPDATE_H + 2; // 2px gap between info and update

    // Page break if needed
    if (curY + TOTAL_H > 820) {
      doc.addPage();
      curY = 36;
      curY = drawHeaderRow(curY);
    }

    // Info row background (alternating)
    const infoBg = idx % 2 === 0 ? '#f8faff' : '#ffffff';
    doc.rect(LEFT, curY, PAGE_W, INFO_H).fill(infoBg);

    // Info row text
    doc.font('Helvetica').fontSize(7).fillColor('#111827');
    let x = LEFT;
    row.slice(0, 9).forEach((cell, i) => {
      doc.text(String(cell), x + 3, curY + 4, { width: COL_WIDTHS[i] - 4, lineBreak: false });
      x += COL_WIDTHS[i];
    });

    // Thin separator line
    curY += INFO_H;
    doc.moveTo(LEFT, curY).lineTo(LEFT + PAGE_W, curY).strokeColor('#e5e7eb').stroke();

    // Work update block
    curY += 2;
    doc.rect(LEFT, curY, PAGE_W, UPDATE_H).fill('#f1f5f9');
    doc.font('Helvetica').fontSize(7).fillColor('#1e3a8a')
      .text('Work Update: ', LEFT + 4, curY + UPDATE_PAD, { continued: true });
    doc.fillColor('#374151')
      .text(workTxt || '—', { width: UPDATE_W - 70, lineGap: 1 });
    curY += UPDATE_H + 4;

    // Row separator
    doc.moveTo(LEFT, curY - 2).lineTo(LEFT + PAGE_W, curY - 2).strokeColor('#d1d5db').lineWidth(0.3).stroke();
  });

  doc.end();
}

// ─── Word ─────────────────────────────────────────────────────────────────────

async function exportToWord(reports, title, res) {
  const headerCols = COLUMNS.slice(0, 9); // no Work Update in header columns — it gets its own merged row

  const tableRows = [];

  // Header row
  tableRows.push(new TableRow({
    children: headerCols.map(col => new TableCell({
      children: [new Paragraph({ children: [new TextRun({ text: col, bold: true, color: 'FFFFFF', size: 16 })] })],
      shading: { fill: '1e40af' },
    })),
  }));

  reports.forEach((r, idx) => {
    const row = formatRow(r);
    const bg = idx % 2 === 0 ? 'f0f4ff' : 'ffffff';

    // Info row (9 columns)
    tableRows.push(new TableRow({
      children: row.slice(0, 9).map(cell => new TableCell({
        children: [new Paragraph({ children: [new TextRun({ text: String(cell), size: 16 })] })],
        shading: { fill: bg },
      })),
    }));

    // Work update row (spans all 9 columns)
    tableRows.push(new TableRow({
      children: [
        new TableCell({
          columnSpan: 9,
          children: [new Paragraph({
            children: [
              new TextRun({ text: 'Work Update: ', bold: true, size: 16, color: '1e3a8a' }),
              new TextRun({ text: row[9] || '—', size: 16 }),
            ],
          })],
          shading: { fill: 'f1f5f9' },
        }),
      ],
    }));
  });

  const docx = new Document({
    sections: [{
      children: [
        new Paragraph({ text: 'Work Report Portal', heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER }),
        new Paragraph({ text: title.replace(/_/g, ' '), heading: HeadingLevel.HEADING_2, alignment: AlignmentType.CENTER }),
        new Paragraph({ text: `Generated: ${new Date().toLocaleString('en-IN')}`, alignment: AlignmentType.RIGHT }),
        new Paragraph(''),
        new Table({ rows: tableRows, width: { size: 100, type: WidthType.PERCENTAGE } }),
      ],
    }],
  });

  const buffer = await Packer.toBuffer(docx);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  res.setHeader('Content-Disposition', `attachment; filename="${title}.docx"`);
  res.send(buffer);
}

// ─── Excel ────────────────────────────────────────────────────────────────────

async function exportToExcel(reports, title, res) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Work Report Portal';
  const sheet = workbook.addWorksheet('Reports');

  // Title
  sheet.mergeCells('A1:J1');
  sheet.getCell('A1').value = 'Work Report Portal';
  sheet.getCell('A1').font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
  sheet.getCell('A1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e40af' } };
  sheet.getCell('A1').alignment = { horizontal: 'center' };

  sheet.mergeCells('A2:J2');
  sheet.getCell('A2').value = title.replace(/_/g, ' ');
  sheet.getCell('A2').font = { bold: true, size: 11 };
  sheet.getCell('A2').alignment = { horizontal: 'center' };

  // Headers
  const headerRow = sheet.addRow(COLUMNS);
  headerRow.eachCell(cell => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1e40af' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    cell.border = { bottom: { style: 'medium', color: { argb: 'FFffffff' } } };
  });

  // Data
  reports.forEach((r, idx) => {
    const row = sheet.addRow(formatRow(r));
    const bg = idx % 2 === 0 ? 'FFf0f4ff' : 'FFffffff';
    row.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.alignment = { wrapText: true, vertical: 'top' };
    });
    // Auto row height for work update
    row.height = 60;
  });

  // Column widths
  const widths = [12, 18, 9, 9, 10, 13, 9, 10, 11, 55];
  sheet.columns = widths.map(w => ({ width: w }));

  const buffer = await workbook.xlsx.writeBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${title}.xlsx"`);
  res.send(buffer);
}

module.exports = { exportToPDF, exportToWord, exportToExcel };
