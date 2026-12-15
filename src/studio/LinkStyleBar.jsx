import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  applySimulatedLink,
  insertSimulatedLinkAtCaret,
  isLinkFormattableField,
  isRangeWrappedAsLink,
  setNativeFieldValue,
} from './linkFormatHelper.js';

function IconLink({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M6.75 9.25 9.25 6.75M5.75 11.75l-1.5 1.5a2.12 2.12 0 1 1-3-3l1.5-1.5m7.5-4.5 1.5-1.5a2.12 2.12 0 0 1 3 3l-1.5 1.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconInfo({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.4" />
      <path d="M8 7.25v3.5M8 5.25h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function truncatePreview(text, max = 26) {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1)}…`;
}

export default function LinkStyleBar({ editorContainerRef, showCardSyntax = false }) {
  const lastFieldRef = useRef(null);
  const lastRangeRef = useRef({ start: 0, end: 0 });
  const fallbackInputRef = useRef(null);

  const [selectionInfo, setSelectionInfo] = useState({
    hasField: false,
    hasSelection: false,
    selectedText: '',
    isWrapped: false,
  });
  const [fallbackOpen, setFallbackOpen] = useState(false);
  const [fallbackText, setFallbackText] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const fallbackId = useId();
  const helpId = useId();

  const syncFromField = useCallback((el) => {
    if (!el || !el.isConnected || !isLinkFormattableField(el)) return;
    lastFieldRef.current = el;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    lastRangeRef.current = { start, end };

    const raw = el.value.slice(start, end);
    const trimmed = raw.trim();
    setSelectionInfo({
      hasField: true,
      hasSelection: trimmed.length > 0,
      selectedText: trimmed,
      isWrapped: Boolean(isRangeWrappedAsLink(el.value, start, end)),
    });
  }, []);

  useEffect(() => {
    const container = editorContainerRef?.current;
    if (!container) return undefined;

    const handleEvent = (event) => {
      const target = event.target;
      if (target instanceof HTMLElement && isLinkFormattableField(target)) {
        syncFromField(target);
      }
    };

    const handleSelectionChange = () => {
      const active = document.activeElement;
      if (active instanceof HTMLElement && container.contains(active) && isLinkFormattableField(active)) {
        syncFromField(active);
      }
    };

    container.addEventListener('focusin', handleEvent);
    container.addEventListener('select', handleEvent, true);
    container.addEventListener('keyup', handleEvent, true);
    container.addEventListener('mouseup', handleEvent, true);
    container.addEventListener('input', handleEvent, true);
    document.addEventListener('selectionchange', handleSelectionChange);

    return () => {
      container.removeEventListener('focusin', handleEvent);
      container.removeEventListener('select', handleEvent, true);
      container.removeEventListener('keyup', handleEvent, true);
      container.removeEventListener('mouseup', handleEvent, true);
      container.removeEventListener('input', handleEvent, true);
      document.removeEventListener('selectionchange', handleSelectionChange);
    };
  }, [editorContainerRef, syncFromField]);

  const getUsableField = () => {
    const container = editorContainerRef?.current;
    const active = document.activeElement;
    if (active instanceof HTMLElement && container?.contains(active) && isLinkFormattableField(active)) {
      return active;
    }
    const last = lastFieldRef.current;
    if (last && last.isConnected && container?.contains(last) && isLinkFormattableField(last)) {
      return last;
    }
    return null;
  };

  const handleLinkButtonClick = () => {
    const field = getUsableField();
    if (field) {
      const start = field.selectionStart ?? lastRangeRef.current.start ?? 0;
      const end = field.selectionEnd ?? lastRangeRef.current.end ?? start;
      const result = applySimulatedLink(field.value, start, end);
      if (result) {
        setNativeFieldValue(field, result.nextValue);
        field.focus();
        field.setSelectionRange(result.nextStart, result.nextEnd);
        lastRangeRef.current = { start: result.nextStart, end: result.nextEnd };
        setFallbackOpen(false);
        setStatusMessage(
          result.action === 'applied'
            ? `Link style applied to "${truncatePreview(result.targetText, 32)}".`
            : `Link style removed from "${truncatePreview(result.targetText, 32)}".`
        );
        syncFromField(field);
        return;
      }
    }

    // No text selected: open accessible fallback panel with guidance and input
    setFallbackOpen((open) => {
      const next = !open;
      if (next) {
        requestAnimationFrame(() => fallbackInputRef.current?.focus());
      }
      return next;
    });
  };

  const handleFallbackInsert = async (event) => {
    event.preventDefault();
    const clean = fallbackText.trim();
    if (!clean) {
      setStatusMessage('Enter at least one word to style as a link.');
      fallbackInputRef.current?.focus();
      return;
    }

    const field = getUsableField();
    if (field) {
      const start = field.selectionStart ?? lastRangeRef.current.start ?? field.value.length;
      const end = field.selectionEnd ?? lastRangeRef.current.end ?? start;
      const inserted = insertSimulatedLinkAtCaret(field.value, start, end, clean);
      if (inserted) {
        setNativeFieldValue(field, inserted.nextValue);
        field.focus();
        field.setSelectionRange(inserted.nextStart, inserted.nextEnd);
        lastRangeRef.current = { start: inserted.nextStart, end: inserted.nextEnd };
        setFallbackText('');
        setFallbackOpen(false);
        setStatusMessage(`Inserted styled link "${truncatePreview(inserted.targetText, 32)}".`);
        syncFromField(field);
        return;
      }
    }

    // Fallback when no text field has been focused yet: copy formatted token
    const token = clean.startsWith('[[') && clean.endsWith(']]') ? clean : `[[${clean}]]`;
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(token);
        copied = true;
      }
    } catch {
      copied = false;
    }
    setStatusMessage(
      copied
        ? `Copied ${token}: paste it into any text field.`
        : `Type or paste ${token} into the desired field.`
    );
  };

  const canApplyDirectly = selectionInfo.hasField && selectionInfo.hasSelection;

  return (
    <div className="studio-format-bar" role="region" aria-label="Simulated link formatting">
      <div className="studio-format-bar-row">
        <button
          type="button"
          className={`studio-link-btn${canApplyDirectly ? ' is-ready' : ''}${selectionInfo.isWrapped ? ' is-active' : ''}`}
          aria-pressed={canApplyDirectly ? selectionInfo.isWrapped : undefined}
          aria-expanded={!canApplyDirectly ? fallbackOpen : undefined}
          aria-controls={!canApplyDirectly ? fallbackId : undefined}
          onMouseDown={(e) => {
            // Keep selection active in the current input/textarea when clicking with mouse
            e.preventDefault();
          }}
          onClick={handleLinkButtonClick}
        >
          <IconLink size={14} />
          <span>{selectionInfo.isWrapped && canApplyDirectly ? 'Remove link' : 'Link style'}</span>
        </button>

        <span className="studio-format-hint">
          {canApplyDirectly ? (
            <>
              Selection: <strong className="studio-format-selection">&ldquo;{truncatePreview(selectionInfo.selectedText)}&rdquo;</strong>
            </>
          ) : (
            <>
              Select text in any field or type <code>[[text]]</code>
            </>
          )}
        </span>

        <button
          type="button"
          className={`studio-format-help-btn${helpOpen ? ' is-active' : ''}`}
          aria-expanded={helpOpen}
          aria-controls={helpId}
          onClick={() => setHelpOpen((open) => !open)}
        >
          <IconInfo size={14} />
          <span>Syntax</span>
        </button>
      </div>

      {fallbackOpen && (
        <form id={fallbackId} className="studio-link-fallback" onSubmit={handleFallbackInsert}>
          <p className="studio-link-fallback-note">
            No text selected. Highlight text in a field and click <strong>Link style</strong>, or enter words below to style in blue:
          </p>
          <div className="studio-link-fallback-controls">
            <label className="studio-sr-only" htmlFor={`${fallbackId}-input`}>
              Words to format as a styled link
            </label>
            <input
              ref={fallbackInputRef}
              id={`${fallbackId}-input`}
              type="text"
              data-link-tool-ignore="true"
              className="st-input st-input--compact"
              value={fallbackText}
              placeholder="e.g. Kingdom of Sweden"
              onChange={(e) => setFallbackText(e.target.value)}
            />
            <button type="submit" className="st-btn st-btn--primary st-btn--compact">
              {selectionInfo.hasField ? 'Insert' : 'Copy [[text]]'}
            </button>
            <button
              type="button"
              className="st-btn st-btn--ghost st-btn--compact"
              onClick={() => setFallbackOpen(false)}
            >
              Close
            </button>
          </div>
        </form>
      )}

      {helpOpen && (
        <div id={helpId} className="studio-format-help">
          <p>
            <code>[[text]]</code> or <code>*text*</code> apply blue link styling (preserved in preview and PDF).{' '}
            <code>{"'''bold'''"}</code>, <code>{"''italic''"}</code>, and <code>{'^{superscript}'}</code> format text.
            {showCardSyntax && (
              <>
                {' '}Use <code>{'{{increase}}'}</code>, <code>{'{{decrease}}'}</code>,{' '}
                <code>{'{{color | #244c85 | text}}'}</code>, and <code>--</code> for arrows, colour, and en-dashes.
              </>
            )}{' '}
            Clickable hyperlinks use the Link field or <code>{'<a href="https://...">text</a>'}</code>.
          </p>
        </div>
      )}

      {statusMessage && (
        <p className="studio-format-status" role="status" aria-live="polite">
          {statusMessage}
        </p>
      )}
    </div>
  );
}
