const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const os = require('os');

function generateReport(data) {
  const doc = new PDFDocument();
  const reportDir = path.join(os.tmpdir(), 'pctg-reports');
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const filePath = path.join(reportDir, `PCTG_Report_${Date.now()}.pdf`);
  const stream = fs.createWriteStream(filePath);

  doc.pipe(stream);

  try {
    doc.image(path.join(__dirname, '..', 'assets', 'pctg-logo.png'), 50, 40, { width: 60 });
  } catch {}
  doc
    .fontSize(22)
    .fillColor('#4AF2A1')
    .text('PCTG Optimizer Pro', 130, 50)
    .fontSize(12)
    .fillColor('#333333')
    .text('System scan and benchmark results', 130, 80);

  doc.moveDown(2);

  doc
    .fontSize(18)
    .fillColor('#4AF2A1')
    .text('System Optimisation Report', { underline: true });

  doc.moveDown();

  doc
    .fontSize(12)
    .fillColor('#333333')
    .text(`Date: ${new Date().toLocaleString()}`);

  doc.moveDown();

  doc
    .fontSize(14)
    .fillColor('#4AF2A1')
    .text('System Information');

  const hardware = data.hardware?.length ? data.hardware : [
    ['OS', data.os], ['CPU', data.cpu], ['RAM', data.ram], ['GPU', data.gpu]
  ];
  doc.fontSize(12).fillColor('#333333');
  for (const [label, value] of hardware) doc.text(`${label}: ${value || 'Unavailable'}`);

  doc.moveDown();

  if (data.benchmark?.length) {
    doc.fontSize(14).fillColor('#26734c').text('Before-and-after benchmark');
    doc.fontSize(11).fillColor('#333333');
    if (data.benchmarkLabel) doc.text(`Compared with the launch baseline after ${data.benchmarkLabel}.`);
    for (const [metric, before, after, change] of data.benchmark) {
      doc.text(`${metric}: ${before} to ${after} (${change})`);
    }
    doc.moveDown(0.5);
    doc.text('Canvas FPS measures Optimizer Pro. Web response can vary. Memory and free space are snapshots.');
    doc.moveDown();
  }

  doc
    .fontSize(14)
    .fillColor('#4AF2A1')
    .text('Optimisation Summary');

  doc
    .fontSize(12)
    .fillColor('#333333')
    .list(data.phases?.length ? data.phases : ['No completed actions recorded.']);

  doc.moveDown();

  if (data.recommendations?.length) {
    doc.fontSize(14).fillColor('#26734c').text('Recommendations');
    doc.fontSize(12).fillColor('#333333').list(data.recommendations);
    doc.moveDown();
  }

  doc
    .fontSize(10)
    .fillColor('#4AF2A1')
    .text('PcTechGuyOnline — UK Performance Specialists', { align: 'center' })
    .text('pctechguyonline.com', { align: 'center' });

  doc.end();

  return new Promise((resolve, reject) => {
    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
  });
}

module.exports = { generateReport };
