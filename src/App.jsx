import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Header from './components/Header';
import Editor from './components/Editor';
import SettingsModal from './components/SettingsModal';
import { countWords } from './utils/stats';
import { exportAsMarkdown, exportAsPDF, exportAsPlainText } from './utils/export';
import { lintText, applySuggestion } from './utils/harper';
import { analyzeWriting, mergeIssues, recordWriting, findHabits, clearProfile } from './humanize';
import { loadSettings, saveSettings } from './utils/settings';
import './App.css';

const STORAGE_KEY = 'noteiler_doc';

function loadDoc() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);

    // Migrate from the old multi-note storage: keep the note that was open.
    const legacy = JSON.parse(localStorage.getItem('noteiler_docs') || 'null');
    if (Array.isArray(legacy) && legacy.length) {
      const activeId = localStorage.getItem('noteiler_active_doc_id');
      const doc = legacy.find((d) => d.id === activeId) || legacy[0];
      return { title: doc.title || '', content: doc.content || '' };
    }
  } catch {}
  return { title: '', content: '' };
}

export default function App() {
  const [doc, setDoc] = useState(loadDoc);
  const [selectedWords, setSelectedWords] = useState(0);
  const [harperIssues, setHarperIssues] = useState([]);
  const [toast, setToast] = useState(null);
  const [settings, setSettings] = useState(loadSettings);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const docRef = useRef(doc);
  const toastTimerRef = useRef(null);
  const harperRequestRef = useRef(0);

  useEffect(() => {
    docRef.current = doc;
    const timer = setTimeout(() => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(doc)); } catch {}
    }, 500);
    return () => clearTimeout(timer);
  }, [doc]);

  useEffect(() => {
    const save = () => {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(docRef.current)); } catch {}
    };
    const onVisibility = () => document.visibilityState === 'hidden' && save();
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', onVisibility);
      save();
    };
  }, []);

  useEffect(() => () => clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const showToast = useCallback((message) => {
    clearTimeout(toastTimerRef.current);
    setToast(message);
    toastTimerRef.current = setTimeout(() => setToast(null), 2000);
  }, []);

  const handleTitleChange = useCallback((title) => setDoc((d) => ({ ...d, title })), []);
  const handleContentChange = useCallback((content) => setDoc((d) => ({ ...d, content })), []);

  useEffect(() => {
    const text = doc.content;
    const timer = setTimeout(async () => {
      const requestId = ++harperRequestRef.current;
      if (!text || !text.trim()) {
        if (requestId === harperRequestRef.current) setHarperIssues([]);
        return;
      }
      const grammar = settings.grammar ? await lintText(text) : [];
      if (requestId !== harperRequestRef.current) return;
      const habits = settings.habits ? findHabits(recordWriting(text)) : undefined;
      setHarperIssues(mergeIssues(grammar, analyzeWriting(text, settings, habits)));
    }, 750);
    return () => clearTimeout(timer);
  }, [doc.content, settings]);

  const handleApplyHarperSuggestion = useCallback((issue, suggestion) => {
    handleContentChange(applySuggestion(docRef.current.content, issue, suggestion));
  }, [handleContentChange]);

  const words = useMemo(() => countWords(doc.content), [doc.content]);

  const handleExport = useCallback((format) => {
    const { title, content } = docRef.current;
    const exporters = { pdf: exportAsPDF, md: exportAsMarkdown, txt: exportAsPlainText };
    try {
      showToast(`Saved ${exporters[format](content, title)}`);
    } catch {
      showToast('Export failed');
    }
  }, [showToast]);

  return (
    <div className="app-container">
      <Header words={words} selectedWords={selectedWords} onExport={handleExport} onOpenSettings={openSettings} />

      <main className="editor-pane" aria-label="Writing area">
        <Editor
          docId="doc"
          title={doc.title}
          onTitleChange={handleTitleChange}
          content={doc.content}
          onChange={handleContentChange}
          onSelectionChange={setSelectedWords}
          harperIssues={harperIssues}
          onApplyHarperSuggestion={handleApplyHarperSuggestion}
        />
      </main>

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onClearHistory={clearProfile}
          onClose={closeSettings}
        />
      )}

      {toast && <div className="toast" role="status" aria-live="polite">{toast}</div>}
    </div>
  );
}
