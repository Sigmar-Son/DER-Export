import { PDFDocument, StandardFonts } from 'pdf-lib';

// Edit form fields in a PDF in-browser and return a new Blob URL
// options: { fieldFontSize: number }
export async function editPdfFormFields(pdfArrayBuffer, formEdits = {}, options = {}) {
  const { fieldFontSize = 18 } = options;
  const pdfDoc = await PDFDocument.load(pdfArrayBuffer);
  const form = pdfDoc.getForm();
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

  // Apply edits
  Object.entries(formEdits).forEach(([fieldName, value]) => {
    try {
      const field = form.getTextField(fieldName);
      field.setText(String(value ?? ''));
      field.setFontSize(fieldFontSize);
      field.updateAppearances(helvetica);
    } catch (e) {
      // ignore fields that don't exist or are not text fields
      // console.warn(`Field not editable: ${fieldName}`, e);
    }
  });

  // Also enforce font size for all text fields if desired
  form.getFields().forEach((f) => {
    try {
      if (typeof f.setFontSize === 'function') {
        f.setFontSize(fieldFontSize);
        f.updateAppearances(helvetica);
      }
    } catch (e) { console.warn('Font size update failed:', e.message); }
  });

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}