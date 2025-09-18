import { PDFDocument, StandardFonts } from 'pdf-lib';

export async function loadPdfArrayBuffer(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('PDF konnte nicht geladen werden');
  return await res.arrayBuffer();
}

export async function writeOverlayToBlank(pdfArrayBuffer, mapping, valuesMap) {
  const pdfDoc = await PDFDocument.load(pdfArrayBuffer);
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

  for (const m of mapping) {
    const page = pdfDoc.getPage(m.pageIndex);
    const [x1, y1, x2, y2] = m.rect;
    const w = x2 - x1;
    const h = y2 - y1;
    const cx = x1 + w / 2;
    const cy = y1 + h / 2;
    const val = valuesMap[m.name];
    if (val == null || val === '') continue;

    if (m.type === 'text') {
      const fontSize = Math.min(12, Math.max(8, h - 2));
      page.drawText(String(val), {
        x: x1 + 2,
        y: y1 + (h - fontSize) / 2,
        size: fontSize,
        font: helvetica,
        color: undefined,
      });
    } else if (m.type === 'checkbox' || m.type === 'radio') {
      if (val === true || val === 'true' || val === 'on' || val === 1) {
        const r = Math.min(w, h) * 0.35;
        page.drawCircle({ x: cx, y: cy, size: r, color: undefined, borderColor: undefined, opacity: 1, fillOpacity: 1 });
        // pdf-lib drawCircle API in older versions is drawEllipse; fallback:
      }
    }
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}