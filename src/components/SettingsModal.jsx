import React, { useEffect, useRef, useState } from 'react';
import { SETTINGS_SECTIONS } from '../utils/settings';

export default function SettingsModal({ settings, onChange, onClearHistory, onClose }) {
  const dialogRef = useRef(null);
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    dialogRef.current?.focus();

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      // Keep Tab inside the dialog.
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll('button');
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previouslyFocused && previouslyFocused.focus) previouslyFocused.focus({ preventScroll: true });
    };
  }, [onClose]);

  return (
    <div className="settings-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="settings-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        tabIndex={-1}
        ref={dialogRef}
      >
        <div className="settings-header">
          <h2 id="settings-title" className="settings-title">Settings</h2>
          <button type="button" className="settings-close" onClick={onClose} aria-label="Close settings">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <div className="settings-body">
          {SETTINGS_SECTIONS.map((section) => (
            <section key={section.title} className="settings-section">
              <h3 className="settings-section-title">{section.title}</h3>
              {section.description && <p className="settings-section-desc">{section.description}</p>}
              {section.items.map(({ key, label, hint }) => (
                <button
                  key={key}
                  type="button"
                  role="switch"
                  aria-checked={!!settings[key]}
                  className="settings-row"
                  onClick={() => onChange({ ...settings, [key]: !settings[key] })}
                >
                  <span className="settings-row-text">
                    <span className="settings-row-label">{label}</span>
                    <span className="settings-row-hint">{hint}</span>
                  </span>
                  <span className={`settings-switch${settings[key] ? ' on' : ''}`} aria-hidden="true">
                    <span className="settings-switch-knob" />
                  </span>
                </button>
              ))}
            </section>
          ))}

          <div className="settings-footer">
            <span className="settings-row-hint">Habit tracking stores word counts on this device only, never your text.</span>
            <button
              type="button"
              className="settings-text-btn"
              onClick={() => {
                onClearHistory();
                setCleared(true);
              }}
              disabled={cleared}
            >
              {cleared ? 'Cleared' : 'Clear history'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
