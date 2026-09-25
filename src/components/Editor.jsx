import React, { useRef, useEffect, useState, useCallback } from 'react';
import { countWords } from '../utils/stats';

function getIndexedTextNodes(root) {
  if (!root) return [];
  const entries = [];
  let currentPos = 0;

  function walk(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const len = node.nodeValue.length;
      entries.push({
        node,
        isText: true,
        start: currentPos,
        end: currentPos + len,
        length: len
      });
      currentPos += len;
    } else if (node.nodeName === 'BR') {
      entries.push({
        node,
        isText: false,
        start: currentPos,
        end: currentPos + 1,
        length: 1
      });
      currentPos += 1;
    } else {
      const children = node.childNodes;
      for (let i = 0; i < children.length; i++) {
        walk(children[i]);
      }
    }
  }

  walk(root);
  return entries;
}

function setRangeFromIndexedNodes(range, entries, start, end) {
  let startSet = false;
  let endSet = false;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];

    if (!startSet && entry.end >= start) {
      if (entry.isText) {
        range.setStart(entry.node, Math.max(0, start - entry.start));
      } else {
        range.setStartBefore(entry.node);
      }
      startSet = true;
    }

    if (startSet && entry.end >= end) {
      if (entry.isText) {
        range.setEnd(entry.node, Math.min(entry.length, end - entry.start));
      } else {
        range.setEndBefore(entry.node);
      }
      endSet = true;
      break;
    }
  }

  return startSet && endSet;
}

function getRangeForOffsets(root, start, end) {
  try {
    const entries = getIndexedTextNodes(root);
    const range = document.createRange();
    if (setRangeFromIndexedNodes(range, entries, start, end)) {
      return range;
    }
  } catch {}
  return null;
}

function areMarkersEqual(prev, next) {
  if (prev === next) return true;
  if (!prev || !next) return false;
  if (prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i++) {
    const a = prev[i];
    const b = next[i];
    if (
      a.id !== b.id ||
      Math.abs(a.x - b.x) > 0.5 ||
      Math.abs(a.y - b.y) > 0.5 ||
      Math.abs(a.width - b.width) > 0.5 ||
      Math.abs(a.height - b.height) > 0.5 ||
      a.issue !== b.issue
    ) {
      return false;
    }
  }
  return true;
}

function getCharOffsetFromPoint(editorEl, x, y) {
  let node = null;
  let offset = 0;

  if (document.caretRangeFromPoint) {
    const range = document.caretRangeFromPoint(x, y);
    if (range) {
      node = range.startContainer;
      offset = range.startOffset;
    }
  } else if (document.caretPositionFromPoint) {
    const pos = document.caretPositionFromPoint(x, y);
    if (pos) {
      node = pos.offsetNode;
      offset = pos.offset;
    }
  }

  if (!node || !editorEl.contains(node)) return -1;

  let currentOffset = 0;
  let found = false;

  function walk(n) {
    if (found) return true;
    if (n === node) {
      currentOffset += offset;
      found = true;
      return true;
    }
    if (n.nodeType === Node.TEXT_NODE) {
      currentOffset += n.nodeValue.length;
    } else if (n.nodeName === 'BR') {
      currentOffset += 1;
    } else {
      for (let i = 0; i < n.childNodes.length; i++) {
        if (walk(n.childNodes[i])) return true;
      }
    }
    return false;
  }

  walk(editorEl);
  return found ? currentOffset : -1;
}

