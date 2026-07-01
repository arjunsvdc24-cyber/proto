// backend-mvp/api/pdf-cert.js
// Generate a real, downloadable PDF certificate.
// Uses PDFKit (programmatic, no browser) + qrcode (PNG buffer).
// Layout: header, recipient, track, jobs list, hash + QR code, footer.

const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

const PDFS_DIR = path.join(__dirname, '../storage/pdfs');
if (!fs.existsSync(PDFS_DIR)) fs.mkdirSync(PDFS_DIR, { recursive: true });

async function generatePdf(cert, origin) {
  const verifyUrl = `${origin}/verify/${cert.id}`;
  const qrBuffer = await QRCode.toBuffer(verifyUrl, { width: 240, margin: 1 });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: {
      Title: `DreamClerk Certificate - ${cert.recipient}`,
      Author: 'DreamClerk',
      Subject: cert.track,
    }});
    const chunks = [];
    doc.on('data', c => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const pageH = doc.page.height;
    const margin = 50;
    const innerW = pageW - margin * 2;

    // === Outer border (thin black frame) ===
    doc.lineWidth(1.5).strokeColor('#000000')
      .rect(margin, margin, innerW, pageH - margin * 2).stroke();

    // === Header ===
    let y = margin + 40;
    doc.font('Helvetica-Bold').fontSize(28).fillColor('#0a0a0a')
      .text('DreamClerk', margin, y, { align: 'center', width: innerW });
    y = doc.y + 4;
    doc.font('Helvetica').fontSize(11).fillColor('#525252')
      .text('Internship Certificate of Completion', margin, y, { align: 'center', width: innerW });
    y = doc.y + 30;

    // === Recipient block ===
    doc.font('Helvetica').fontSize(13).fillColor('#525252')
      .text('This certifies that', margin, y, { align: 'center', width: innerW });
    y = doc.y + 8;
    doc.font('Helvetica-Bold').fontSize(36).fillColor('#0a0a0a')
      .text(cert.recipient, margin, y, { align: 'center', width: innerW });
    y = doc.y + 20;

    // === Track / company / level ===
    doc.font('Helvetica').fontSize(13).fillColor('#525252')
      .text('has successfully completed the role of', margin, y, { align: 'center', width: innerW });
    y = doc.y + 8;
    doc.font('Helvetica-Bold').fontSize(20).fillColor('#0a0a0a')
      .text(`${cert.level} ${cert.track}`, margin, y, { align: 'center', width: innerW });
    y = doc.y + 4;
    doc.font('Helvetica').fontSize(13).fillColor('#525252')
      .text(`at ${cert.company}`, margin, y, { align: 'center', width: innerW });
    y = doc.y + 24;

    // === Jobs completed box ===
    const boxTop = y;
    const boxLeft = margin + 40;
    const boxW = innerW - 80;
    // Box background
    doc.rect(boxLeft, boxTop, boxW, 0).strokeColor('#d4d4d4');
    // Compute height after writing jobs
    const jobs = cert.jobResults || [];
    const boxH = 30 + jobs.length * 22 + 6;
    doc.rect(boxLeft, boxTop, boxW, boxH).fillAndStroke('#fafafa', '#d4d4d4');
    // Box title
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#0a0a0a')
      .text('SPRINTS COMPLETED', boxLeft + 12, boxTop + 10);
    y = boxTop + 30;
    doc.font('Helvetica').fontSize(12).fillColor('#0a0a0a');
    jobs.forEach((job, i) => {
      // Check mark + job title + score
      const checkX = boxLeft + 14;
      const textX = boxLeft + 30;
      const textW = boxW - 100;
      const scoreX = boxLeft + boxW - 70;
      doc.text('✓', checkX, y, { width: 14 });
      doc.fillColor('#0a0a0a').text(job.title, textX, y, { width: textW });
      doc.fillColor('#525252').text(`${job.passed}/${job.total}`, scoreX, y, { width: 56, align: 'right' });
      y += 22;
    });
    y = boxTop + boxH + 24;

    // === Issued + cert ID line ===
    const issuedDate = new Date(cert.issuedAt).toISOString().slice(0, 10);
    doc.font('Helvetica').fontSize(10).fillColor('#525252')
      .text(`Issued: ${issuedDate}  ·  Cert ID: ${cert.id}`,
        margin, y, { align: 'center', width: innerW });
    y = doc.y + 24;

    // === Hash + QR code row ===
    const hashQrY = y;
    const hashX = margin + 10;
    const hashW = innerW - 140;
    const qrSize = 100;
    const qrX = pageW - margin - qrSize - 10;
    const qrY = hashQrY - 5;

    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0a0a0a')
      .text('SHA-256 HASH', hashX, hashQrY, { width: hashW });
    doc.font('Courier').fontSize(8).fillColor('#0a0a0a')
      .text(cert.hash, hashX, hashQrY + 12, { width: hashW });
    doc.font('Helvetica').fontSize(8).fillColor('#525252')
      .text(`Verify at: ${verifyUrl}`, hashX, hashQrY + 30, { width: hashW });
    // Recompute verify note
    doc.font('Helvetica').fontSize(7).fillColor('#a3a3a3')
      .text('Scan the QR code to open the public verification page. The hash is recomputed from the cert data and compared against the stored value to detect tampering.',
        hashX, hashQrY + 50, { width: hashW });

    // QR code
    doc.image(qrBuffer, qrX, qrY, { width: qrSize, height: qrSize });

    // === Footer ===
    doc.font('Helvetica').fontSize(8).fillColor('#a3a3a3')
      .text('Issued by DreamClerk · dreamclerk.io · this cert is blockchain-verifiable',
        margin, pageH - margin - 20, { align: 'center', width: innerW });

    doc.end();
  });
}

function pdfPathFor(certId) {
  return path.join(PDFS_DIR, certId + '.pdf');
}

module.exports = { generatePdf, pdfPathFor, PDFS_DIR };
