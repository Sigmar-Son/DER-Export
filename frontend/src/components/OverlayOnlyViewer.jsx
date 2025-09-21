import React, { useEffect, useRef, useState } from 'react';

// Character sheet viewer with PDF background and transparent overlay
// Props: mapping [{name,type,pageIndex,rect,pageWidth,pageHeight}], values {}, onChange, readOnly, baseWidth
export default function OverlayOnlyViewer({ mapping = [], values = {}, onChange, readOnly = false, baseWidth = 860 }) {
  const [pdfLoaded, setPdfLoaded] = useState(false);
  const [pages, setPages] = useState([]);
  const canvasRefs = useRef(new Map()); // pageIndex -> canvas

  // PDF URL for character sheet background - updated to new upload
  const PDF_URL = 'https://customer-assets.emergentagent.com/job_fellowship-dice/artifacts/zy0sy5bl_Charakterbogen.pdf';

  // Helper: build pages structure with safe defaults
  const buildPages = () => {
    const pages = new Map();
    for (const f of mapping) {
      const page = pages.get(f.pageIndex) || {
        width: Number(f.pageWidth) || 595, // A4 width in pt default
        height: Number(f.pageHeight) || 842, // A4 height in pt default
        fields: [],
      };
      page.fields.push(f);
      pages.set(f.pageIndex, page);
    }
    return Array.from(pages.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([idx, page]) => ({ index: idx, ...page }));
  };

  // Load and render PDF background
  const loadPDFBackground = async (pages) => {
    try {
      const pdfjsLib = window.pdfjsLib;
      if (!pdfjsLib) {
        console.error('PDF.js not loaded');
        return;
      }

      const pdf = await pdfjsLib.getDocument(PDF_URL).promise;
      
      for (const page of pages) {
        const pdfPage = await pdf.getPage(page.index + 1); // PDF pages are 1-indexed
        const canvas = canvasRefs.current.get(page.index);
        
        if (canvas) {
          const context = canvas.getContext('2d');
          const scale = baseWidth / page.width;
          const viewport = pdfPage.getViewport({ scale });
          
          canvas.width = viewport.width;
          canvas.height = viewport.height;
          
          await pdfPage.render({
            canvasContext: context,
            viewport: viewport
          }).promise;
        }
      }
      
      setPdfLoaded(true);
    } catch (error) {
      console.error('Failed to load PDF background:', error);
      setPdfLoaded(true); // Continue even if PDF fails to load
    }
  };

  // Build pages when mapping changes
  useEffect(() => {
    if (!mapping || mapping.length === 0) {
      setPages([]);
      return;
    }
    const builtPages = buildPages();
    setPages(builtPages);
    loadPDFBackground(builtPages);
  }, [mapping, baseWidth]);

  // Effect 2: Update overlay values without rebuilding
  useEffect(() => {
    if (!overlaysRef.current) return;
    overlaysRef.current.forEach((el, name) => {
      const val = values[name];
      if (el.tagName === 'INPUT') {
        if (el.value !== (val ?? '')) el.value = val ?? '';
        // Update input styling based on readOnly
        el.style.background = readOnly ? 'transparent' : 'rgba(255,255,255,0.8)';
        el.style.border = readOnly ? '1px solid transparent' : '1px solid rgba(184,134,11,0.6)';
        el.style.pointerEvents = readOnly ? 'none' : 'auto';
      } else {
        // Update checkbox/radio styling
        if (val) {
          el.style.background = 'rgba(184,134,11,0.95)';
        } else {
          el.style.background = readOnly ? 'transparent' : 'rgba(255,255,255,0.8)';
        }
      }
    });
  }, [values, readOnly]);

  // Load PDF.js script if not already loaded
  useEffect(() => {
    if (!window.pdfjsLib) {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
      script.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      };
      document.head.appendChild(script);
    }
  }, []);

  return (
    <div ref={containerRef}>
      {!pdfLoaded && mapping.length > 0 && (
        <div className="text-center text-amber-700 text-sm py-4">
          Lade Charakterbogen-Hintergrund...
        </div>
      )}
    </div>
  );
}