import React, { memo } from 'react';
import DownloadMenu from './DownloadMenu';

function Header({ words = 0, selectedWords = 0, onExport }) {
  return (
    <header className="app-header">
      <span className="word-count">
        {selectedWords > 0 && <span className="word-count-selected">{selectedWords} of </span>}
        {words} {words === 1 ? 'word' : 'words'}
      </span>
      <DownloadMenu onExport={onExport} />
    </header>
  );
}

export default memo(Header);