export default function Editor({
  docId,
  title = '',
  onTitleChange,
  content,
  onChange,
  onSelectionChange,
  harperIssues = [],
  onApplyHarperSuggestion,
  isSidebarOpen = false
}) {
  const editorRef = useRef(null);
  const containerRef = useRef(null);
  const measureSpanRef = useRef(null);

  const [caretPos, setCaretPos] = useState({ x: 0, y: 0, height: 32 });
  const [isVisible, setIsVisible] = useState(false);
  const [isIdle, setIsIdle] = useState(false);
  const [transitionDuration, setTransitionDuration] = useState(100);

  const [markers, setMarkers] = useState([]);
  const [hoveredData, setHoveredData] = useState(null);

  const prevPosRef = useRef(null);
  const idleTimerRef = useRef(null);
  const rafRef = useRef(null);
  const currentDocIdRef = useRef(docId);
  const hoverTimeoutRef = useRef(null);
  const isOverTooltipRef = useRef(false);

  const layoutRefreshTimerRef = useRef(null);
  const contentSyncTimerRef = useRef(null);
  const hoverRafRef = useRef(null);
  const lastMousePosRef = useRef({ x: 0, y: 0 });

  const isResizingRef = useRef(false);
  const resizeEndTimerRef = useRef(null);
  const layoutDirtyRef = useRef(false);

  const resetIdle = useCallback(() => {
    setIsIdle(false);
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = setTimeout(() => {
      setIsIdle(true);
    }, 500);
  }, []);

  const updateCaretPosition = useCallback((motionHint = 'type') => {
    if (isResizingRef.current) {
      layoutDirtyRef.current = true;
      return;
    }

    if (!editorRef.current || !containerRef.current) return;

    if (document.activeElement !== editorRef.current) {
      setIsVisible(false);
      return;
    }

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) {
      setIsVisible(false);
      return;
    }

    const range = sel.getRangeAt(0);

    if (!editorRef.current.contains(range.startContainer)) {
      setIsVisible(false);
      return;
    }

    if (!range.collapsed) {
      setIsVisible(false);
      if (onSelectionChange) {
        onSelectionChange(countWords(sel.toString()));
      }
      return;
    }

    if (onSelectionChange) {
      onSelectionChange(0);
    }

    const containerRect = containerRef.current.getBoundingClientRect();
    let rect = range.getBoundingClientRect();

    if (!rect || (rect.width === 0 && rect.height === 0) || (rect.top === 0 && rect.bottom === 0)) {
      if (!measureSpanRef.current) {
        const span = document.createElement('span');
        span.textContent = '\u200b';
        span.style.display = 'inline';
        span.style.padding = '0';
        span.style.margin = '0';
        span.style.border = 'none';
        measureSpanRef.current = span;
      }

      const span = measureSpanRef.current;
      const startContainer = range.startContainer;
      const startOffset = range.startOffset;

      try {
        const cloneRange = range.cloneRange();
        cloneRange.insertNode(span);
        rect = span.getBoundingClientRect();

        if (span.parentNode) {
          span.parentNode.removeChild(span);
        }

        const restoredRange = document.createRange();
        const maxOffset = startContainer.nodeType === Node.TEXT_NODE 
          ? startContainer.length 
          : startContainer.childNodes.length;
        restoredRange.setStart(startContainer, Math.min(startOffset, maxOffset));
        restoredRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(restoredRange);
      } catch {}
    }

    const computed = window.getComputedStyle(editorRef.current);
    const fontSize = parseFloat(computed.fontSize) || 18.5;

    let x = 0;
    let y = 0;
    let height = fontSize * 1.35;

    if (rect && (rect.top !== 0 || rect.bottom !== 0)) {
      x = rect.left - containerRect.left;
      y = rect.top - containerRect.top;
      height = rect.height > 0 ? rect.height : fontSize * 1.35;
    } else {
      const paddingTop = parseFloat(computed.paddingTop) || 0;
      const paddingLeft = parseFloat(computed.paddingLeft) || 0;
      x = paddingLeft;
      y = paddingTop;
    }

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prevPos = prevPosRef.current;

    if (prefersReduced || !prevPos) {
      setTransitionDuration(0);
    } else {
      const dx = Math.abs(x - prevPos.x);
      const dy = Math.abs(y - prevPos.y);
      const isBigJump = motionHint === 'big' || dy > 6 || dx > 40;
      setTransitionDuration(isBigJump ? 200 : 100);
    }

    prevPosRef.current = { x, y };

    setCaretPos((prev) => {
      if (
        prev &&
        Math.abs(prev.x - x) < 0.25 &&
        Math.abs(prev.y - y) < 0.25 &&
        Math.abs(prev.height - height) < 0.25
      ) {
        return prev;
      }
      return { x, y, height };
    });
    setIsVisible((prev) => (prev ? prev : true));
  }, [onSelectionChange]);

  const updateCaretRef = useRef(updateCaretPosition);
  useEffect(() => {
    updateCaretRef.current = updateCaretPosition;
  });

  const triggerCaretUpdate = useCallback((motionHint = 'type') => {
    resetIdle();
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
    }
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      updateCaretRef.current(motionHint);
    });
  }, [resetIdle]);

  const computeMarkers = useCallback(() => {
    if (isResizingRef.current) {
      layoutDirtyRef.current = true;
      return;
    }

    if (!editorRef.current || !containerRef.current || !harperIssues || harperIssues.length === 0) {
      setMarkers((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const containerRect = containerRef.current.getBoundingClientRect();
    const entries = getIndexedTextNodes(editorRef.current);
    if (entries.length === 0) {
      setMarkers((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const range = document.createRange();
    const list = [];

    for (const issue of harperIssues) {
      try {
        if (!setRangeFromIndexedNodes(range, entries, issue.start, issue.end)) {
          continue;
        }

        const rects = range.getClientRects();
        for (let i = 0; i < rects.length; i++) {
          const r = rects[i];
          if (r.width === 0 || r.height === 0) continue;
          list.push({
            id: `${issue.id}-${i}`,
            issue,
            x: r.left - containerRect.left,
            y: r.top - containerRect.top,
            width: r.width,
            height: r.height
          });
        }
      } catch {}
    }

    setMarkers((prev) => (areMarkersEqual(prev, list) ? prev : list));
  }, [harperIssues]);

  useEffect(() => {
    computeMarkers();
  }, [computeMarkers]);

  const computeMarkersRef = useRef(computeMarkers);
  useEffect(() => {
    computeMarkersRef.current = computeMarkers;
  });

  const triggerCaretRef = useRef(triggerCaretUpdate);
  useEffect(() => {
    triggerCaretRef.current = triggerCaretUpdate;
  });

  const scheduleLayoutRefresh = useCallback(() => {
    if (layoutRefreshTimerRef.current) {
      clearTimeout(layoutRefreshTimerRef.current);
    }
    layoutRefreshTimerRef.current = setTimeout(() => {
      layoutRefreshTimerRef.current = null;
      requestAnimationFrame(() => {
        computeMarkersRef.current();
        triggerCaretRef.current('big');
      });
    }, 120);
  }, []);

  const flushContentSync = useCallback(() => {
    if (contentSyncTimerRef.current) {
      clearTimeout(contentSyncTimerRef.current);
      contentSyncTimerRef.current = null;
      if (editorRef.current && onChange) {
        onChange(editorRef.current.innerText);
      }
    }
  }, [onChange]);

  const scheduleContentSync = useCallback(() => {
    if (contentSyncTimerRef.current) {
      clearTimeout(contentSyncTimerRef.current);
    }
    contentSyncTimerRef.current = setTimeout(() => {
      contentSyncTimerRef.current = null;
      if (editorRef.current && onChange) {
        onChange(editorRef.current.innerText);
      }
    }, 75);
  }, [onChange]);

  const lastContainerWidthRef = useRef(0);

  useEffect(() => {
    if (!containerRef.current) return;

    lastContainerWidthRef.current = Math.round(containerRef.current.getBoundingClientRect().width);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const newWidth = Math.round(entry.contentRect.width);
        // Only trigger layout refresh if container width actually changed by >= 1px.
        // Height changes (from window resize or min-height) never reflow text.
        if (Math.abs(newWidth - lastContainerWidthRef.current) >= 1) {
          lastContainerWidthRef.current = newWidth;
          if (isResizingRef.current) {
            layoutDirtyRef.current = true;
            return;
          }
          scheduleLayoutRefresh();
        }
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [scheduleLayoutRefresh]);

  useEffect(() => {
    scheduleLayoutRefresh();
    const timer = setTimeout(() => {
      computeMarkersRef.current();
      triggerCaretRef.current('big');
    }, 240);
    return () => clearTimeout(timer);
  }, [isSidebarOpen, scheduleLayoutRefresh]);

  useEffect(() => {
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (hoverRafRef.current) {
        cancelAnimationFrame(hoverRafRef.current);
        hoverRafRef.current = null;
      }
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
        hoverTimeoutRef.current = null;
      }
      if (layoutRefreshTimerRef.current) {
        clearTimeout(layoutRefreshTimerRef.current);
        layoutRefreshTimerRef.current = null;
      }
      if (contentSyncTimerRef.current) {
        clearTimeout(contentSyncTimerRef.current);
        contentSyncTimerRef.current = null;
      }
      if (resizeEndTimerRef.current) {
        clearTimeout(resizeEndTimerRef.current);
        resizeEndTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const handleFlush = () => {
      flushContentSync();
    };
    window.addEventListener('beforeunload', handleFlush);
    window.addEventListener('pagehide', handleFlush);
    document.addEventListener('visibilitychange', handleFlush);
    return () => {
      window.removeEventListener('beforeunload', handleFlush);
      window.removeEventListener('pagehide', handleFlush);
      document.removeEventListener('visibilitychange', handleFlush);
    };
  }, [flushContentSync]);

  useEffect(() => {
    if (editorRef.current) {
      if (currentDocIdRef.current !== docId) {
        flushContentSync();
        currentDocIdRef.current = docId;
        editorRef.current.innerText = content || '';
        setIsVisible(false);
        setHoveredData(null);
      } else if (document.activeElement !== editorRef.current && editorRef.current.innerText !== content) {
        editorRef.current.innerText = content || '';
        triggerCaretRef.current('big');
      }
    }
  }, [docId, content, flushContentSync]);

  useEffect(() => {
    const handleSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !editorRef.current) return;
      if (editorRef.current.contains(sel.anchorNode)) {
        triggerCaretRef.current('type');
      }
    };

    document.addEventListener('selectionchange', handleSelectionChange);
    return () => {
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, []);

  useEffect(() => {
    const scrollContainer = containerRef.current?.closest('.editor-pane') || window;
    const handleScroll = () => {
      // Dismiss hover popover when scrolling.
      // Custom caret is an absolute child of editor-container and already scrolls natively on the compositor.
      setHoveredData((prev) => (prev ? null : null));
    };
    const handleResize = () => {
      // Dismiss hover popover during window resize.
      setHoveredData((prev) => (prev ? null : null));

      // Mark active resize state so expensive geometry calculations are suppressed
      isResizingRef.current = true;
      layoutDirtyRef.current = true;

      if (resizeEndTimerRef.current) {
        clearTimeout(resizeEndTimerRef.current);
      }

      // Settling delay: when resize activity ceases, execute one final geometry refresh
      resizeEndTimerRef.current = setTimeout(() => {
        resizeEndTimerRef.current = null;
        isResizingRef.current = false;

        if (layoutDirtyRef.current) {
          layoutDirtyRef.current = false;
          requestAnimationFrame(() => {
            computeMarkersRef.current();
            if (editorRef.current && document.activeElement === editorRef.current) {
              triggerCaretRef.current('big');
            }
          });
        }
      }, 100);
    };

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      scrollContainer.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const processHoverHitTest = useCallback((mouseX, mouseY) => {
    if (isResizingRef.current) {
      if (hoveredData && !isOverTooltipRef.current) {
        setHoveredData(null);
      }
      return;
    }

    if (!harperIssues || harperIssues.length === 0 || !editorRef.current || !containerRef.current) {
      if (hoveredData && !isOverTooltipRef.current) {
        setHoveredData(null);
      }
      return;
    }

    const containerRect = containerRef.current.getBoundingClientRect();
    const containerX = mouseX - containerRect.left;
    const containerY = mouseY - containerRect.top;

    let targetIssue = null;
    let targetRange = null;

    const charIndex = getCharOffsetFromPoint(editorRef.current, mouseX, mouseY);
    if (charIndex >= 0) {
      targetIssue = harperIssues.find((issue) => charIndex >= issue.start && charIndex <= issue.end);
      if (targetIssue) {
        targetRange = getRangeForOffsets(editorRef.current, targetIssue.start, targetIssue.end);
      }
    }

    if (!targetIssue && markers.length > 0) {
      const hit = markers.find(
        (m) =>
          containerX >= m.x - 4 &&
          containerX <= m.x + m.width + 4 &&
          containerY >= m.y - 4 &&
          containerY <= m.y + m.height + 6
      );
      if (hit) {
        targetIssue = hit.issue;
        targetRange = getRangeForOffsets(editorRef.current, hit.issue.start, hit.issue.end);
      }
    }

    if (targetIssue && targetRange) {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
        hoverTimeoutRef.current = null;
      }

      const rect = targetRange.getBoundingClientRect();

      setHoveredData({
        issue: targetIssue,
        x: Math.max(10, rect.left - containerRect.left),
        y: rect.bottom - containerRect.top + 3,
        width: rect.width
      });
    } else if (!isOverTooltipRef.current) {
      if (!hoverTimeoutRef.current) {
        hoverTimeoutRef.current = setTimeout(() => {
          if (!isOverTooltipRef.current) {
            setHoveredData(null);
          }
          hoverTimeoutRef.current = null;
        }, 180);
      }
    }
  }, [harperIssues, hoveredData, markers]);

  const handleMouseMove = (e) => {
    if (!harperIssues || harperIssues.length === 0) {
      if (hoveredData && !isOverTooltipRef.current) {
        setHoveredData(null);
      }
      return;
    }
    lastMousePosRef.current = { x: e.clientX, y: e.clientY };
    if (!hoverRafRef.current) {
      hoverRafRef.current = requestAnimationFrame(() => {
        hoverRafRef.current = null;
        processHoverHitTest(lastMousePosRef.current.x, lastMousePosRef.current.y);
      });
    }
  };

  const handleMouseLeave = () => {
    if (!isOverTooltipRef.current) {
      hoverTimeoutRef.current = setTimeout(() => {
        if (!isOverTooltipRef.current) {
          setHoveredData(null);
        }
      }, 180);
    }
  };

  const handleKeyDown = (e) => {
    resetIdle();
    setHoveredData(null);

    if (e.key === 'Tab') {
      e.preventDefault();
      document.execCommand('insertText', false, '  ');
      scheduleContentSync();
      triggerCaretUpdate('type');
      return;
    }

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'PageUp' || e.key === 'PageDown' || e.key === 'Home' || e.key === 'End' || e.key === 'Enter') {
      triggerCaretUpdate('big');
    } else {
      triggerCaretUpdate('type');
    }
  };

  const handleInput = () => {
    setHoveredData(null);
    scheduleContentSync();
    triggerCaretUpdate('type');
  };

  const handlePaste = (e) => {
    setHoveredData(null);
    e.preventDefault();
    const text = e.clipboardData.getData('text/plain');
    document.execCommand('insertText', false, text);
    flushContentSync();
    if (onChange && editorRef.current) {
      onChange(editorRef.current.innerText);
    }
    triggerCaretUpdate('big');
  };

  const handleFocus = () => {
    resetIdle();
    triggerCaretUpdate('big');
  };

  const handleBlur = () => {
    flushContentSync();
    setIsVisible(false);
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const handleContainerClick = (e) => {
    if (e.target === containerRef.current && editorRef.current) {
      editorRef.current.focus();
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editorRef.current);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
      triggerCaretUpdate('big');
    }
  };

  return (
    <div
      className="editor-container"
      ref={containerRef}
      onClick={handleContainerClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <input
        type="text"
        className="document-title-input"
        value={title || ''}
        onChange={(e) => onTitleChange && onTitleChange(e.target.value)}
        onFocus={() => {
          setIsVisible(false);
          setHoveredData(null);
        }}
        placeholder="Untitled"
        aria-label="Document Title"
        spellCheck="false"
      />

      <div className="harper-markers-layer" aria-hidden="true">
        {markers.map((marker) => (
          <span
            key={marker.id}
            className={`harper-underline-wavy kind-${marker.issue.kind.toLowerCase()}`}
            style={{
              left: `${marker.x}px`,
              top: `${marker.y}px`,
              width: `${marker.width}px`,
              height: `${marker.height}px`
            }}
          />
        ))}
      </div>

      {hoveredData && (
        <div
          className="harper-word-tooltip"
          style={{
            left: `${hoveredData.x}px`,
            top: `${hoveredData.y}px`
          }}
          onMouseEnter={() => {
            isOverTooltipRef.current = true;
            if (hoverTimeoutRef.current) {
              clearTimeout(hoverTimeoutRef.current);
              hoverTimeoutRef.current = null;
            }
          }}
          onMouseLeave={() => {
            isOverTooltipRef.current = false;
            setHoveredData(null);
          }}
        >
          <div className="harper-tooltip-header">
            <span className="harper-tooltip-word">"{hoveredData.issue.problemText}"</span>
            <span className="harper-tooltip-kind">{hoveredData.issue.kind}</span>
          </div>

          {hoveredData.issue.suggestions && hoveredData.issue.suggestions.length > 0 ? (
            <div className="harper-tooltip-suggestions">
              {hoveredData.issue.suggestions.slice(0, 3).map((suggestion, idx) => (
                <button
                  key={idx}
                  type="button"
                  className="harper-tooltip-chip"
                  onClick={(e) => {
                    e.stopPropagation();
                    flushContentSync();
                    if (onApplyHarperSuggestion) {
                      onApplyHarperSuggestion(hoveredData.issue, suggestion);
                    }
                    setHoveredData(null);
                    isOverTooltipRef.current = false;
                  }}
                >
                  {suggestion === '' ? '(remove)' : suggestion}
                </button>
              ))}
            </div>
          ) : (
            <span className="harper-tooltip-message">{hoveredData.issue.message}</span>
          )}
        </div>
      )}

      <div 
        className={`custom-caret ${isIdle ? 'caret-idle' : ''} ${!isVisible ? 'caret-hidden' : ''}`}
        style={{
          height: `${caretPos.height}px`,
          transform: `translate3d(${caretPos.x}px, ${caretPos.y}px, 0)`,
          transition: transitionDuration > 0 
            ? `transform ${transitionDuration}ms ease-out, height 100ms ease-out` 
            : 'none'
        }}
        aria-hidden="true"
      />

      <div
        ref={editorRef}
        id="noteiler-editor-textarea"
        className="writing-textarea"
        contentEditable="plaintext-only"
        suppressContentEditableWarning={true}
        data-placeholder="Start typing..."
        spellCheck="false"
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onKeyUp={() => triggerCaretUpdate('type')}
        onMouseDown={resetIdle}
        onMouseUp={() => triggerCaretUpdate('big')}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onPaste={handlePaste}
      />
    </div>
  );
}
