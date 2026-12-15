import { useId, useMemo, useRef, useState } from 'react';
import {
  hasVisibleEntry,
  isUniformFlagsEnabled,
  resolveBattleHeadings,
  supportSections,
} from '../infoboxes/battle/battleModel.js';
import {
  IconArrowDown,
  IconArrowUp,
  IconClose,
  IconFlag,
  IconMapPin,
  IconPlus,
  IconReset,
  IconTrash,
  IconUpload,
} from './Icons.jsx';

const HEADING_LABELS = {
  date: 'Date',
  place: 'Location',
  result: 'Result',
  territorial: 'Territorial changes',
  belligerents: 'Belligerents',
  combatSupport: 'Combat support',
  nonCombatSupport: 'Non-combat support',
  commanders: 'Commanders and leaders',
  units: 'Units involved',
  strength: 'Strength',
  losses: 'Casualties and losses',
  civilian: 'Civilian casualties',
};

const HEADING_ORDER = [
  'date',
  'place',
  'result',
  'territorial',
  'belligerents',
  'combatSupport',
  'nonCombatSupport',
  'commanders',
  'units',
  'strength',
  'losses',
  'civilian',
];

const INDENT_OPTIONS = [
  { value: 0, label: 'Normal' },
  { value: 1, label: 'Indent 1' },
  { value: 2, label: 'Indent 2' },
  { value: 3, label: 'Divider line' },
];

const TABS = [
  { id: 'general', label: 'General' },
  { id: 'details', label: 'Details' },
  { id: 'sides', label: 'Belligerents' },
  { id: 'map', label: 'Map' },
  { id: 'headings', label: 'Headings' },
];

function readImageFile(file, onLoad) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onLoad(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

function clamp(value, min, max) {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function getFormatFlags(format) {
  return {
    bold: format === 'bold' || format === 'boldItalic',
    italic: format === 'italic' || format === 'boldItalic',
  };
}

function toFormatString(bold, italic) {
  if (bold && italic) return 'boldItalic';
  if (bold) return 'bold';
  if (italic) return 'italic';
  return 'plain';
}

function FileUploadButton({ label, ariaLabel, onFile, compact = false }) {
  const inputRef = useRef(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="studio-sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            readImageFile(file, onFile);
          }
          e.target.value = '';
        }}
      />
      <button
        type="button"
        className={`st-btn st-btn--secondary${compact ? ' st-btn--compact' : ''}`}
        aria-label={ariaLabel || label}
        onClick={() => inputRef.current?.click()}
      >
        <IconUpload size={14} />
        <span>{label}</span>
      </button>
    </>
  );
}

