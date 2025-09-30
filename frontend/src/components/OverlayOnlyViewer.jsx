import React, { useEffect, useState } from 'react';

// Character sheet viewer with static background image and transparent overlay
// Props: mapping, values, onChange, readOnly, baseWidth, userId
export default function OverlayOnlyViewer({ mapping = [], values = {}, onChange, readOnly = false, baseWidth = 1118, userId }) { // 860 * 1.3 = 1118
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
    if (mapping && mapping.length > 0) {
      setPages(buildPages());
    } else {
      setPages([]);
    }
  }, [mapping]);

  const handleInputChange = (fieldName, value) => {
    if (onChange && userId) {
      onChange(fieldName, value);
    }
  };

  const handleCheckboxClick = (fieldName, currentValue) => {
    if (onChange && userId) {
      onChange(fieldName, !currentValue);
    }
  };

  return (
    <div className="w-full">
      {pages.map((page) => {
        const scale = baseWidth / page.width;
        return (
          <div
            key={`page-${page.index}`}
            className="relative mx-auto mb-3 rounded-lg overflow-hidden shadow-lg"
            style={{
              width: `${page.width * scale}px`,
              height: `${page.height * scale}px`
            }}
          >
            {/* Static Background Image */}
            <img
              src="/charakterbogen-background.png"
              alt="Charakterbogen"
              className="absolute top-0 left-0 w-full h-full object-cover"
              style={{ pointerEvents: 'none' }}
            />
            
            {/* Transparent Overlay with Input Fields */}
            <div
              className="absolute top-0 left-0 w-full h-full"
              style={{
                pointerEvents: readOnly ? 'none' : 'auto'
              }}
              data-user-id={userId}
            >
              {page.fields.map((field) => {
                const [x1, y1, x2, y2] = field.rect;
                const w = (x2 - x1) * scale;
                const h = (y2 - y1) * scale;
                const left = x1 * scale;
                const top = (page.height - y2) * scale;
                
                if (field.type === 'text') {
                  // Scrollbare Felder: Travelling Gear, Virtues, Rewards
                  const isScrollableField = ['Travelling Gear', 'Virtues', 'Rewards'].includes(field.name);
                  
                  if (isScrollableField) {
                    return (
                      <textarea
                        key={`${userId}-${field.name}`}
                        value={values[field.name] ?? ''}
                        onChange={(e) => handleInputChange(field.name, e.target.value)}
                        readOnly={readOnly}
                        className="absolute outline-none resize-none"
                        style={{
                          left: `${left}px`,
                          top: `${top}px`,
                          width: `${w}px`,
                          height: `${h}px`,
                          background: readOnly ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.7)',
                          border: readOnly ? '1px solid rgba(184,134,11,0.2)' : '1px solid rgba(184,134,11,0.5)',
                          color: '#1f2937',
                          padding: '2px 4px',
                          fontSize: `${Math.max(9, Math.min(12, h * 0.12))}px`,
                          fontWeight: '500',
                          borderRadius: '2px',
                          overflow: 'auto',
                          wordWrap: 'break-word',
                          lineHeight: '1.3',
                          fontFamily: 'inherit',
                          pointerEvents: 'auto', // Immer scrollen erlauben
                          cursor: readOnly ? 'default' : 'text'
                        }}
                        placeholder={readOnly ? '' : `${field.name}...`}
                      />
                    );
                  } else {
                    return (
                      <input
                        key={`${userId}-${field.name}`}
                        type="text"
                        value={values[field.name] ?? ''}
                        onChange={(e) => handleInputChange(field.name, e.target.value)}
                        readOnly={readOnly}
                        className="absolute outline-none"
                        style={{
                          left: `${left}px`,
                          top: `${top}px`,
                          width: `${w}px`,
                          height: `${h}px`,
                          background: readOnly ? 'transparent' : 'rgba(255,255,255,0.7)',
                          border: readOnly ? 'none' : '1px solid rgba(184,134,11,0.5)',
                          color: '#1f2937',
                          padding: '1px 3px',
                          fontSize: `${Math.max(9, Math.min(13, h * 0.6))}px`,
                          fontWeight: '500',
                          borderRadius: '2px',
                          pointerEvents: readOnly ? 'none' : 'auto' // Normale Felder: kein Pointer im Read-Only
                        }}
                      />
                    );
                  }
                } else {
                  const isChecked = !!values[field.name];
                  const size = Math.min(w, h) * 0.7;
                  return (
                    <div
                      key={`${userId}-${field.name}`}
                      onClick={() => !readOnly && handleCheckboxClick(field.name, isChecked)}
                      className="absolute flex items-center justify-center"
                      style={{
                        left: `${left}px`,
                        top: `${top}px`,
                        width: `${w}px`,
                        height: `${h}px`,
                        cursor: readOnly ? 'default' : 'pointer'
                      }}
                    >
                      <div
                        className="rounded-full border-2"
                        style={{
                          width: `${size}px`,
                          height: `${size}px`,
                          borderColor: 'rgba(184,134,11,0.8)',
                          backgroundColor: isChecked 
                            ? 'rgba(184,134,11,0.9)' 
                            : (readOnly ? 'transparent' : 'rgba(255,255,255,0.7)')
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