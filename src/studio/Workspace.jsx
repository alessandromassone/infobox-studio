import { useEffect, useId, useRef, useState } from 'react';
import ExportControls from './ExportControls.jsx';
import { IconEdit, IconEye, IconReset } from './Icons.jsx';
import LinkStyleBar from './LinkStyleBar.jsx';
import './studio.css';

const MIN_CARD_WIDTH = 260;
const MAX_CARD_WIDTH = 680;
const WIDTH_STORAGE_PREFIX = 'infobox-studio:card-width:';
const WIDE_PANE_STORAGE_KEY = 'infobox-studio:wide-preview';

function slugifyKey(value) {
  return String(value || 'default')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'default';
}

function clampWidth(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num)) return 360;
  return Math.min(MAX_CARD_WIDTH, Math.max(MIN_CARD_WIDTH, num));
}

function readStoredWidth(storageKey) {
  try {
    const raw = window.localStorage.getItem(`${WIDTH_STORAGE_PREFIX}${storageKey}`);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clampWidth(parsed) : null;
  } catch {
    return null;
  }
}

function writeStoredWidth(storageKey, value) {
  try {
    const fullKey = `${WIDTH_STORAGE_PREFIX}${storageKey}`;
    if (value == null) window.localStorage.removeItem(fullKey);
    else window.localStorage.setItem(fullKey, String(value));
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

function readStoredWidePane() {
  try {
    return window.localStorage.getItem(WIDE_PANE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function IconExpandPane({ expanded, size = 14 }) {
  return expanded ? (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M6.25 3.25v9.5M9.75 5.25 12.5 8l-2.75 2.75M12.5 8H8.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path
        d="M9.75 3.25v9.5M6.25 5.25 3.5 8l2.75 2.75M3.5 8h4.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Workspace({
  title,
  subtitle,
  storageKey: storageKeyProp,
  editor,
  preview,
  exportName,
  projectActions,
  isEmpty = false,
  emptyHint = 'Add a title, preset, or field on the left to see the live infobox here.',
  showCardSyntax = false,
}) {
  const exportRef = useRef(null);
  const editorBodyRef = useRef(null);
  const widthInputId = useId();
  const storageKey = slugifyKey(storageKeyProp || title);

  const [mobilePane, setMobilePane] = useState('editor');
  const [widthsByKey, setWidthsByKey] = useState(() => ({
    [storageKey]: readStoredWidth(storageKey),
  }));
  const [measuredWidth, setMeasuredWidth] = useState(360);
  const [widePreview, setWidePreview] = useState(readStoredWidePane);
  const [draftWidthInput, setDraftWidthInput] = useState(null);

  const customWidth = Object.hasOwn(widthsByKey, storageKey)
    ? widthsByKey[storageKey]
    : readStoredWidth(storageKey);

  useEffect(() => {
    const frame = exportRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return undefined;

    const measure = () => {
      const box = frame.firstElementChild;
      if (!box) return;
      const rectWidth = Math.round(box.getBoundingClientRect().width);
      if (rectWidth > 0) {
        setMeasuredWidth(clampWidth(rectWidth));
      }
    };

    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    if (frame.firstElementChild) observer.observe(frame.firstElementChild);
    const rafId = requestAnimationFrame(measure);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [storageKey, mobilePane, customWidth]);

  const setCustomWidth = (nextWidth) => {
    const normalized = nextWidth == null ? null : clampWidth(nextWidth);
    setDraftWidthInput(null);
    setWidthsByKey((prev) => ({ ...prev, [storageKey]: normalized }));
    writeStoredWidth(storageKey, normalized);
  };

  const toggleWidePreview = () => {
    setWidePreview((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(WIDE_PANE_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  const displayedWidth = customWidth ?? measuredWidth;
  const inputDisplayValue = draftWidthInput !== null ? draftWidthInput : String(displayedWidth);

  return (
    <div className="studio-workspace">
      <div className="studio-mobile-bar" role="tablist" aria-label="Workspace view">
        <button
          type="button"
          role="tab"
          id="studio-tab-editor"
          aria-selected={mobilePane === 'editor'}
          aria-controls="studio-panel-editor"
          className={`studio-mobile-tab${mobilePane === 'editor' ? ' is-active' : ''}`}
          onClick={() => setMobilePane('editor')}
        >
          <IconEdit size={15} />
          <span>Edit</span>
        </button>
        <button
          type="button"
          role="tab"
          id="studio-tab-preview"
          aria-selected={mobilePane === 'preview'}
          aria-controls="studio-panel-preview"
          className={`studio-mobile-tab${mobilePane === 'preview' ? ' is-active' : ''}`}
          onClick={() => setMobilePane('preview')}
        >
          <IconEye size={15} />
          <span>Preview</span>
        </button>
      </div>

      <div className={`studio-split${widePreview ? ' is-wide-preview' : ''}`}>
        <section
          id="studio-panel-editor"
          aria-labelledby="studio-workspace-title"
          className={`studio-editor${mobilePane !== 'editor' ? ' is-hidden-mobile' : ''}`}
        >
          <header className="studio-editor-head">
            <div className="studio-editor-head-row">
              <div className="studio-editor-head-copy">
                <h1 id="studio-workspace-title" className="studio-editor-title">
                  {title}
                </h1>
                {subtitle && <p className="studio-editor-subtitle">{subtitle}</p>}
              </div>
              {projectActions && (
                <div className="studio-project-actions">
                  {projectActions}
                </div>
              )}
            </div>
          </header>

          <LinkStyleBar editorContainerRef={editorBodyRef} showCardSyntax={showCardSyntax} />

          <div ref={editorBodyRef} className="studio-editor-body">{editor}</div>
        </section>

        <aside
          id="studio-panel-preview"
          aria-label="Live infobox preview"
          className={`studio-preview-pane${mobilePane !== 'preview' ? ' is-hidden-mobile' : ''}`}
        >
          <div className="studio-preview-toolbar">
            <div className="studio-preview-toolbar-top">
              <div className="studio-preview-heading-group">
                <h2 className="studio-preview-heading">Preview</h2>
                <button
                  type="button"
                  className={`studio-wide-toggle${widePreview ? ' is-active' : ''}`}
                  aria-pressed={widePreview}
                  title={widePreview ? 'Restore preview pane width' : 'Expand preview pane'}
                  onClick={toggleWidePreview}
                >
                  <IconExpandPane expanded={widePreview} size={14} />
                  <span>{widePreview ? 'Collapse' : 'Expand'}</span>
                </button>
              </div>
              <div className="studio-export-slot">
                <ExportControls targetRef={exportRef} name={exportName} />
              </div>
            </div>

            <div className="studio-width-control" role="group" aria-label="Preview card width">
              <label className="studio-width-label" htmlFor={widthInputId}>
                Card width
              </label>
              <input
                type="range"
                min={MIN_CARD_WIDTH}
                max={MAX_CARD_WIDTH}
                step={10}
                className="studio-width-range"
                aria-label="Adjust card width in pixels"
                value={displayedWidth}
                onChange={(e) => setCustomWidth(Number(e.target.value))}
              />
              <div className="studio-width-num-wrap">
                <input
                  id={widthInputId}
                  type="number"
                  min={MIN_CARD_WIDTH}
                  max={MAX_CARD_WIDTH}
                  step={10}
                  className="st-input st-input--compact studio-width-num"
                  value={inputDisplayValue}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setDraftWidthInput(raw);
                    const parsed = Number(raw);
                    if (Number.isFinite(parsed) && parsed >= MIN_CARD_WIDTH && parsed <= MAX_CARD_WIDTH) {
                      setWidthsByKey((prev) => ({ ...prev, [storageKey]: Math.round(parsed) }));
                      writeStoredWidth(storageKey, Math.round(parsed));
                    }
                  }}
                  onBlur={() => {
                    if (draftWidthInput === null) return;
                    const trimmed = draftWidthInput.trim();
                    if (!trimmed) {
                      setCustomWidth(null);
                      return;
                    }
                    setCustomWidth(Number(trimmed));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur();
                    }
                  }}
                />
                <span className="st-unit">px</span>
              </div>
              {customWidth !== null && (
                <button
                  type="button"
                  className="studio-width-reset"
                  title="Reset to default card width"
                  onClick={() => setCustomWidth(null)}
                >
                  <IconReset size={13} />
                  <span>Auto</span>
                </button>
              )}
            </div>
          </div>

          <div className="studio-stage">
            <div className={`studio-stage-canvas${isEmpty ? ' is-empty' : ''}`}>
              {isEmpty && (
                <div className="studio-preview-empty" aria-live="polite">
                  <p className="studio-preview-empty-title">Live preview</p>
                  <p className="studio-preview-empty-body">{emptyHint}</p>
                </div>
              )}
              <div
                ref={exportRef}
                className={`studio-export-frame${isEmpty ? ' is-empty-frame' : ''}`}
                data-card-width={customWidth !== null ? 'custom' : 'auto'}
                style={customWidth !== null ? { '--studio-card-width': `${customWidth}px` } : undefined}
              >
                {preview}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