function ImageSourceField({
  id,
  label,
  value,
  onChange,
  placeholder,
  previewAlt,
  disabled = false,
}) {
  const isDataUrl = typeof value === 'string' && value.startsWith('data:');

  return (
    <div className="st-field">
      <label className="st-label" htmlFor={id}>
        {label}
      </label>
      <div className="st-media-row">
        <input
          id={id}
          type="text"
          inputMode="url"
          className="st-input"
          value={isDataUrl ? '' : value || ''}
          disabled={disabled}
          placeholder={isDataUrl ? 'Image uploaded from device' : placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
        <FileUploadButton
          label="Upload"
          ariaLabel={`Upload file for ${label.toLowerCase()}`}
          onFile={onChange}
        />
        {value && (
          <button
            type="button"
            className="st-btn st-btn--ghost st-btn--icon"
            aria-label={`Remove ${label.toLowerCase()}`}
            title="Remove image"
            disabled={disabled}
            onClick={() => onChange('')}
          >
            <IconClose size={14} />
          </button>
        )}
      </div>
      {value && (
        <div className="st-media-preview">
          <img src={value} alt={previewAlt} className="st-media-thumb" />
          <span className="st-media-meta">
            {isDataUrl ? 'Image uploaded from device' : 'Image from path or URL'}
          </span>
        </div>
      )}
    </div>
  );
}

function ToggleRow({ id, label, description, checked, onChange }) {
  return (
    <label className="st-toggle-row" htmlFor={id}>
      <span className="st-toggle-copy">
        <span className="st-toggle-label">{label}</span>
        {description && <span className="st-toggle-desc">{description}</span>}
      </span>
      <span className="st-switch">
        <input
          id={id}
          type="checkbox"
          className="st-switch-input"
          checked={Boolean(checked)}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span className="st-switch-track" aria-hidden="true" />
      </span>
    </label>
  );
}

function EntryRow({
  entry,
  index,
  total,
  sectionLabel,
  showStatus,
  leaderStatuses,
  uniformFlags,
  onToggleUniformFlags,
  onUpdate,
  onMove,
  onRemove,
}) {
  const [flagOpen, setFlagOpen] = useState(false);
  const { bold, italic } = getFormatFlags(entry.format);
  const hasFlag = Boolean(entry.flag);
  const isDataFlag = hasFlag && entry.flag.startsWith('data:');
  const hasEmptyStatusOption = leaderStatuses.some((s) => s.id === '');
  const rowId = useId();

  return (
    <div className="st-entry">
      <div className="st-entry-main">
        <div className="st-entry-order" role="group" aria-label={`Reorder entry ${index + 1}`}>
          <button
            type="button"
            className="st-icon-btn"
            disabled={index === 0}
            aria-label={`Move entry ${index + 1} up in ${sectionLabel}`}
            title="Move up"
            onClick={() => onMove(index, index - 1)}
          >
            <IconArrowUp size={13} />
          </button>
          <button
            type="button"
            className="st-icon-btn"
            disabled={index === total - 1}
            aria-label={`Move entry ${index + 1} down in ${sectionLabel}`}
            title="Move down"
            onClick={() => onMove(index, index + 1)}
          >
            <IconArrowDown size={13} />
          </button>
        </div>

        <input
          type="text"
          className="st-input st-entry-text"
          value={entry.text ?? ''}
          placeholder="Entry text"
          aria-label={`Entry ${index + 1} of ${sectionLabel}`}
          onChange={(e) => onUpdate({ text: e.target.value })}
        />

        <div className="st-format-group" role="group" aria-label="Text formatting">
          <button
            type="button"
            className={`st-fmt-btn${bold ? ' is-active' : ''}`}
            aria-pressed={bold}
            aria-label="Bold"
            title="Bold"
            onClick={() => onUpdate({ format: toFormatString(!bold, italic) })}
          >
            <strong>B</strong>
          </button>
          <button
            type="button"
            className={`st-fmt-btn${italic ? ' is-active' : ''}`}
            aria-pressed={italic}
            aria-label="Italic"
            title="Italic"
            onClick={() => onUpdate({ format: toFormatString(bold, !italic) })}
          >
            <em>I</em>
          </button>
        </div>

        <button
          type="button"
          className={`st-icon-btn st-flag-trigger${hasFlag || flagOpen ? ' is-active' : ''}`}
          aria-expanded={flagOpen}
          aria-controls={`${rowId}-flag`}
          aria-label={hasFlag ? 'Edit flag' : 'Add flag'}
          title={hasFlag ? 'Edit flag' : 'Add flag'}
          onClick={() => setFlagOpen((open) => !open)}
        >
          {hasFlag ? (
            <img src={entry.flag} alt="" className="st-flag-mini" />
          ) : (
            <IconFlag size={14} />
          )}
        </button>

        <button
          type="button"
          className="st-icon-btn st-icon-btn--danger"
          aria-label={`Delete entry ${index + 1} from ${sectionLabel}`}
          title="Delete entry"
          onClick={onRemove}
        >
          <IconTrash size={14} />
        </button>
      </div>

      <div className="st-entry-meta">
        <label className="st-inline-field" htmlFor={`${rowId}-indent`}>
          <span className="st-inline-label">Indent</span>
          <select
            id={`${rowId}-indent`}
            className="st-select st-select--compact"
            value={Number(entry.indent ?? 0)}
            onChange={(e) => onUpdate({ indent: Number(e.target.value) })}
          >
            {INDENT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        {showStatus && (
          <label className="st-inline-field" htmlFor={`${rowId}-status`}>
            <span className="st-inline-label">Status</span>
            <select
              id={`${rowId}-status`}
              className="st-select st-select--compact"
              value={entry.status ?? ''}
              onChange={(e) => onUpdate({ status: e.target.value })}
            >
              {!hasEmptyStatusOption && <option value="">None</option>}
              {leaderStatuses.map((status) => (
                <option key={status.id} value={status.id}>
                  {status.label}
                </option>
              ))}
            </select>
          </label>
        )}

        {hasFlag && !flagOpen && (
          <span className="st-flag-summary">
            {uniformFlags ? 'Flag (uniform)' : `Flag (${entry.flagHeight ?? 14} px)`}
          </span>
        )}
      </div>

      {flagOpen && (
        <div id={`${rowId}-flag`} className="st-flag-panel">
          <div className="st-flag-row">
            <label className="studio-sr-only" htmlFor={`${rowId}-flag-url`}>
              Flag image URL
            </label>
            <input
              id={`${rowId}-flag-url`}
              type="text"
              inputMode="url"
              className="st-input st-input--compact"
              value={isDataFlag ? '' : entry.flag || ''}
              placeholder={isDataFlag ? 'Flag uploaded from device' : 'Flag image URL'}
              onChange={(e) => onUpdate({ flag: e.target.value })}
            />
            <FileUploadButton
              label="Upload"
              ariaLabel="Upload flag file"
              compact
              onFile={(dataUrl) => onUpdate({ flag: dataUrl })}
            />
            <label className={`st-flag-height${uniformFlags ? ' is-disabled' : ''}`} htmlFor={`${rowId}-flag-h`}>
              <span>Height</span>
              <input
                id={`${rowId}-flag-h`}
                type="number"
                min={8}
                max={48}
                step={1}
                disabled={uniformFlags}
                className="st-input st-input--compact st-input--num"
                value={entry.flagHeight ?? 14}
                onChange={(e) => {
                  const parsed = parseInt(e.target.value, 10);
                  onUpdate({ flagHeight: Number.isNaN(parsed) ? 14 : clamp(parsed, 8, 48) });
                }}
              />
              <span className="st-unit">px</span>
            </label>
            {hasFlag && (
              <button
                type="button"
                className="st-icon-btn st-icon-btn--danger"
                aria-label="Remove flag"
                title="Remove flag"
                onClick={() => onUpdate({ flag: '' })}
              >
                <IconClose size={13} />
              </button>
            )}
          </div>
          {onToggleUniformFlags && (
            <div className="st-flag-uniform-note">
              <span>
                {uniformFlags
                  ? 'Uniform sizing enabled: flags and emblems fit within 23×18 px without distortion.'
                  : 'Individual height enabled for each flag.'}
              </span>
              <button
                type="button"
                className="st-text-link st-text-link--sm"
                onClick={() => onToggleUniformFlags(!uniformFlags)}
              >
                {uniformFlags ? 'Use individual heights' : 'Enable uniform sizing'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function EntrySection({
  title,
  entries,
  showStatus = false,
  leaderStatuses = [],
  uniformFlags = true,
  onToggleUniformFlags,
  isSubsection = false,
  helperText,
  emptyLabel = 'No entries yet.',
  extraContent,
  onAdd,
  onClear,
  onUpdateEntry,
  onMoveEntry,
  onRemoveEntry,
}) {
  if (isSubsection && entries.length === 0 && !extraContent) {
    return (
      <div className="st-sub-empty-row">
        <div className="st-sub-empty-copy">
          <h4 className="st-section-title st-section-title--sub">{title}</h4>
          {helperText && <span className="st-sub-empty-hint">{helperText}</span>}
        </div>
        <button
          type="button"
          className="st-btn st-btn--secondary st-btn--compact"
          onClick={onAdd}
        >
          <IconPlus size={14} />
          <span>Add</span>
        </button>
      </div>
    );
  }

  return (
    <section className={`st-section-block${isSubsection ? ' st-section-block--sub' : ''}`}>
      <div className="st-section-head">
        <div className="st-section-title-group">
          {isSubsection ? (
            <h4 className="st-section-title st-section-title--sub">{title}</h4>
          ) : (
            <h3 className="st-section-title">{title}</h3>
          )}
          <span className="st-count" aria-label={`${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`}>
            {entries.length}
          </span>
        </div>
        <div className="st-section-actions">
          <button
            type="button"
            className="st-btn st-btn--secondary st-btn--compact"
            onClick={onAdd}
          >
            <IconPlus size={14} />
            <span>Add</span>
          </button>
          <button
            type="button"
            className="st-btn st-btn--ghost st-btn--compact"
            disabled={entries.length === 0}
            onClick={onClear}
          >
            Clear
          </button>
        </div>
      </div>

      {helperText && <p className="st-inline-note">{helperText}</p>}
      {extraContent}

      {entries.length === 0 ? (
        <div className="st-empty-section">
          <span>{emptyLabel}</span>
        </div>
      ) : (
        <div className="st-entries-list">
          {entries.map((entry, idx) => (
            <EntryRow
              key={entry.id ?? idx}
              entry={entry}
              index={idx}
              total={entries.length}
              sectionLabel={title}
              showStatus={showStatus}
              leaderStatuses={leaderStatuses}
              uniformFlags={uniformFlags}
              onToggleUniformFlags={onToggleUniformFlags}
              onUpdate={(patch) => onUpdateEntry(idx, patch)}
              onMove={onMoveEntry}
              onRemove={() => onRemoveEntry(idx)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export default function BattleEditor({
  battle,
  setBattle,
  presets = [],
  createBattle,
  createEntry,
  sideSections = [],
  detailSections = [],
  leaderStatuses = [],
}) {
  const [activeTab, setActiveTab] = useState('general');
  const [activeSide, setActiveSide] = useState(0);
  const [selectedPreset, setSelectedPreset] = useState(
    () => presets.find((p) => p.label === battle?.title)?.id || ''
  );

  const defaultHeadings = useMemo(() => {
    try {
      return createBattle ? createBattle().headings || {} : {};
    } catch {
      return {};
    }
  }, [createBattle]);

  const effectiveSide = battle.third ? activeSide : Math.min(activeSide, 1);
  const mapState = battle.map || {
    visible: false,
    src: '',
    caption: '',
    marker: false,
    x: 50,
    y: 50,
  };
  const headings = useMemo(() => resolveBattleHeadings(battle.headings), [battle.headings]);
  const details = battle.details || {};
  const sides = battle.sides || [{}, {}, {}];
  const uniformFlags = isUniformFlagsEnabled(battle);
  const lossesLayout = battle.lossesLayout === 'single' ? 'single' : 'columns';
  const lossesSummary = Array.isArray(battle.lossesSummary) ? battle.lossesSummary : [];
  const lossesTotal = Array.isArray(battle.lossesTotal) ? battle.lossesTotal : [];

  const updateField = (key, value) => {
    setBattle((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const updateTopLevelEntries = (key, updater) => {
    setBattle((prev) => {
      const currentList = Array.isArray(prev[key]) ? prev[key] : [];
      return {
        ...prev,
        [key]: updater(currentList),
      };
    });
  };

  const copySideLossesToSummary = () => {
    const activeSides = sides.slice(0, battle.third ? 3 : 2);
    const copied = activeSides
      .flatMap((side) => (Array.isArray(side?.losses) ? side.losses : []))
      .filter(hasVisibleEntry)
      .map((entry) =>
        createEntry(entry.text ?? '', {
          indent: entry.indent ?? 0,
          format: entry.format ?? 'plain',
          flag: entry.flag ?? '',
          flagHeight: entry.flagHeight ?? 14,
          status: entry.status ?? '',
        })
      );
    if (copied.length === 0) return;
    updateTopLevelEntries('lossesSummary', () => copied);
  };

  const updateMap = (patch) => {
    setBattle((prev) => ({
      ...prev,
      map: {
        ...(prev.map || {}),
        ...patch,
      },
    }));
  };

  const updateHeading = (key, value) => {
    setBattle((prev) => ({
      ...prev,
      headings: {
        ...(prev.headings || {}),
        [key]: value,
      },
    }));
  };

  const resetAllHeadings = () => {
    if (!createBattle) return;
    const fresh = createBattle().headings || {};
    setBattle((prev) => ({
      ...prev,
      headings: { ...fresh },
    }));
  };

  const updateDetailEntries = (sectionKey, updater) => {
    setBattle((prev) => {
      const prevDetails = prev.details || {};
      const currentList = prevDetails[sectionKey] || [];
      return {
        ...prev,
        details: {
          ...prevDetails,
          [sectionKey]: updater(currentList),
        },
      };
    });
  };

  const updateSideEntries = (sideIndex, sectionKey, updater) => {
    setBattle((prev) => {
      const prevSides = prev.sides || [{}, {}, {}];
      const nextSides = prevSides.map((side, idx) => {
        if (idx !== sideIndex) return side;
        const currentList = side[sectionKey] || [];
        return {
          ...side,
          [sectionKey]: updater(currentList),
        };
      });
      return {
        ...prev,
        sides: nextSides,
      };
    });
  };

  const moveItem = (list, fromIndex, toIndex) => {
    if (toIndex < 0 || toIndex >= list.length || fromIndex === toIndex) return list;
    const next = [...list];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    return next;
  };

  const presetOriginal = useMemo(() => {
    if (!selectedPreset || !createBattle) return null;
    try {
      return createBattle(selectedPreset);
    } catch {
      return null;
    }
  }, [selectedPreset, createBattle]);

  const handlePresetChange = (presetId) => {
    setSelectedPreset(presetId);
    if (!presetId || !createBattle) return;
    setBattle(createBattle(presetId));
  };

  const restoreGeneral = (key) => {
    if (!presetOriginal) return;
    updateField(key, presetOriginal[key]);
  };

  const handleResetEmpty = () => {
    if (!createBattle) return;
    if (battle.title?.trim() && !window.confirm('Clear all fields in this battle infobox?')) {
      return;
    }
    setSelectedPreset('');
    setActiveSide(0);
    setBattle(createBattle());
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    document.getElementById(`battle-tab-${nextTab.id}`)?.focus();
  };

  const visibleDetailSections = detailSections.filter((sec) => {
    if (sec.key === 'territorial' && !battle.territory) return false;
    if (sec.key === 'civilian' && !battle.civilian) return false;
    return true;
  });

  const visibleSideSections = sideSections.filter((sec) => {
    if (sec.key === 'units' && !battle.units) return false;
    return true;
  });

  const headingKeys = useMemo(() => {
    const extra = Object.keys(headings).filter((k) => !HEADING_ORDER.includes(k));
    const ordered = HEADING_ORDER.filter((k) => k in headings || k in defaultHeadings);
    return [...ordered, ...extra];
  }, [headings, defaultHeadings]);

  const sideCount = battle.third ? 3 : 2;
  const currentSideData = sides[effectiveSide] || {};

  return (
    <div className="st-battle-editor">
      {/* Preset & Reset Toolbar */}
      <div className="st-preset-bar">
        <div className="st-preset-select-wrap">
          <label className="st-label st-label--inline" htmlFor="battle-preset-select">
            Preset
          </label>
          <select
            id="battle-preset-select"
            className="st-select"
            value={selectedPreset}
            onChange={(e) => handlePresetChange(e.target.value)}
          >
            <option value="">Select a preset conflict</option>
            {presets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>

        <div className="st-preset-actions">
          {selectedPreset && (
            <button
              type="button"
              className="st-btn st-btn--secondary st-btn--compact"
              onClick={() => setBattle(createBattle(selectedPreset))}
              title="Reload original data for the selected preset"
            >
              <IconReset size={14} />
              <span>Reload</span>
            </button>
          )}
          <button
            type="button"
            className="st-btn st-btn--ghost st-btn--compact"
            onClick={handleResetEmpty}
          >
            Blank card
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="st-tabs" role="tablist" aria-label="Battle editor sections">
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`battle-tab-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            aria-selected={activeTab === tab.id}
            aria-controls={`battle-panel-${tab.id}`}
            className={`st-tab${activeTab === tab.id ? ' is-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: General */}
      {activeTab === 'general' && (
        <div
          role="tabpanel"
          id="battle-panel-general"
          aria-labelledby="battle-tab-general"
          className="st-tabpanel"
        >
          <section className="st-group">
            <h2 className="st-group-title">Header</h2>
            <div className="st-field-grid">
              <div className="st-field">
                <div className="st-label-row">
                  <label className="st-label" htmlFor="battle-title">
                    Battle title
                  </label>
                  {presetOriginal && (battle.title ?? '') !== (presetOriginal.title ?? '') && (
                    <button className="st-text-link st-text-link--sm" type="button" onClick={() => restoreGeneral('title')}>
                      Reset
                    </button>
                  )}
                </div>
                <input
                  id="battle-title"
                  type="text"
                  className="st-input"
                  value={battle.title ?? ''}
                  placeholder="e.g. Battle of Waterloo"
                  onChange={(e) => updateField('title', e.target.value)}
                />
              </div>

              <div className="st-field">
                <div className="st-label-row">
                  <label className="st-label" htmlFor="battle-subtitle">
                    Subtitle or conflict
                  </label>
                  {presetOriginal && (battle.subtitle ?? '') !== (presetOriginal.subtitle ?? '') && (
                    <button className="st-text-link st-text-link--sm" type="button" onClick={() => restoreGeneral('subtitle')}>
                      Reset
                    </button>
                  )}
                </div>
                <input
                  id="battle-subtitle"
                  type="text"
                  className="st-input"
                  value={battle.subtitle ?? ''}
                  placeholder="e.g. Part of the War of the Seventh Coalition"
                  onChange={(e) => updateField('subtitle', e.target.value)}
                />
              </div>
            </div>

            <div className="st-field">
              <label className="st-label" htmlFor="battle-summary">
                Note or summary
              </label>
              <textarea
                id="battle-summary"
                rows={3}
                className="st-textarea"
                value={battle.summary ?? ''}
                placeholder="Optional short summary shown in the infobox"
                onChange={(e) => updateField('summary', e.target.value)}
              />
            </div>
          </section>

          <section className="st-group">
            <h2 className="st-group-title">Cover image</h2>
            <ImageSourceField
              id="battle-cover-image"
              label="Main image"
              value={battle.image ?? ''}
              placeholder="https://upload.wikimedia.org/..."
              previewAlt="Cover image preview"
              onChange={(val) => updateField('image', val)}
            />
            <div className="st-field">
              <div className="st-label-row">
                <label className="st-label" htmlFor="battle-caption">
                  Image caption
                </label>
                {presetOriginal && (battle.caption ?? '') !== (presetOriginal.caption ?? '') && (
                  <button className="st-text-link st-text-link--sm" type="button" onClick={() => restoreGeneral('caption')}>
                    Reset
                  </button>
                )}
              </div>
              <input
                id="battle-caption"
                type="text"
                className="st-input"
                value={battle.caption ?? ''}
                placeholder="Short description below the image"
                onChange={(e) => updateField('caption', e.target.value)}
              />
            </div>
          </section>

          <section className="st-group">
            <h2 className="st-group-title">Optional sections</h2>
            <div className="st-toggle-list">
              <ToggleRow
                id="battle-opt-units"
                label="Units involved"
                description="Adds a units section for each side"
                checked={battle.units}
                onChange={(val) => updateField('units', val)}
              />
              <ToggleRow
                id="battle-opt-territory"
                label="Territorial changes"
                description="Shows a dedicated territorial changes row in Details"
                checked={battle.territory}
                onChange={(val) => updateField('territory', val)}
              />
              <ToggleRow
                id="battle-opt-civilian"
                label="Civilian casualties"
                description="Enables a dedicated civilian casualties section in Details"
                checked={battle.civilian}
                onChange={(val) => updateField('civilian', val)}
              />
              <ToggleRow
                id="battle-opt-third"
                label="Third side"
                description="Expands the belligerents columns from two to three sides"
                checked={battle.third}
                onChange={(val) => {
                  updateField('third', val);
                  if (!val && activeSide === 2) {
                    setActiveSide(0);
                  }
                }}
              />
              <ToggleRow
                id="battle-opt-uniform-flags"
                label="Uniform flag sizes"
                description="Aligns flags and emblems in a shared slot (max 23×18 px) without distortion; turn off to set height per entry"
                checked={uniformFlags}
                onChange={(val) => updateField('uniformFlags', val)}
              />
              <ToggleRow
                id="battle-opt-losses-single"
                label="Single-column casualties"
                description="Merges Casualties and losses into one full-width cell across all sides while preserving per-side entries"
                checked={lossesLayout === 'single'}
                onChange={(val) => updateField('lossesLayout', val ? 'single' : 'columns')}
              />
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Details */}
      {activeTab === 'details' && (
        <div
          role="tabpanel"
          id="battle-panel-details"
          aria-labelledby="battle-tab-details"
          className="st-tabpanel"
        >
          {visibleDetailSections.map((section) => {
            const list = details[section.key] || [];
            const displayLabel = headings[section.key] || section.label;
            return (
              <EntrySection
                key={section.key}
                title={displayLabel}
                entries={list}
                uniformFlags={uniformFlags}
                onToggleUniformFlags={(val) => updateField('uniformFlags', val)}
                onAdd={() =>
                  updateDetailEntries(section.key, (prev) => [...prev, createEntry()])
                }
                onClear={() => updateDetailEntries(section.key, () => [])}
                onUpdateEntry={(idx, patch) =>
                  updateDetailEntries(section.key, (prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                  )
                }
                onMoveEntry={(from, to) =>
                  updateDetailEntries(section.key, (prev) => moveItem(prev, from, to))
                }
                onRemoveEntry={(idx) =>
                  updateDetailEntries(section.key, (prev) =>
                    prev.filter((_, i) => i !== idx)
                  )
                }
              />
            );
          })}

          {(!battle.territory || !battle.civilian) && (
            <p className="st-inline-note">
              Optional sections disabled:{' '}
              {!battle.territory && (
                <button
                  type="button"
                  className="st-text-link"
                  onClick={() => updateField('territory', true)}
                >
                  enable territorial changes
                </button>
              )}
              {!battle.territory && !battle.civilian && ', '}
              {!battle.civilian && (
                <button
                  type="button"
                  className="st-text-link"
                  onClick={() => updateField('civilian', true)}
                >
                  enable civilian casualties
                </button>
              )}
              .
            </p>
          )}
        </div>
      )}

      {/* TAB 3: Belligerents */}
      {activeTab === 'sides' && (
        <div
          role="tabpanel"
          id="battle-panel-sides"
          aria-labelledby="battle-tab-sides"
          className="st-tabpanel"
        >
          <div className="st-side-bar">
            <div className="st-segmented" role="tablist" aria-label="Select side">
              {Array.from({ length: sideCount }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={effectiveSide === idx}
                  className={`st-seg-btn${effectiveSide === idx ? ' is-active' : ''}`}
                  onClick={() => setActiveSide(idx)}
                >
                  Side {idx + 1}
                </button>
              ))}
            </div>

            <label className="st-compact-toggle">
              <input
                type="checkbox"
                checked={Boolean(battle.third)}
                onChange={(e) => {
                  const next = e.target.checked;
                  updateField('third', next);
                  if (!next && activeSide === 2) {
                    setActiveSide(0);
                  }
                }}
              />
              <span>Third side</span>
            </label>
          </div>

          {visibleSideSections.map((section) => {
            const list = currentSideData[section.key] || [];
            const displayLabel = headings[section.key] || section.label;
            const isCommanders = section.key === 'commanders';

            if (section.key === 'losses') {
              const activeSides = sides.slice(0, sideCount);
              const hasAnySideLosses = activeSides.some((side) =>
                (side?.losses || []).some(hasVisibleEntry)
              );
              const hasSummaryEntries = lossesSummary.some(hasVisibleEntry);

              return (
                <div key="losses-block" className="st-losses-block">
                  <div className="st-losses-header">
                    <span className="st-inline-label">{displayLabel} layout</span>
                    <div
                      className="st-segmented"
                      role="group"
                      aria-label="Casualties and losses column layout"
                    >
                      <button
                        type="button"
                        aria-pressed={lossesLayout === 'columns'}
                        className={`st-seg-btn${lossesLayout === 'columns' ? ' is-active' : ''}`}
                        onClick={() => updateField('lossesLayout', 'columns')}
                      >
                        Per side
                      </button>
                      <button
                        type="button"
                        aria-pressed={lossesLayout === 'single'}
                        className={`st-seg-btn${lossesLayout === 'single' ? ' is-active' : ''}`}
                        onClick={() => updateField('lossesLayout', 'single')}
                      >
                        Single column
                      </button>
                    </div>
                  </div>

                  {lossesLayout === 'single' ? (
                    <EntrySection
                      key="losses-single-summary"
                      title={`${displayLabel} (single column)`}
                      entries={lossesSummary}
                      uniformFlags={uniformFlags}
                      onToggleUniformFlags={(val) => updateField('uniformFlags', val)}
                      helperText="Displayed full-width across all columns. Per-side casualties remain saved if you switch back to columns."
                      emptyLabel={
                        hasAnySideLosses
                          ? 'No dedicated summary yet: preview reuses casualties from each side.'
                          : 'No casualty entries yet.'
                      }
                      extraContent={
                        !hasSummaryEntries && hasAnySideLosses ? (
                          <div className="st-losses-reuse-bar">
                            <span>
                              Preview is showing casualties already entered on each side in a single column.
                            </span>
                            <button
                              type="button"
                              className="st-btn st-btn--secondary st-btn--compact"
                              onClick={copySideLossesToSummary}
                            >
                              Copy from sides
                            </button>
                          </div>
                        ) : null
                      }
                      onAdd={() =>
                        updateTopLevelEntries('lossesSummary', (prev) => [...prev, createEntry()])
                      }
                      onClear={() => updateTopLevelEntries('lossesSummary', () => [])}
                      onUpdateEntry={(idx, patch) =>
                        updateTopLevelEntries('lossesSummary', (prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                        )
                      }
                      onMoveEntry={(from, to) =>
                        updateTopLevelEntries('lossesSummary', (prev) => moveItem(prev, from, to))
                      }
                      onRemoveEntry={(idx) =>
                        updateTopLevelEntries('lossesSummary', (prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                    />
                  ) : (
                    <>
                      <EntrySection
                        key={`${effectiveSide}-losses`}
                        title={displayLabel}
                        entries={list}
                        uniformFlags={uniformFlags}
                        onToggleUniformFlags={(val) => updateField('uniformFlags', val)}
                        onAdd={() =>
                          updateSideEntries(effectiveSide, 'losses', (prev) => [
                            ...prev,
                            createEntry(),
                          ])
                        }
                        onClear={() => updateSideEntries(effectiveSide, 'losses', () => [])}
                        onUpdateEntry={(idx, patch) =>
                          updateSideEntries(effectiveSide, 'losses', (prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                          )
                        }
                        onMoveEntry={(from, to) =>
                          updateSideEntries(effectiveSide, 'losses', (prev) =>
                            moveItem(prev, from, to)
                          )
                        }
                        onRemoveEntry={(idx) =>
                          updateSideEntries(effectiveSide, 'losses', (prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                      />

                      <div className="st-support-subsections">
                        <EntrySection
                          key="losses-total-row"
                          title="Total casualties (full width)"
                          isSubsection
                          entries={lossesTotal}
                          uniformFlags={uniformFlags}
                          onToggleUniformFlags={(val) => updateField('uniformFlags', val)}
                          helperText="Optional full-width row below the casualty columns (Civilian casualties remains separate)."
                          emptyLabel="No full-width total yet."
                          onAdd={() =>
                            updateTopLevelEntries('lossesTotal', (prev) => [...prev, createEntry()])
                          }
                          onClear={() => updateTopLevelEntries('lossesTotal', () => [])}
                          onUpdateEntry={(idx, patch) =>
                            updateTopLevelEntries('lossesTotal', (prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                            )
                          }
                          onMoveEntry={(from, to) =>
                            updateTopLevelEntries('lossesTotal', (prev) => moveItem(prev, from, to))
                          }
                          onRemoveEntry={(idx) =>
                            updateTopLevelEntries('lossesTotal', (prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                        />
                      </div>
                    </>
                  )}
                </div>
              );
            }

            return (
              <div key={`${effectiveSide}-${section.key}`} className="st-side-section-wrap">
                <EntrySection
                  title={displayLabel}
                  entries={list}
                  showStatus={isCommanders}
                  leaderStatuses={leaderStatuses}
                  uniformFlags={uniformFlags}
                  onToggleUniformFlags={(val) => updateField('uniformFlags', val)}
                  onAdd={() =>
                    updateSideEntries(effectiveSide, section.key, (prev) => [
                      ...prev,
                      createEntry(),
                    ])
                  }
                  onClear={() => updateSideEntries(effectiveSide, section.key, () => [])}
                  onUpdateEntry={(idx, patch) =>
                    updateSideEntries(effectiveSide, section.key, (prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                    )
                  }
                  onMoveEntry={(from, to) =>
                    updateSideEntries(effectiveSide, section.key, (prev) =>
                      moveItem(prev, from, to)
                    )
                  }
                  onRemoveEntry={(idx) =>
                    updateSideEntries(effectiveSide, section.key, (prev) =>
                      prev.filter((_, i) => i !== idx)
                    )
                  }
                />

                {section.key === 'belligerents' && (
                  <div className="st-support-subsections">
                    {supportSections.map((sub) => {
                      const subList = currentSideData[sub.key] || [];
                      const subLabel = headings[sub.key] !== undefined && headings[sub.key] !== ''
                        ? headings[sub.key]
                        : sub.label;
                      return (
                        <EntrySection
                          key={`${effectiveSide}-${sub.key}`}
                          title={subLabel}
                          isSubsection
                          entries={subList}
                          uniformFlags={uniformFlags}
                          onToggleUniformFlags={(val) => updateField('uniformFlags', val)}
                          emptyLabel="No support entries yet."
                          onAdd={() =>
                            updateSideEntries(effectiveSide, sub.key, (prev) => [
                              ...prev,
                              createEntry(),
                            ])
                          }
                          onClear={() => updateSideEntries(effectiveSide, sub.key, () => [])}
                          onUpdateEntry={(idx, patch) =>
                            updateSideEntries(effectiveSide, sub.key, (prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
                            )
                          }
                          onMoveEntry={(from, to) =>
                            updateSideEntries(effectiveSide, sub.key, (prev) =>
                              moveItem(prev, from, to)
                            )
                          }
                          onRemoveEntry={(idx) =>
                            updateSideEntries(effectiveSide, sub.key, (prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {!battle.units && (
            <p className="st-inline-note">
              Want to list the units involved?{' '}
              <button
                type="button"
                className="st-text-link"
                onClick={() => updateField('units', true)}
              >
                Enable the Units involved section
              </button>
              .
            </p>
          )}
        </div>
      )}

      {/* TAB 4: Map */}
      {activeTab === 'map' && (
        <div
          role="tabpanel"
          id="battle-panel-map"
          aria-labelledby="battle-tab-map"
          className="st-tabpanel"
        >
          <section className="st-group">
            <h2 className="st-group-title">Location map</h2>
            <div className="st-toggle-list">
              <ToggleRow
                id="battle-map-visible"
                label="Show map in infobox"
                description="Displays the location map with an optional marker"
                checked={mapState.visible}
                onChange={(val) => updateMap({ visible: val })}
              />
            </div>

            <div className={`st-map-fields${!mapState.visible ? ' is-muted' : ''}`}>
              <ImageSourceField
                id="battle-map-src"
                label="Map image"
                value={mapState.src ?? ''}
                placeholder="https://upload.wikimedia.org/..."
                previewAlt="Location map preview"
                onChange={(val) => updateMap({ src: val })}
              />

              <div className="st-field">
                <label className="st-label" htmlFor="battle-map-caption">
                  Map caption
                </label>
                <input
                  id="battle-map-caption"
                  type="text"
                  className="st-input"
                  value={mapState.caption ?? ''}
                  placeholder="e.g. Location of the battle in Europe"
                  onChange={(e) => updateMap({ caption: e.target.value })}
                />
              </div>
            </div>
          </section>

          <section className="st-group">
            <div className="st-group-head-row">
              <h2 className="st-group-title">Marker and coordinates</h2>
              <button
                type="button"
                className="st-btn st-btn--ghost st-btn--compact"
                onClick={() => updateMap({ x: 50, y: 50 })}
              >
                <IconMapPin size={14} />
                <span>Center</span>
              </button>
            </div>

            <div className="st-toggle-list">
              <ToggleRow
                id="battle-map-marker"
                label="Show marker"
                description="Places the battle location dot at the coordinates below"
                checked={mapState.marker}
                onChange={(val) => updateMap({ marker: val })}
              />
            </div>

            <div className={`st-coords-grid${!mapState.marker ? ' is-muted' : ''}`}>
              <div className="st-coord-control">
                <div className="st-coord-head">
                  <label className="st-label" htmlFor="battle-map-x">
                    Horizontal (X)
                  </label>
                  <div className="st-coord-num">
                    <input
                      id="battle-map-x"
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      className="st-input st-input--compact st-input--num"
                      value={Number(mapState.x ?? 50)}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        updateMap({ x: Number.isNaN(val) ? 0 : clamp(val, 0, 100) });
                      }}
                    />
                    <span className="st-unit">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.5}
                  className="st-range"
                  aria-label="Horizontal marker position"
                  value={Number(mapState.x ?? 50)}
                  onChange={(e) => updateMap({ x: parseFloat(e.target.value) })}
                />
              </div>

              <div className="st-coord-control">
                <div className="st-coord-head">
                  <label className="st-label" htmlFor="battle-map-y">
                    Vertical (Y)
                  </label>
                  <div className="st-coord-num">
                    <input
                      id="battle-map-y"
                      type="number"
                      min={0}
                      max={100}
                      step={0.5}
                      className="st-input st-input--compact st-input--num"
                      value={Number(mapState.y ?? 50)}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        updateMap({ y: Number.isNaN(val) ? 0 : clamp(val, 0, 100) });
                      }}
                    />
                    <span className="st-unit">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={0.5}
                  className="st-range"
                  aria-label="Vertical marker position"
                  value={Number(mapState.y ?? 50)}
                  onChange={(e) => updateMap({ y: parseFloat(e.target.value) })}
                />
              </div>
            </div>

            <p className="st-inline-note">
              When the map and marker are enabled, you can also drag the marker directly in the preview.
            </p>
          </section>
        </div>
      )}

      {/* TAB 5: Headings */}
      {activeTab === 'headings' && (
        <div
          role="tabpanel"
          id="battle-panel-headings"
          aria-labelledby="battle-tab-headings"
          className="st-tabpanel"
        >
          <section className="st-group">
            <div className="st-group-head-row">
              <h2 className="st-group-title">Section labels</h2>
              <button
                type="button"
                className="st-btn st-btn--secondary st-btn--compact"
                onClick={resetAllHeadings}
              >
                <IconReset size={14} />
                <span>Reset defaults</span>
              </button>
            </div>

            <div className="st-headings-grid">
              {headingKeys.map((key) => {
                const defaultVal = defaultHeadings[key] ?? '';
                const currentVal = headings[key] !== undefined ? headings[key] : defaultVal;
                const isChanged = defaultVal !== '' && currentVal !== defaultVal;

                return (
                  <div key={key} className="st-field">
                    <div className="st-label-row">
                      <label className="st-label" htmlFor={`battle-heading-${key}`}>
                        {HEADING_LABELS[key] || key}
                      </label>
                      {isChanged && (
                        <button
                          type="button"
                          className="st-text-link st-text-link--sm"
                          onClick={() => updateHeading(key, defaultVal)}
                        >
                          Reset
                        </button>
                      )}
                    </div>
                    <input
                      id={`battle-heading-${key}`}
                      type="text"
                      className="st-input"
                      value={currentVal}
                      placeholder={defaultVal}
                      onChange={(e) => updateHeading(key, e.target.value)}
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
