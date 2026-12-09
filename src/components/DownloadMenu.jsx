import React, { useState, useRef, useEffect } from 'react';

const FORMATS = [
  { id: 'pdf', label: 'PDF' },
  { id: 'md', label: 'Markdown' },
  { id: 'txt', label: 'Text' }
];

export default function DownloadMenu({ onExport }) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const onPointer = (e) => !ref.current?.contains(e.target) && setIsOpen(false);
    const onKey = (e) => e.key === 'Escape' && setIsOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  return (
    <div className="download" ref={ref}>
      <button
        type="button"
        className={`download-btn${isOpen ? ' open' : ''}`}
        onClick={() => setIsOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="Download"
        title="Download"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
        </svg>
      </button>

      {isOpen && (
        <div className="download-menu" role="menu">
          {FORMATS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              className="download-item"
              onClick={() => {
                setIsOpen(false);
                onExport(id);
              }}
            >
              {label}
              <span className="download-ext">.{id}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
