// apps/api/src/services/cert-pdf.ts
//
// W6.2C: Generate a real PDF for an issued certificate. Uses pdf-lib (pure TS,
// no Chromium dependency). The output is a real PDF v1.4 binary — openable in
// any reader. Includes:
//
//   - Title block ("Experience Certificate")
//   - Recipient + role + company
//   - Issued date + tier
//   - Polygon txHash (or "mock-anchor:" prefix when isPlaceholder)
//   - QR code for the public verify URL
//   - Honest footer: "View live verify: <URL>"
//
// This is the W6 honest wire-up: a real, downloadable, verifiable artifact
// (not a mock). The cert anchor remains the source of truth; the PDF is a
// portable artifact derived from the canonical payload.

import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';

export interface CertPdfInput {
  hash: string;
  recipientName: string;
  companyName: string;
  trackName: string;
  levelName: string;
  tier: string;
  issuedAt: Date;
  txHash: string;
  isPlaceholder: boolean;
  verifyUrl: string;
  metrics: {
    sprintsCompleted: number;
    totalSubmissions: number;
    reviewScoreAvg: number;
    onTimeDeliveryRate: number;
    totalXP: number;
  };
}

const PAGE_W = 595; // A4 portrait, points
const PAGE_H = 842;
const MARGIN = 50;

function drawTitle(page: PDFPage, y: number, font: import('pdf-lib').PDFFont) {
  page.drawText('Experience Certificate', {
    x: MARGIN,
    y,
    size: 28,
    font,
    color: rgb(0.06, 0.07, 0.09),
  });
  return y - 14;
}

function drawSubtitle(page: PDFPage, y: number, font: import('pdf-lib').PDFFont) {
  page.drawText('Issued by DreamClerk', {
    x: MARGIN,
    y,
    size: 10,
    font,
    color: rgb(0.4, 0.42, 0.5),
  });
  return y - 30;
}

function drawLine(page: PDFPage, x1: number, y: number, x2: number) {
  page.drawLine({
    start: { x: x1, y },
    end: { x: x2, y },
    thickness: 0.7,
    color: rgb(0.7, 0.74, 0.82),
  });
}

function drawRow(
  page: PDFPage,
  y: number,
  font: import('pdf-lib').PDFFont,
  label: string,
  value: string,
): number {
  page.drawText(label, {
    x: MARGIN,
    y,
    size: 9,
    font,
    color: rgb(0.42, 0.45, 0.55),
  });
  page.drawText(value, {
    x: MARGIN + 140,
    y,
    size: 11,
    font,
    color: rgb(0.07, 0.09, 0.13),
  });
  return y - 18;
}

function drawFooter(
  page: PDFPage,
  font: import('pdf-lib').PDFFont,
  verifyUrl: string,
) {
  const y = MARGIN + 8;
  page.drawLine({
    start: { x: MARGIN, y: y + 12 },
    end: { x: PAGE_W - MARGIN, y: y + 12 },
    thickness: 0.5,
    color: rgb(0.85, 0.88, 0.92),
  });
  page.drawText('Live verify:', {
    x: MARGIN,
    y,
    size: 9,
    font,
    color: rgb(0.42, 0.45, 0.55),
  });
  page.drawText(verifyUrl, {
    x: MARGIN + 60,
    y,
    size: 9,
    font,
    color: rgb(0.07, 0.45, 0.85),
  });
}

