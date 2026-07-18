import React, { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf';

// Use local module worker via import.meta.url to avoid CDN/runtime issues
GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

// Renders a PDF to canvas and overlays HTML inputs at field rects without re-rendering canvas on input
// Props:
// - fileUrl: string
// - mapping: [{name, type, pageIndex, rect:[x1,y1,x2,y2]}]
// - values: { [name]: any }
// - onChange: (name, value) => void
// - readOnly: boolean
// - maxWidth: number (default 860)
// - renderMode: 'preview' | 'full' (preview renders only first page for speed)
export default function PdfOverlayViewer({ fileUrl, mapping = [], values = {}, onChange, readOnly = false, maxWidth = 860, renderMode = 'preview' }) {
  const containerRef = useRef(null);
  const overlaysRef = useRef(new Map()); // name -> element
  const scaleRef = useRef(1);
  const viewportHeightRef = useRef(0);
  const [isRendering, setIsRendering] = useState(false);

  // Effect 1: Render canvases when fileUrl or renderMode changes (not on values)
  useEffect(() => {
    let cancelled = false;
    async function renderPdf() {
      if (!fileUrl || !containerRef.current) return;
      const container = containerRef.current;
      while (container.firstChild) container.removeChild(container.firstChild);
      overlaysRef.current.clear();
      setIsRendering(true);
      try {
        const loadingTask = getDocument({ url: fileUrl });
        const pdf = await loadingTask.promise;
        const pageCount = renderMode === 'full' ? pdf.numPages : Math.min(1, pdf.numPages);

        for (let i = 1; i <= pageCount; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1 });
          const scale = Math.min(maxWidth / viewport.width, 1.5);
          const scaled = page.getViewport({ scale });
          scaleRef.current = scale;
          viewportHeightRef.current = viewport.height;

          const wrapper = document.createElement('div');
          wrapper.style.position = 'relative';
          wrapper.style.width = `${scaled.width}px`;
          wrapper.style.height = `${scaled.height}px`;
          wrapper.style.margin = '0 auto 12px auto';
          wrapper.style.background = 'white';
          wrapper.style.borderRadius = '6px';
          wrapper.style.overflow = 'hidden';

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(scaled.width);
          canvas.height = Math.floor(scaled.height);
          canvas.style.width = `${scaled.width}px`;
          canvas.style.height = `${scaled.height}px`;

          wrapper.appendChild(canvas);
          container.appendChild(wrapper);

          const ctx = canvas.getContext('2d');
          await page.render({ canvasContext: ctx, viewport: scaled }).promise;
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('PDF render error', e);
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    }
    renderPdf();
    return () => { cancelled = true; };
  }, [fileUrl, renderMode, maxWidth]);

  // Effect 2: (Re)create overlay elements when mapping changes or after canvas render
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    // Remove old overlays
    overlaysRef.current.forEach((el) => el.remove());
    overlaysRef.current.clear();

    const wrappers = container.querySelectorAll('div');
    const scale = scaleRef.current;
    const viewportH = viewportHeightRef.current;

    // Group mapping by pageIndex (assuming one wrapper per page in order)
    mapping.forEach((f) => {
      const pageWrapper = wrappers[f.pageIndex];
      if (!pageWrapper) return;

      const [x1, y1, x2, y2] = f.rect;
      const w = (x2 - x1) * scale;
      const h = (y2 - y1) * scale;
      const left = x1 * scale;
      const top = (viewportH - y2) * scale;

      if (f.type === 'text') {
        const input = document.createElement('input');
        input.type = 'text';
        input.value = values[f.name] ?? '';
        input.readOnly = !!readOnly;
        Object.assign(input.style, {
          position: 'absolute', left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`,
          background: 'transparent', border: readOnly ? '1px solid rgba(0,0,0,0.05)' : '1px solid rgba(184,134,11,0.6)',
          color: '#111827', padding: '2px 4px', fontSize: `${Math.max(10, Math.min(14, h * 0.5))}px`, fontWeight: '600',
          borderRadius: '3px', outline: 'none', boxSizing: 'border-box'
        });
        input.addEventListener('input', (e) => onChange && onChange(f.name, e.target.value));
        pageWrapper.appendChild(input);
        overlaysRef.current.set(f.name, input);
      } else {
        const dot = document.createElement('div');
        Object.assign(dot.style, {
          position: 'absolute', left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`, display: 'flex',
          alignItems: 'center', justifyContent: 'center', cursor: readOnly ? 'default' : 'pointer'
        });
        const inner = document.createElement('div');
        const size = Math.min(w, h) * 0.6;
        Object.assign(inner.style, {
          width: `${size}px`, height: `${size}px`, borderRadius: '9999px', border: '2px solid rgba(184,134,11,0.6)',
          background: values[f.name] ? 'rgba(184,134,11,0.95)' : 'transparent'
        });
        if (!readOnly) {
          dot.addEventListener('click', () => {
            const next = !values[f.name];
            onChange && onChange(f.name, next);
            inner.style.background = next ? 'rgba(184,134,11,0.95)' : 'transparent';
          });
        }
        dot.appendChild(inner);
        pageWrapper.appendChild(dot);
        overlaysRef.current.set(f.name, inner);
      }
    });
  }, [mapping, readOnly]);

  // Effect 3: Update overlay values without re-rendering PDF or recreating elements
  useEffect(() => {
    overlaysRef.current.forEach((el, name) => {
      const val = values[name];
      if (el.tagName === 'INPUT') {
        if (el.value !== (val ?? '')) el.value = val ?? '';
      } else {
        // inner dot element
        el.style.background = val ? 'rgba(184,134,11,0.95)' : 'transparent';
      }
    });
  }, [values]);

  return (
    <div>
      {isRendering && (
        <div className="text-center text-amber-300 text-sm mb-2">Lade Charakterbogen...</div>
      )}
      <div ref={containerRef} />
    </div>
  );
}