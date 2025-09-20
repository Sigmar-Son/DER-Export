import React, { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/build/pdf';

// Use local module worker via import.meta.url to avoid CDN/runtime issues
GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

// Renders a PDF to canvas and overlays HTML inputs at field rects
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
  const [isRendering, setIsRendering] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function render() {
      if (!fileUrl || !containerRef.current) return;
      const container = containerRef.current;
      container.innerHTML = '';
      setIsRendering(true);
      try {
        const loadingTask = getDocument({ url: fileUrl });
        const pdf = await loadingTask.promise;

        const pageCount = renderMode === 'full' ? pdf.numPages : Math.min(1, pdf.numPages);

        for (let i = 1; i <= pageCount; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1 });
          const scale = Math.min(maxWidth / viewport.width, 1.5); // limit scaling up
          const scaled = page.getViewport({ scale });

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

          // Overlay fields for this page
          const pageFields = mapping.filter(m => m.pageIndex === (i - 1));
          for (const f of pageFields) {
            const [x1, y1, x2, y2] = f.rect;
            const w = (x2 - x1) * scale;
            const h = (y2 - y1) * scale;
            const left = x1 * scale;
            const top = (viewport.height - y2) * scale; // invert Y

            if (f.type === 'text') {
              const input = document.createElement('input');
              input.type = 'text';
              input.value = values[f.name] ?? '';
              input.readOnly = !!readOnly;
              input.style.position = 'absolute';
              input.style.left = `${left}px`;
              input.style.top = `${top}px`;
              input.style.width = `${w}px`;
              input.style.height = `${h}px`;
              input.style.background = 'transparent';
              input.style.border = readOnly ? '1px solid rgba(0,0,0,0.05)' : '1px solid rgba(184,134,11,0.6)';
              input.style.color = '#111827';
              input.style.padding = '2px 4px';
              input.style.fontSize = `${Math.max(10, Math.min(14, h * 0.5))}px`;
              input.style.fontWeight = '600';
              input.style.borderRadius = '3px';
              input.style.outline = 'none';
              input.style.boxSizing = 'border-box';
              input.addEventListener('input', (e) => onChange && onChange(f.name, e.target.value));
              wrapper.appendChild(input);
            } else {
              // checkbox or radio: render clickable dot
              const dot = document.createElement('div');
              dot.style.position = 'absolute';
              dot.style.left = `${left}px`;
              dot.style.top = `${top}px`;
              dot.style.width = `${w}px`;
              dot.style.height = `${h}px`;
              dot.style.display = 'flex';
              dot.style.alignItems = 'center';
              dot.style.justifyContent = 'center';
              dot.style.cursor = readOnly ? 'default' : 'pointer';

              const inner = document.createElement('div');
              const size = Math.min(w, h) * 0.6;
              inner.style.width = `${size}px`;
              inner.style.height = `${size}px`;
              inner.style.borderRadius = '9999px';
              inner.style.border = '2px solid rgba(184,134,11,0.6)';
              inner.style.background = values[f.name] ? 'rgba(184,134,11,0.95)' : 'transparent';

              if (!readOnly) {
                dot.addEventListener('click', () => {
                  const next = !values[f.name];
                  onChange && onChange(f.name, next);
                  inner.style.background = next ? 'rgba(184,134,11,0.95)' : 'transparent';
                });
              }

              dot.appendChild(inner);
              wrapper.appendChild(dot);
            }
          }
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('PDF render error', e);
      } finally {
        if (!cancelled) setIsRendering(false);
      }
    }
    render();

    return () => { cancelled = true; };
  }, [fileUrl, mapping, values, readOnly, maxWidth, renderMode]);

  return (
    <div>
      {isRendering && (
        <div className="text-center text-amber-300 text-sm mb-2">Lade Charakterbogen...</div>
      )}
      <div ref={containerRef} />
    </div>
  );
}