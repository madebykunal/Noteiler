function sanitizeFilename(name, extension) {
  const clean = (name || '').trim().replace(/[<>:"/\\|?*]/g, '') || 'Untitled';
  return `${clean}.${extension}`;
}

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 100);
  return filename;
}

export function exportAsMarkdown(content, title) {
  return download(new Blob([content], { type: 'text/markdown;charset=utf-8' }), sanitizeFilename(title, 'md'));
}

export function exportAsPlainText(content, title) {
  return download(new Blob([content], { type: 'text/plain;charset=utf-8' }), sanitizeFilename(title, 'txt'));
}

// --- Minimal PDF writer (Helvetica, WinAnsi) — no dependencies ---

const WIN_ANSI = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87,
  'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e, '‘': 0x91,
  '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98,
  '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f
};

function toWinAnsi(str) {
  let out = '';
  for (const ch of str) {
    const code = ch.codePointAt(0);
    if (ch === '\t') out += '    ';
    else if (WIN_ANSI[ch]) out += String.fromCharCode(WIN_ANSI[ch]);
    else if ((code >= 0x20 && code < 0x7f) || (code >= 0xa0 && code <= 0xff)) out += ch;
    else out += '?';
  }
  return out;
}

function pdfString(str) {
  return '(' + str.replace(/[\\()]/g, '\\$&') + ')';
}

function wrapLine(line, maxWidth, measure) {
  if (!line) return [''];
  const words = line.split(/(\s+)/);
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current + word;
    if (measure(candidate) <= maxWidth || !current.trim()) {
      current = candidate;
      // Hard-break single words wider than the line.
      while (measure(current) > maxWidth && current.length > 1) {
        let cut = current.length - 1;
        while (cut > 1 && measure(current.slice(0, cut)) > maxWidth) cut--;
        lines.push(current.slice(0, cut));
        current = current.slice(cut);
      }
    } else {
      lines.push(current.trimEnd());
      current = word.trimStart();
    }
  }
  lines.push(current.trimEnd());
  return lines;
}

export function exportAsPDF(content, title) {
  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 64;
  const SIZE = 11;
  const LEADING = 17;
  const TITLE_SIZE = 18;

  const ctx = document.createElement('canvas').getContext('2d');
  const measureAt = (size) => (text) => {
    ctx.font = `${size}px Helvetica, Arial, sans-serif`;
    return ctx.measureText(text).width;
  };
  const maxWidth = PAGE_W - MARGIN * 2;

  const items = [];
  const heading = (title || '').trim();
  if (heading) {
    for (const l of wrapLine(toWinAnsi(heading), maxWidth, measureAt(TITLE_SIZE))) {
      items.push({ text: l, size: TITLE_SIZE, lead: 24, bold: true });
    }
    items.push({ text: '', size: SIZE, lead: 10 });
  }
  for (const raw of (content || '').split(/\r?\n/)) {
    for (const l of wrapLine(toWinAnsi(raw), maxWidth, measureAt(SIZE))) {
      items.push({ text: l, size: SIZE, lead: LEADING });
    }
  }

  const pages = [[]];
  let y = PAGE_H - MARGIN;
  for (const item of items) {
    if (y - item.lead < MARGIN && pages[pages.length - 1].length) {
      pages.push([]);
      y = PAGE_H - MARGIN;
    }
    y -= item.lead;
    if (item.text) {
      pages[pages.length - 1].push(
        `BT /${item.bold ? 'F2' : 'F1'} ${item.size} Tf ${MARGIN} ${y.toFixed(2)} Td ${pdfString(item.text)} Tj ET`
      );
    }
  }

  // Objects: 1 catalog, 2 pages, 3 regular font, 4 bold font, then page/content pairs.
  const objects = [];
  const pageIds = pages.map((_, i) => 5 + i * 2);
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`;
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  pages.forEach((ops, i) => {
    const pageId = pageIds[i];
    const stream = '0.12 0.16 0.22 rg\n' + ops.join('\n');
    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId + 1} 0 R >>`;
    objects[pageId + 1] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [];
  for (let id = 1; id < objects.length; id++) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id++) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;

  // Every char is a single byte (<= 0xFF) after WinAnsi encoding.
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i);
  return download(new Blob([bytes], { type: 'application/pdf' }), sanitizeFilename(title, 'pdf'));
}
