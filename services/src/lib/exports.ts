import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type { Invoice } from './types';
import { formatDate } from './formatters';

export function exportToCsv(filename: string, rows: Record<string, unknown>[]) {
  const csv = Papa.unparse(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportTableToPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: (string | number)[][],
  filename: string,
) {
  const doc = new jsPDF({ orientation: headers.length > 6 ? 'landscape' : 'portrait' });
  doc.setFillColor(10, 31, 68);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(14);
  doc.text('EKVANT AC SERVICE', 14, 12);
  doc.setFontSize(9);
  doc.text('Powered by EKVANT GROUP | +91 9009718857', 14, 19);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12);
  doc.text(title, 14, 36);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle, 14, 42);

  autoTable(doc, {
    startY: 48,
    head: [headers],
    body: rows,
    headStyles: { fillColor: [21, 70, 160], textColor: 255 },
    styles: { fontSize: 8, cellPadding: 2.5 },
    alternateRowStyles: { fillColor: [244, 247, 251] },
  });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

function computeInvoiceVerificationCode(inv: Invoice): string {
  const raw = `${inv.id}|${inv.invoice_number}|${Number(inv.total_amount).toFixed(2)}|EKVANT`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `EKV-VER-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
}

export function exportInvoicePdf(inv: Invoice) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const verificationCode = computeInvoiceVerificationCode(inv);

  // Outer security border
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.5);
  doc.rect(8, 8, pageW - 16, pageH - 16);

  // Diagonal background watermark
  doc.saveGraphicsState();
  doc.setTextColor(232, 238, 246);
  doc.setFontSize(34);
  doc.setFont('helvetica', 'bold');
  doc.text('EKVANT AC SERVICE', pageW / 2, pageH / 2 + 10, {
    align: 'center',
    angle: 35,
  });
  doc.setFontSize(13);
  doc.text(`OFFICIAL BILL • ${inv.invoice_number} • ${verificationCode}`, pageW / 2, pageH / 2 + 24, {
    align: 'center',
    angle: 35,
  });
  doc.restoreGraphicsState();

  // Top Navy Header
  doc.setFillColor(10, 31, 68);
  doc.rect(8, 8, pageW - 16, 30, 'F');
  doc.setFillColor(0, 180, 216);
  doc.rect(8, 38, pageW - 16, 1.8, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('EKVANT AC SERVICE', 15, 20);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text('Powered by EKVANT GROUP | Madhya Pradesh, India', 15, 26);
  doc.text('Phone: +91 9009718857 | Email: ekvantgroup.info@gmail.com', 15, 31.5);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('OFFICIAL INVOICE', pageW - 15, 21, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(125, 211, 252);
  doc.text(inv.invoice_number, pageW - 15, 27, { align: 'right' });
  doc.text(`Verify: ${verificationCode}`, pageW - 15, 32, { align: 'right' });

  // Client & Invoice Meta Boxes
  const clientName = inv.customer?.full_name || inv.commercial_client?.org_name || 'Valued Customer';
  const clientMobile = inv.customer?.mobile ? `Mobile: +91 ${inv.customer.mobile}` : '';

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(14, 46, 90, 28, 2, 2, 'FD');
  doc.roundedRect(108, 46, pageW - 122, 28, 2, 2, 'FD');

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('BILLED TO', 18, 52);
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10.5);
  doc.text(clientName, 18, 58.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  if (clientMobile) doc.text(clientMobile, 18, 64.5);

  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('INVOICE DETAILS', 112, 52);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Date: ${formatDate(inv.invoice_date)}`, 112, 58.5);
  doc.text(`Status: ${inv.status.toUpperCase()}`, 112, 64);
  doc.text(`Doc ID: ${inv.id.slice(0, 8).toUpperCase()}`, 112, 69.5);

  // Itemized Table
  const fmt = (n: number) => `INR ${Number(n || 0).toFixed(2)}`;
  const rows: (string | number)[][] = [
    ['1', 'AC Service / Installation Charges', fmt(inv.service_charge)],
    ['2', 'Material & Spare Parts Charges', fmt(inv.material_charge)],
  ];
  if (Number(inv.discount) > 0) {
    rows.push(['3', 'Discount Applied', `- ${fmt(inv.discount)}`]);
  }
  const subtotal = Math.max(0, Number(inv.service_charge || 0) + Number(inv.material_charge || 0) - Number(inv.discount || 0));
  rows.push(['', 'Subtotal', fmt(subtotal)]);
  rows.push(['', `Tax (${Number(inv.tax_rate)}%)`, fmt(inv.tax_amount)]);
  rows.push(['', 'GRAND TOTAL', fmt(inv.total_amount)]);
  rows.push(['', 'Amount Paid', fmt(inv.paid_amount)]);
  rows.push(['', 'PENDING BALANCE', fmt(inv.pending_amount)]);

  autoTable(doc, {
    startY: 81,
    margin: { left: 14, right: 14 },
    head: [['#', 'Description', 'Amount']],
    body: rows,
    headStyles: { fillColor: [21, 70, 160], textColor: 255, fontStyle: 'bold', fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 3.2, textColor: [15, 23, 42] },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      2: { cellWidth: 45, halign: 'right', fontStyle: 'bold' },
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index >= rows.length - 3) {
        data.cell.styles.fontStyle = 'bold';
        if (data.row.index === rows.length - 3) {
          data.cell.styles.fillColor = [239, 246, 255];
          data.cell.styles.textColor = [10, 31, 68];
        }
      }
    },
  });

  // Footer: Authenticity & Authorized Seal
  const footerY = pageH - 42;
  doc.setDrawColor(226, 232, 240);
  doc.line(14, footerY, pageW - 14, footerY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(10, 31, 68);
  doc.text('AUTHENTICITY & TERMS', 14, footerY + 6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('1. This is an official computer-generated invoice from EKVANT AC SERVICE.', 14, footerY + 11.5);
  doc.text(`2. Verification Code: ${verificationCode} (Tampering renders this bill invalid).`, 14, footerY + 16);
  doc.text('3. For support or verification, call +91 9009718857.', 14, footerY + 20.5);

  doc.setDrawColor(21, 70, 160);
  doc.roundedRect(pageW - 68, footerY + 4, 54, 22, 2, 2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(21, 70, 160);
  doc.text('EKVANT AC SERVICE', pageW - 41, footerY + 11, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Authorized Digital Seal', pageW - 41, footerY + 16, { align: 'center' });
  doc.text(verificationCode, pageW - 41, footerY + 21, { align: 'center' });

  doc.save(`${inv.invoice_number}.pdf`);
}

export async function parseSpreadsheetFile(file: File): Promise<Record<string, string>[]> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (ext === 'csv') {
    return new Promise((resolve, reject) => {
      Papa.parse<Record<string, string>>(file, {
        header: true,
        skipEmptyLines: true,
        complete: (res) => resolve(res.data),
        error: (err) => reject(err),
      });
    });
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json<Record<string, string>>(firstSheet, { defval: '' });
}
