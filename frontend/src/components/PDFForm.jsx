import React, { useState, useEffect, useRef } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import { PDFDocument, rgb } from 'pdf-lib';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Save, ZoomIn, ZoomOut, RotateCcw, FileText } from 'lucide-react';
import { toast } from '../hooks/use-toast';
import { CharacterService } from '../services/characterService';

// Set up PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.js`;

const PDFForm = ({ sessionData }) => {
  const [pdfDocument, setPdfDocument] = useState(null);
  const [pdfBytes, setPdfBytes] = useState(null);
  const [formData, setFormData] = useState({});
  const [numPages, setNumPages] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formFields, setFormFields] = useState([]);
  const canvasRef = useRef(null);

  const PDF_URL = 'https://customer-assets.emergentagent.com/job_aba1e11a-d2f0-470c-8a1d-c0600d2161ca/artifacts/swdlgfj2_Charakterbogen%20%28ausf%C3%BCllbar%29.pdf';

  // Load PDF and extract form fields
  useEffect(() => {
    // Only load if we have valid session data
    if (sessionData?.sessionId && sessionData?.playerId) {
      loadPDF();
      loadSavedData();
    }
  }, [sessionData?.sessionId, sessionData?.playerId]);

  const loadPDF = async () => {
    try {
      setIsLoading(true);
      
      // Fetch PDF
      const response = await fetch(PDF_URL);
      const arrayBuffer = await response.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      
      // Load with PDF-lib for form manipulation
      const pdfDoc = await PDFDocument.load(uint8Array);
      const form = pdfDoc.getForm();
      const fields = form.getFields();
      
      console.log('PDF Form Fields:', fields.map(field => ({
        name: field.getName(),
        type: field.constructor.name
      })));
      
      setPdfDocument(pdfDoc);
      setPdfBytes(uint8Array);
      setFormFields(fields);
      
    } catch (error) {
      console.error('Error loading PDF:', error);
      toast({
        title: 'Fehler beim Laden',
        description: 'PDF konnte nicht geladen werden.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const loadSavedData = async () => {
    if (!sessionData?.sessionId || !sessionData?.playerId) return;

    try {
      const characterSheet = await CharacterService.getCharacterSheet(
        sessionData.sessionId,
        sessionData.playerId
      );
      
      if (characterSheet?.data?.pdfFormData) {
        setFormData(characterSheet.data.pdfFormData);
        await fillPDFForm(characterSheet.data.pdfFormData);
      }
    } catch (error) {
      console.error('Error loading saved data:', error);
    }
  };

  const fillPDFForm = async (data) => {
    if (!pdfDocument) return;

    try {
      const form = pdfDocument.getForm();
      
      // Fill form fields with saved data
      Object.entries(data).forEach(([fieldName, value]) => {
        try {
          const field = form.getField(fieldName);
          if (field) {
            if (field.constructor.name === 'PDFTextField') {
              field.setText(String(value));
            } else if (field.constructor.name === 'PDFCheckBox') {
              if (value) field.check();
              else field.uncheck();
            }
          }
        } catch (err) {
          console.warn(`Could not fill field ${fieldName}:`, err);
        }
      });

      // Generate new PDF bytes with filled form
      const filledPdfBytes = await pdfDocument.save();
      setPdfBytes(filledPdfBytes);
      
    } catch (error) {
      console.error('Error filling PDF form:', error);
    }
  };

  const handleFormFieldChange = async (fieldName, value) => {
    const newFormData = { ...formData, [fieldName]: value };
    setFormData(newFormData);
    
    // Update PDF in real-time
    await fillPDFForm(newFormData);
  };

  const handleSave = async () => {
    if (!sessionData?.sessionId || !sessionData?.playerId) return;

    setIsSaving(true);
    try {
      // Save form data to backend
      await CharacterService.updateCharacterSheet(
        sessionData.sessionId,
        sessionData.playerId,
        {
          data: {
            pdfFormData: formData,
            fontSize: scale,
            lastUpdated: new Date().toISOString()
          }
        }
      );

      toast({
        title: 'Gespeichert',
        description: 'Charakterbogen wurde erfolgreich gespeichert.',
      });
    } catch (error) {
      console.error('Error saving:', error);
      toast({
        title: 'Speicherfehler',
        description: 'Charakterbogen konnte nicht gespeichert werden.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center text-amber-200">
          <FileText className="w-12 h-12 mx-auto mb-4 opacity-50 animate-pulse" />
          <p>PDF wird geladen...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* PDF Controls */}
      <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <Button
                  onClick={() => setScale(Math.max(0.5, scale - 0.1))}
                  size="sm"
                  variant="outline"
                  className="border-amber-400"
                >
                  <ZoomOut className="w-4 h-4" />
                </Button>
                <span className="text-amber-800 font-semibold">
                  {Math.round(scale * 100)}%
                </span>
                <Button
                  onClick={() => setScale(Math.min(2.0, scale + 0.1))}
                  size="sm"
                  variant="outline"
                  className="border-amber-400"
                >
                  <ZoomIn className="w-4 h-4" />
                </Button>
                <Button
                  onClick={() => setScale(1.0)}
                  size="sm"
                  variant="outline"
                  className="border-amber-400"
                >
                  <RotateCcw className="w-4 h-4" />
                </Button>
              </div>
              
              {numPages && (
                <span className="text-amber-800 text-sm">
                  Seite {pageNumber} von {numPages}
                </span>
              )}
            </div>

            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <Save className="w-4 h-4 mr-2" />
              {isSaving ? 'Speichert...' : 'Speichern'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* PDF Display */}
      <div className="bg-white border-2 border-amber-400 rounded-lg overflow-hidden">
        {pdfBytes && (
          <Document
            file={pdfBytes}
            onLoadSuccess={onDocumentLoadSuccess}
            loading={
              <div className="flex items-center justify-center h-64">
                <div className="text-amber-800">PDF wird gerendert...</div>
              </div>
            }
            error={
              <div className="flex items-center justify-center h-64">
                <div className="text-red-600">Fehler beim Laden des PDF</div>
              </div>
            }
          >
            <Page
              pageNumber={pageNumber}
              scale={scale}
              renderAnnotationLayer={true}
              renderTextLayer={true}
              className="mx-auto"
            />
          </Document>
        )}
      </div>

      {/* Form Fields Debug (can be removed in production) */}
      {formFields.length > 0 && (
        <Card className="bg-gradient-to-b from-amber-100/95 to-amber-50/90 border-2 border-amber-400">
          <CardContent className="p-4">
            <h3 className="text-amber-900 font-semibold mb-2">
              Formularfelder ({formFields.length})
            </h3>
            <div className="text-xs text-amber-700 max-h-32 overflow-y-auto">
              {formFields.map((field, index) => (
                <div key={index}>
                  {field.getName()} ({field.constructor.name})
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default PDFForm;