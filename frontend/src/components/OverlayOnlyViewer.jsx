import React, { useEffect, useState } from 'react';

// Character sheet viewer with static background image and transparent overlay
// Props: mapping, values, onChange, readOnly, baseWidth, userId
export default function OverlayOnlyViewer({ mapping = [], values = {}, onChange, readOnly = false, baseWidth = 860, userId }) {
  const [pages, setPages] = useState([]);

  // Build pages structure from mapping
  const buildPages = () => {
    const pageMap = new Map();
    for (const field of mapping) {
      const pageIndex = field.pageIndex || 0;
      if (!pageMap.has(pageIndex)) {
        pageMap.set(pageIndex, {
          index: pageIndex,
          width: Number(field.pageWidth) || 595,
          height: Number(field.pageHeight) || 842,
          fields: [],
        });
      }
      pageMap.get(pageIndex).fields.push(field);
    }
    return Array.from(pageMap.values()).sort((a, b) => a.index - b.index);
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

  const handleInputChange = (fieldName, value) => {
    if (onChange) {
      onChange(fieldName, value);
    }
  };

  const handleCheckboxClick = (fieldName, currentValue) => {
    if (onChange) {
      onChange(fieldName, !currentValue);
    }
  };

  return (
    <div>
      {!pdfLoaded && mapping.length > 0 && (
        <div className="text-center text-amber-700 text-sm py-4">
          Lade Charakterbogen-Hintergrund...
        </div>
      )}
      {pages.map((page) => {
        const scale = baseWidth / page.width;
        return (
          <div
            key={page.index}
            style={{
              position: 'relative',
              width: `${page.width * scale}px`,
              height: `${page.height * scale}px`,
              margin: '0 auto 12px auto',
              borderRadius: '6px',
              overflow: 'hidden',
              boxShadow: '0 1px 4px rgba(0,0,0,0.2)'
            }}
          >
            {/* PDF Background Canvas */}
            <canvas
              ref={(canvas) => {
                if (canvas) {
                  canvasRefs.current.set(page.index, canvas);
                }
              }}
              style={{
                position: 'absolute',
                top: '0',
                left: '0',
                width: '100%',
                height: '100%'
              }}
            />
            
            {/* Overlay Input Fields */}
            <div
              style={{
                position: 'absolute',
                top: '0',
                left: '0',
                width: '100%',
                height: '100%',
                pointerEvents: readOnly ? 'none' : 'auto'
              }}
            >
              {page.fields.map((field) => {
                const [x1, y1, x2, y2] = field.rect;
                const w = (x2 - x1) * scale;
                const h = (y2 - y1) * scale;
                const left = x1 * scale;
                const top = (page.height - y2) * scale;
                
                if (field.type === 'text') {
                  return (
                    <input
                      key={field.name}
                      type="text"
                      value={values[field.name] ?? ''}
                      onChange={(e) => handleInputChange(field.name, e.target.value)}
                      readOnly={readOnly}
                      style={{
                        position: 'absolute',
                        left: `${left}px`,
                        top: `${top}px`,
                        width: `${w}px`,
                        height: `${h}px`,
                        background: readOnly ? 'transparent' : 'rgba(255,255,255,0.8)',
                        border: readOnly ? '1px solid transparent' : '1px solid rgba(184,134,11,0.6)',
                        color: '#111827',
                        padding: '2px 4px',
                        fontSize: `${Math.max(10, Math.min(14, h * 0.5))}px`,
                        fontWeight: '600',
                        borderRadius: '3px',
                        outline: 'none',
                        boxSizing: 'border-box',
                        pointerEvents: readOnly ? 'none' : 'auto'
                      }}
                    />
                  );
                } else {
                  const isChecked = !!values[field.name];
                  const size = Math.min(w, h) * 0.6;
                  return (
                    <div
                      key={field.name}
                      onClick={() => !readOnly && handleCheckboxClick(field.name, isChecked)}
                      style={{
                        position: 'absolute',
                        left: `${left}px`,
                        top: `${top}px`,
                        width: `${w}px`,
                        height: `${h}px`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: readOnly ? 'default' : 'pointer',
                        pointerEvents: readOnly ? 'none' : 'auto'
                      }}
                    >
                      <div
                        style={{
                          width: `${size}px`,
                          height: `${size}px`,
                          borderRadius: '9999px',
                          border: '2px solid rgba(184,134,11,0.6)',
                          background: isChecked 
                            ? 'rgba(184,134,11,0.95)' 
                            : (readOnly ? 'transparent' : 'rgba(255,255,255,0.8)')
                        }}
                      />
                    </div>
                  );
                }
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}