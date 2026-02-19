import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { BookOpen, Map, FileText, Loader2, ChevronRight } from 'lucide-react';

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

  return (
    <div className="w-full h-full flex gap-4">
      {/* Sidebar - Document List */}
      <div className="w-64 flex-shrink-0">
        <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg h-full">
          <CardHeader>
            <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
              <BookOpen className="w-5 h-5" />
              Themen
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {documents.map((doc) => (
              <button
                key={doc.id}
                onClick={() => setCurrentDoc(doc)}
                className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors flex items-center justify-between group ${
                  currentDoc?.id === doc.id
                    ? 'bg-amber-200 text-amber-900 shadow-sm'
                    : 'text-amber-700 hover:bg-amber-100 hover:text-amber-900'
                }`}
              >
                <span className="truncate">{doc.title}</span>
                {currentDoc?.id === doc.id && (
                  <ChevronRight className="w-4 h-4 text-amber-600" />
                )}
              </button>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Main Content - PDF Viewer */}
      <div className="flex-1 min-w-0">
        <Card className="bg-gradient-to-br from-amber-50 to-yellow-50 border-amber-200 shadow-lg h-full flex flex-col">
          <CardHeader className="flex-shrink-0">
            <CardTitle className="text-amber-900 text-lg flex items-center gap-2">
              <FileText className="w-5 h-5" />
              {currentDoc ? currentDoc.title : 'Regelwerk'}
              {pdfLoading && (
                <Loader2 className="w-4 h-4 animate-spin text-amber-600 ml-2" />
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 min-h-0 p-0 relative overflow-hidden rounded-b-lg">
            {currentDoc ? (
              <>
                {pdfLoading && (
                  <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10 backdrop-blur-sm transition-opacity duration-300">
                    <div className="flex flex-col items-center gap-3 text-amber-700">
                      <Loader2 className="w-8 h-8 animate-spin" />
                      <span className="text-sm font-medium">Lade Dokument...</span>
                    </div>
                  </div>
                )}
                <iframe
                  src={`${process.env.REACT_APP_BACKEND_URL}/api/wiki/documents/${currentDoc.id}/file#view=FitH`}
                  className="w-full h-full border-0"
                  title={currentDoc.title}
                  onLoad={handleIframeLoad}
                  onLoadStart={handleIframeLoadStart}
                />
              </>
            ) : (
              <div className="flex items-center justify-center h-full text-amber-700/50">
                Wähle ein Thema aus der Liste
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Wiki;