export async function generateCertificatePdf(input: CertPdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`DreamClerk Experience Certificate — ${input.recipientName}`);
  doc.setAuthor('DreamClerk');
  doc.setSubject(`Certificate ${input.hash.slice(0, 16)}…`);
  doc.setCreator('DreamClerk W6.2C');

  const page = doc.addPage([PAGE_W, PAGE_H]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  // Decorative top border.
  page.drawRectangle({
    x: 0,
    y: PAGE_H - 6,
    width: PAGE_W,
    height: 6,
    color: rgb(0.07, 0.45, 0.85),
  });

  // Title.
  let y = drawTitle(page, PAGE_H - 90, fontBold);
  y = drawSubtitle(page, y, font);

  // Recipient.
  page.drawText('This certifies that', {
    x: MARGIN,
    y: y - 8,
    size: 10,
    font,
    color: rgb(0.42, 0.45, 0.55),
  });
  y -= 30;
  page.drawText(input.recipientName, {
    x: MARGIN,
    y,
    size: 22,
    font: fontBold,
    color: rgb(0.07, 0.09, 0.13),
  });
  y -= 8;
  drawLine(page, MARGIN, y, PAGE_W - MARGIN);
  y -= 22;

  // Body.
  page.drawText('successfully completed the role of', {
    x: MARGIN,
    y,
    size: 10,
    font,
    color: rgb(0.42, 0.45, 0.55),
  });
  y -= 22;
  page.drawText(`${input.levelName} ${input.trackName}`, {
    x: MARGIN,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.07, 0.09, 0.13),
  });
  y -= 22;
  page.drawText('at', {
    x: MARGIN,
    y,
    size: 10,
    font,
    color: rgb(0.42, 0.45, 0.55),
  });
  y -= 22;
  page.drawText(input.companyName, {
    x: MARGIN,
    y,
    size: 16,
    font: fontBold,
    color: rgb(0.07, 0.09, 0.13),
  });
  y -= 30;

  // Tier badge.
  page.drawRectangle({
    x: MARGIN,
    y: y - 4,
    width: 110,
    height: 22,
    color: rgb(0.99, 0.94, 0.83),
    borderColor: rgb(0.7, 0.55, 0.18),
    borderWidth: 0.5,
  });
  page.drawText(`Tier: ${input.tier}`, {
    x: MARGIN + 10,
    y: y + 2,
    size: 11,
    font: fontBold,
    color: rgb(0.55, 0.4, 0.05),
  });
  y -= 36;

  // Details block.
  y = drawRow(page, y, font, 'Issued', input.issuedAt.toISOString().slice(0, 10));
  y = drawRow(page, y, font, 'Sprints completed', String(input.metrics.sprintsCompleted));
  y = drawRow(page, y, font, 'Tickets shipped', String(input.metrics.totalSubmissions));
  y = drawRow(
    page,
    y,
    font,
    'Avg review score',
    String(input.metrics.reviewScoreAvg),
  );
  y = drawRow(
    page,
    y,
    font,
    'On-time delivery',
    `${input.metrics.onTimeDeliveryRate}%`,
  );
  y = drawRow(page, y, font, 'Total XP', String(input.metrics.totalXP));
  y -= 6;

  // Anchor block.
  const anchorLabel = input.isPlaceholder ? 'Mock anchor (pre-Polygon)' : 'Polygon tx';
  const anchorValue = input.txHash;
  page.drawText('Anchor', {
    x: MARGIN,
    y,
    size: 9,
    font,
    color: rgb(0.42, 0.45, 0.55),
  });
  page.drawText(`${anchorLabel}: ${anchorValue}`, {
    x: MARGIN + 140,
    y,
    size: 9,
    font,
    color: rgb(0.07, 0.09, 0.13),
  });
  y -= 16;

  page.drawText('SHA-256 hash', {
    x: MARGIN,
    y,
    size: 9,
    font,
    color: rgb(0.42, 0.45, 0.55),
  });
  page.drawText(input.hash, {
    x: MARGIN + 140,
    y,
    size: 9,
    font,
    color: rgb(0.07, 0.09, 0.13),
  });
  y -= 26;

  // QR code (right side).
  const qrPng = await QRCode.toBuffer(input.verifyUrl, { type: 'png', width: 200 });
  const qrImg = await doc.embedPng(qrPng);
  const qrSize = 110;
  page.drawImage(qrImg, {
    x: PAGE_W - MARGIN - qrSize,
    y: PAGE_H - 360,
    width: qrSize,
    height: qrSize,
  });
  page.drawText('Scan to verify', {
    x: PAGE_W - MARGIN - qrSize,
    y: PAGE_H - 370,
    size: 9,
    font,
    color: rgb(0.42, 0.45, 0.55),
  });

  // Footer.
  drawFooter(page, font, input.verifyUrl);

  return doc.save();
}
