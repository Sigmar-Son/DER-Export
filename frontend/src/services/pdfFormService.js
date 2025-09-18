import { PDFDocument, StandardFonts } from 'pdf-lib';

export async function loadPdfArrayBuffer(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error('PDF konnte nicht geladen werden');
  return await res.arrayBuffer();
}

export async function readAcroFormFields(pdfArrayBuffer) {
  const pdfDoc = await PDFDocument.load(pdfArrayBuffer);
  const form = pdfDoc.getForm();
  const fields = form.getFields();
  const result = [];
  for (const f of fields) {
    try {
      const name = f.getName();
      // Try to read text; other field types will throw
      let value = '';
      if (typeof f.getText === 'function') {
        value = f.getText() || '';
        result.push({ name, type: 'text', value });
        continue;
      }
      // Checkbox
      if (typeof f.isChecked === 'function') {
        result.push({ name, type: 'checkbox', value: f.isChecked() });
        continue;
      }
      // Radio/Dropdown not handled yet explicitly; store placeholder
      result.push({ name, type: 'unknown', value: '' });
    } catch {
      // ignore
    }
  }
  return result;
}

export async function writeAcroFormFields(pdfArrayBuffer, valuesMap) {
  const pdfDoc = await PDFDocument.load(pdfArrayBuffer);
  const form = pdfDoc.getForm();
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const fields = form.getFields();
  for (const f of fields) {
    const name = f.getName();
    if (!(name in valuesMap)) continue;
    const val = valuesMap[name];
    try {
      if (typeof f.setText === 'function') {
        f.setText(String(val ?? ''));
        if (typeof f.setFontSize === 'function') f.setFontSize(12);
        f.updateAppearances(helvetica);
      } else if (typeof f.check === 'function' || typeof f.uncheck === 'function') {
        if (!!val && typeof f.check === 'function') f.check();
        else if (typeof f.uncheck === 'function') f.uncheck();
      }
    } catch (e) {
      // ignore field write errors per field
      // console.warn('write field failed', name, e);
    }
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}