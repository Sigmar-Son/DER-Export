import React, { useEffect, useRef } from 'react';

// Overlay-only viewer: no PDF rendering, just a static container with positioned inputs/dots
// Props: mapping [{name,type,pageIndex,rect,pageWidth,pageHeight}], values {}, onChange, readOnly, baseWidth
export default function OverlayOnlyViewer({ mapping = [], values = {}, onChange, readOnly = false, baseWidth = 860 }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    container.innerHTML = '';

    // Group by page
    const pages = new Map();
    for (const f of mapping) {
      if (!pages.has(f.pageIndex)) pages.set(f.pageIndex, { width: f.pageWidth, height: f.pageHeight, fields: [] });
      pages.get(f.pageIndex).fields.push(f);
    }

    const pageIndices = Array.from(pages.keys()).sort((a,b)=>a-b);

    for (const idx of pageIndices) {
      const page = pages.get(idx);
      const scale = baseWidth / page.width;
      const wrapper = document.createElement('div');
      wrapper.style.position = 'relative';
      wrapper.style.width = `${page.width * scale}px`;
      wrapper.style.height = `${page.height * scale}px`;
      wrapper.style.margin = '0 auto 12px auto';
      wrapper.style.background = 'white';
      wrapper.style.borderRadius = '6px';
      wrapper.style.overflow = 'hidden';
      wrapper.style.boxShadow = '0 1px 4px rgba(0,0,0,0.2)';
      container.appendChild(wrapper);

      for (const f of page.fields) {
        const [x1, y1, x2, y2] = f.rect;
        const w = (x2 - x1) * scale;
        const h = (y2 - y1) * scale;
        const left = x1 * scale;
        const top = (page.height - y2) * scale;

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
          wrapper.appendChild(input);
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
          wrapper.appendChild(dot);
        }
      }
    }
  }, [mapping, values, readOnly, baseWidth, onChange]);

  return <div ref={containerRef} />;
}