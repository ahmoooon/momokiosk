import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import QRCode from 'qrcode';
import type { Seed } from './db/seed.ts';

export type QrSheetCell = { label: string; bookingId: string; status: string; dates: string; payload: string };

/** One cell per seed booking. Real demo-guest names/emails are never included. */
export function qrSheetCells(seed: Seed): QrSheetCell[] {
  return seed.reservations.map((r) => ({
    label: r.label,
    bookingId: r.booking_id,
    status: r.status,
    dates: `${r.arrival} to ${r.departure}`,
    payload: r.qr_token,
  }));
}

const A4: [number, number] = [595.28, 841.89];
const COLS = 3;
const ROWS = 4;
const MARGIN = 28;
const HEADER = 30;

/** A4 pages, 3×4 cells: QR code, label, booking ID, status, dates. */
export async function renderQrSheet(cells: QrSheetCell[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const cellW = (A4[0] - MARGIN * 2) / COLS;
  const cellH = (A4[1] - MARGIN * 2 - HEADER) / ROWS;
  const qrSize = Math.min(cellW, cellH) - 70;
  const perPage = COLS * ROWS;

  for (let start = 0; start < cells.length; start += perPage) {
    const page = pdf.addPage(A4);
    page.drawText('MoMo Access - demo booking QR codes (seed set)', {
      x: MARGIN,
      y: A4[1] - MARGIN - 14,
      size: 12,
      font: bold,
    });

    const slice = cells.slice(start, start + perPage);
    for (let i = 0; i < slice.length; i++) {
      const cell = slice[i];
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const x = MARGIN + col * cellW;
      const top = A4[1] - MARGIN - HEADER - row * cellH;

      page.drawRectangle({
        x: x + 2,
        y: top - cellH + 2,
        width: cellW - 4,
        height: cellH - 4,
        borderColor: rgb(0.8, 0.8, 0.8),
        borderWidth: 0.5,
      });

      const png = await QRCode.toBuffer(cell.payload, { type: 'png', margin: 1, width: 300, errorCorrectionLevel: 'M' });
      const image = await pdf.embedPng(png);
      page.drawImage(image, { x: x + (cellW - qrSize) / 2, y: top - 10 - qrSize, width: qrSize, height: qrSize });

      let y = top - 10 - qrSize - 14;
      page.drawText(cell.label, { x: x + 10, y, size: 10, font: bold });
      y -= 13;
      page.drawText(cell.bookingId, { x: x + 10, y, size: 10, font });
      y -= 12;
      page.drawText(`${cell.status} | ${cell.dates}`, { x: x + 10, y, size: 8, font, color: rgb(0.3, 0.3, 0.3) });
    }
  }
  return pdf.save();
}
