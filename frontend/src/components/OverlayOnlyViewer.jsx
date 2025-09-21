import React, { useEffect, useRef, useState } from 'react';

// Character sheet viewer with PDF background and transparent overlay
// Props: mapping [{name,type,pageIndex,rect,pageWidth,pageHeight}], values {}, onChange, readOnly, baseWidth
export default function OverlayOnlyViewer({ mapping = [], values = {}, onChange, readOnly = false, baseWidth = 860 }) {
  const containerRef = useRef(null);
  const overlaysRef = useRef(new Map()); // name -> element
  const canvasRefs = useRef(new Map()); // pageIndex -> canvas
  const [pdfLoaded, setPdfLoaded] = useState(false);

  // PDF URL for character sheet background
  const PDF_URL = 'https://customer-assets.emergentagent.com/job_dereinering/artifacts/i3tu2i58_Charakterbogen.pdf';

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

  // Effect 1: Create wrappers with PDF background and overlay elements when mapping changes
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = '';
    overlaysRef.current.clear();
    canvasRefs.current.clear();

    if (!mapping || mapping.length === 0) return;

    const pages = buildPages();

    for (const page of pages) {
      const scale = baseWidth / page.width;
      const wrapper = document.createElement('div');
      Object.assign(wrapper.style, {
        position: 'relative', width: `${page.width * scale}px`, height: `${page.height * scale}px`,
        margin: '0 auto 12px auto', borderRadius: '6px', overflow: 'hidden',
        boxShadow: '0 1px 4px rgba(0,0,0,0.2)'
      });
      container.appendChild(wrapper);

      // Create canvas for PDF background
      const canvas = document.createElement('canvas');
      Object.assign(canvas.style, {
        position: 'absolute', top: '0', left: '0', width: '100%', height: '100%'
      });
      wrapper.appendChild(canvas);
      canvasRefs.current.set(page.index, canvas);

      // Create overlay container for input fields
      const overlayContainer = document.createElement('div');
      Object.assign(overlayContainer.style, {
        position: 'absolute', top: '0', left: '0', width: '100%', height: '100%',
        pointerEvents: readOnly ? 'none' : 'auto'
      });
      wrapper.appendChild(overlayContainer);

      for (const f of page.fields) {
        const [x1, y1, x2, y2] = f.rect;
        const w = (x2 - x1) * scale;
        const h = (y2 - y1) * scale;
        const left = x1 * scale;
        const top = (page.height - y2) * scale;

        if (f.type === 'text') {
          const input = document.createElement('input');
          input.type = 'text';
          input.readOnly = !!readOnly;
          Object.assign(input.style, {
            position: 'absolute', left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`,
            background: readOnly ? 'transparent' : 'rgba(255,255,255,0.8)',
            border: readOnly ? '1px solid transparent' : '1px solid rgba(184,134,11,0.6)',
            color: '#111827', padding: '2px 4px', fontSize: `${Math.max(10, Math.min(14, h * 0.5))}px`, fontWeight: '600',
            borderRadius: '3px', outline: 'none', boxSizing: 'border-box',
            pointerEvents: readOnly ? 'none' : 'auto'
          });
          input.value = values[f.name] ?? '';
          input.addEventListener('input', (e) => onChange && onChange(f.name, e.target.value));
          overlayContainer.appendChild(input);
          overlaysRef.current.set(f.name, input);
        } else {
          const dot = document.createElement('div');
          Object.assign(dot.style, {
            position: 'absolute', left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`, display: 'flex',
            alignItems: 'center', justifyContent: 'center', cursor: readOnly ? 'default' : 'pointer',
            pointerEvents: readOnly ? 'none' : 'auto'
          });
          const inner = document.createElement('div');
          const size = Math.min(w, h) * 0.6;
          Object.assign(inner.style, {
            width: `${size}px`, height: `${size}px`, borderRadius: '9999px', 
            border: '2px solid rgba(184,134,11,0.6)',
            background: values[f.name] ? 'rgba(184,134,11,0.95)' : (readOnly ? 'transparent' : 'rgba(255,255,255,0.8)')
          });
          if (!readOnly) {
            dot.addEventListener('click', () => {
              const next = !values[f.name];
              onChange && onChange(f.name, next);
              inner.style.background = next ? 'rgba(184,134,11,0.95)' : 'rgba(255,255,255,0.8)';
            });
          }
          dot.appendChild(inner);
          overlayContainer.appendChild(dot);
          overlaysRef.current.set(f.name, inner);
        }
      }
    }

    // Load PDF background after DOM is ready
    loadPDFBackground(pages);
  }, [mapping, readOnly, baseWidth, onChange]);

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