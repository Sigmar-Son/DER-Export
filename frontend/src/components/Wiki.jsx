import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { BookOpen, Map, FileText, Loader2 } from 'lucide-react';

const Wiki = ({ sessionData }) => {
  const [documents, setDocuments] = useState([]);
  const [currentDoc, setCurrentDoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pdfLoading, setPdfLoading] = useState(false);

  useEffect(() => {
    loadDocuments();
  }, []);

  const loadDocuments = async () => {
    try {
      const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/api/wiki/documents`);
      if (response.ok) {
        const docs = await response.json();
        setDocuments(docs);
        
        // Set "Reisen" as current document if available
        const reisenDoc = docs.find(doc => doc.title.toLowerCase().includes('reisen'));
        if (reisenDoc) {
          setCurrentDoc(reisenDoc);
        } else if (docs.length > 0) {
          setCurrentDoc(docs[0]);
        }
      } else {
        console.error('Failed to load documents:', response.status);
      }
    } catch (error) {
      console.error('Failed to load documents:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleIframeLoad = () => {
    setPdfLoading(false);
  };

  const handleIframeLoadStart = () => {
    setPdfLoading(true);
  };

  // Set PDF loading when document changes
  useEffect(() => {
    if (currentDoc) {
      setPdfLoading(true);
    }
  }, [currentDoc]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-2 text-amber-700">
          <Loader2 className="w-5 h-5 animate-spin" />
          Lade Regeln...
        </div>
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="text-center py-12">
        <div className="bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-200 rounded-lg p-8 max-w-md mx-auto">
          <FileText className="w-12 h-12 text-amber-600 mx-auto mb-4" />
          <h3 className="text-amber-900 text-lg font-semibold mb-2">Keine Regeln vorhanden</h3>
          <p className="text-amber-700 text-sm">
            Die Regeln werden noch hochgeladen...
          </p>
        </div>
      </div>
    );
  }

  if (!currentDoc) {
    return (
      <div className="text-center py-12">
        <div className="text-amber-700">Kein Dokument ausgewählt</div>
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg h-full">
        <CardHeader>
          <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
            <BookOpen className="w-5 h-5" />
            Wiki - {currentDoc.title}
            {pdfLoading && (
              <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="h-full overflow-hidden">
          {/* PDF Viewer with Loading Indicator */}
          <div className="w-full h-full bg-white border border-amber-200 rounded-lg relative">
            {pdfLoading && (
              <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                <div className="flex items-center gap-3 text-amber-700">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-lg">PDF wird geladen...</span>
                </div>
              </div>
            )}
            <iframe
              src={`${process.env.REACT_APP_BACKEND_URL}/api/wiki/documents/${currentDoc.id}/file#view=FitH`}
              className="w-full h-full border-0 rounded-lg"
              title={currentDoc.title}
              style={{ minHeight: '600px' }}
              onLoad={handleIframeLoad}
              onLoadStart={handleIframeLoadStart}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Wiki;