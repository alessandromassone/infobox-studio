import { useId, useMemo, useRef, useState } from 'react';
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
  date: 'Data',
  place: 'Luogo',
  result: 'Esito',
  territorial: 'Modifiche territoriali',
  belligerents: 'Schieramenti',
  commanders: 'Comandanti',
  units: 'Unità impiegate',
  strength: 'Effettivi',
  losses: 'Perdite',
  civilian: 'Vittime civili',
};

const HEADING_ORDER = [
  'date',
  'place',
  'result',
  'territorial',
  'belligerents',
  'commanders',
  'units',
  'strength',
  'losses',
  'civilian',
];

const INDENT_OPTIONS = [
  { value: 0, label: 'Normale' },
  { value: 1, label: 'Rientro 1' },
  { value: 2, label: 'Rientro 2' },
  { value: 3, label: 'Riga lunga' },
];

const TABS = [
  { id: 'general', label: 'Generale' },
  { id: 'details', label: 'Dettagli' },
  { id: 'sides', label: 'Schieramenti' },
  { id: 'map', label: 'Mappa' },
  { id: 'headings', label: 'Intestazioni' },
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
          placeholder={isDataUrl ? 'Immagine caricata dal dispositivo' : placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
        <FileUploadButton
          label="Carica"
          ariaLabel={`Carica file per ${label.toLowerCase()}`}
          onFile={onChange}
        />
        {value && (
          <button
            type="button"
            className="st-btn st-btn--ghost st-btn--icon"
            aria-label={`Rimuovi ${label.toLowerCase()}`}
            title="Rimuovi immagine"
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
            {isDataUrl ? 'Immagine caricata dal dispositivo' : 'Immagine da percorso o URL'}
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
        <div className="st-entry-order" role="group" aria-label={`Riordina voce ${index + 1}`}>
          <button
            type="button"
            className="st-icon-btn"
            disabled={index === 0}
            aria-label={`Sposta in alto voce ${index + 1} in ${sectionLabel}`}
            title="Sposta su"
            onClick={() => onMove(index, index - 1)}
          >
            <IconArrowUp size={13} />
          </button>
          <button
            type="button"
            className="st-icon-btn"
            disabled={index === total - 1}
            aria-label={`Sposta in basso voce ${index + 1} in ${sectionLabel}`}
            title="Sposta giù"
            onClick={() => onMove(index, index + 1)}
          >
            <IconArrowDown size={13} />
          </button>
        </div>

        <input
          type="text"
          className="st-input st-entry-text"
          value={entry.text ?? ''}
          placeholder="Testo della voce"
          aria-label={`Voce ${index + 1} di ${sectionLabel}`}
          onChange={(e) => onUpdate({ text: e.target.value })}
        />

        <div className="st-format-group" role="group" aria-label="Formattazione testo">
          <button
            type="button"
            className={`st-fmt-btn${bold ? ' is-active' : ''}`}
            aria-pressed={bold}
            aria-label="Grassetto"
            title="Grassetto"
            onClick={() => onUpdate({ format: toFormatString(!bold, italic) })}
          >
            <strong>G</strong>
          </button>
          <button
            type="button"
            className={`st-fmt-btn${italic ? ' is-active' : ''}`}
            aria-pressed={italic}
            aria-label="Corsivo"
            title="Corsivo"
            onClick={() => onUpdate({ format: toFormatString(bold, !italic) })}
          >
            <em>C</em>
          </button>
        </div>

        <button
          type="button"
          className={`st-icon-btn st-flag-trigger${hasFlag || flagOpen ? ' is-active' : ''}`}
          aria-expanded={flagOpen}
          aria-controls={`${rowId}-flag`}
          aria-label={hasFlag ? 'Modifica bandiera' : 'Aggiungi bandiera'}
          title={hasFlag ? 'Modifica bandiera' : 'Aggiungi bandiera'}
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
          aria-label={`Elimina voce ${index + 1} da ${sectionLabel}`}
          title="Elimina voce"
          onClick={onRemove}
        >
          <IconTrash size={14} />
        </button>
      </div>

      <div className="st-entry-meta">
        <label className="st-inline-field" htmlFor={`${rowId}-indent`}>
          <span className="st-inline-label">Rientro</span>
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
            <span className="st-inline-label">Stato</span>
            <select
              id={`${rowId}-status`}
              className="st-select st-select--compact"
              value={entry.status ?? ''}
              onChange={(e) => onUpdate({ status: e.target.value })}
            >
              {!hasEmptyStatusOption && <option value="">Nessuno</option>}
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
            Bandiera ({entry.flagHeight ?? 14} px)
          </span>
        )}
      </div>

      {flagOpen && (
        <div id={`${rowId}-flag`} className="st-flag-panel">
          <div className="st-flag-row">
            <label className="studio-sr-only" htmlFor={`${rowId}-flag-url`}>
              Indirizzo URL bandiera
            </label>
            <input
              id={`${rowId}-flag-url`}
              type="text"
              inputMode="url"
              className="st-input st-input--compact"
              value={isDataFlag ? '' : entry.flag || ''}
              placeholder={isDataFlag ? 'Bandiera caricata dal dispositivo' : 'URL immagine bandiera'}
              onChange={(e) => onUpdate({ flag: e.target.value })}
            />
            <FileUploadButton
              label="Carica"
              ariaLabel="Carica file bandiera"
              compact
              onFile={(dataUrl) => onUpdate({ flag: dataUrl })}
            />
            <label className="st-flag-height" htmlFor={`${rowId}-flag-h`}>
              <span>Altezza</span>
              <input
                id={`${rowId}-flag-h`}
                type="number"
                min={8}
                max={48}
                step={1}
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
                aria-label="Rimuovi bandiera"
                title="Rimuovi bandiera"
                onClick={() => onUpdate({ flag: '' })}
              >
                <IconClose size={13} />
              </button>
            )}
          </div>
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
  onAdd,
  onClear,
  onUpdateEntry,
  onMoveEntry,
  onRemoveEntry,
}) {
  return (
    <section className="st-section-block">
      <div className="st-section-head">
        <div className="st-section-title-group">
          <h3 className="st-section-title">{title}</h3>
          <span className="st-count" aria-label={`${entries.length} voci`}>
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
            <span>Aggiungi</span>
          </button>
          <button
            type="button"
            className="st-btn st-btn--ghost st-btn--compact"
            disabled={entries.length === 0}
            onClick={onClear}
          >
            Svuota
          </button>
        </div>
      </div>

      {entries.length === 0 ? (
        <div className="st-empty-section">
          <span>Nessuna voce inserita.</span>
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
  const headings = useMemo(() => battle.headings || {}, [battle.headings]);
  const details = battle.details || {};
  const sides = battle.sides || [{}, {}, {}];

  const updateField = (key, value) => {
    setBattle((prev) => ({
      ...prev,
      [key]: value,
    }));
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

  const handlePresetChange = (presetId) => {
    setSelectedPreset(presetId);
    if (!presetId || !createBattle) return;
    setBattle(createBattle(presetId));
  };

  const restoreGeneral = (key) => {
    const original = createBattle(selectedPreset || 'lutzen-1632');
    updateField(key, original[key]);
  };

  const restoreDetails = () => {
    const original = createBattle(selectedPreset || 'lutzen-1632');
    const keys = ['date', 'place', 'result', 'territorial'];
    setBattle((prev) => ({
      ...prev,
      summary: original.summary,
      headings: { ...prev.headings, ...Object.fromEntries(keys.map((key) => [key, original.headings[key]])) },
      details: { ...prev.details, ...Object.fromEntries(keys.map((key) => [key, original.details[key]])) },
    }));
  };

  const handleResetEmpty = () => {
    if (!createBattle) return;
    setSelectedPreset('');
    setActiveSide(0);
    setBattle(createBattle());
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
            Modello
          </label>
          <select
            id="battle-preset-select"
            className="st-select"
            value={selectedPreset}
            onChange={(e) => handlePresetChange(e.target.value)}
          >
            <option value="">Seleziona un conflitto preimpostato</option>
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
              title="Ricarica i dati originali del modello selezionato"
            >
              <IconReset size={14} />
              <span>Ricarica</span>
            </button>
          )}
          <button
            type="button"
            className="st-btn st-btn--ghost st-btn--compact"
            onClick={handleResetEmpty}
          >
            Scheda vuota
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="st-tabs" role="tablist" aria-label="Sezioni editor battaglia">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`battle-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`battle-panel-${tab.id}`}
            className={`st-tab${activeTab === tab.id ? ' is-active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Generale */}
      {activeTab === 'general' && (
        <div
          role="tabpanel"
          id="battle-panel-general"
          aria-labelledby="battle-tab-general"
          className="st-tabpanel"
        >
          <section className="st-group">
            <h2 className="st-group-title">Intestazione</h2>
            <div className="st-field-grid">
              <div className="st-field">
                <label className="st-label" htmlFor="battle-title">
                  Titolo della battaglia
                </label>
                <input
                  id="battle-title"
                  type="text"
                  className="st-input"
                  value={battle.title ?? ''}
                  placeholder="Es. Battaglia di Waterloo"
                  onChange={(e) => updateField('title', e.target.value)}
                />
                <button className="st-text-link" type="button" onClick={() => restoreGeneral('title')}>Ripristina titolo</button>
              </div>

              <div className="st-field">
                <label className="st-label" htmlFor="battle-subtitle">
                  Sottotitolo o conflitto
                </label>
                <input
                  id="battle-subtitle"
                  type="text"
                  className="st-input"
                  value={battle.subtitle ?? ''}
                  placeholder="Es. Parte della guerra della settima coalizione"
                  onChange={(e) => updateField('subtitle', e.target.value)}
                />
                <button className="st-text-link" type="button" onClick={() => restoreGeneral('subtitle')}>Ripristina sottotitolo</button>
              </div>
            </div>

            <div className="st-field">
              <label className="st-label" htmlFor="battle-summary">
                Nota o sommario
              </label>
              <textarea
                id="battle-summary"
                rows={3}
                className="st-textarea"
                value={battle.summary ?? ''}
                placeholder="Breve sintesi opzionale visualizzata nella scheda"
                onChange={(e) => updateField('summary', e.target.value)}
              />
            </div>
          </section>

          <section className="st-group">
            <h2 className="st-group-title">Immagine di copertina</h2>
            <ImageSourceField
              id="battle-cover-image"
              label="Immagine principale"
              value={battle.image ?? ''}
              placeholder="https://upload.wikimedia.org/..."
              previewAlt="Anteprima immagine di copertina"
              onChange={(val) => updateField('image', val)}
            />
            <div className="st-field">
              <label className="st-label" htmlFor="battle-caption">
                Didascalia immagine
              </label>
              <input
                id="battle-caption"
                type="text"
                className="st-input"
                value={battle.caption ?? ''}
                placeholder="Descrizione breve sotto l'immagine"
                onChange={(e) => updateField('caption', e.target.value)}
              />
              <button className="st-text-link" type="button" onClick={() => restoreGeneral('caption')}>Ripristina didascalia</button>
            </div>
          </section>

          <section className="st-group">
            <h2 className="st-group-title">Sezioni opzionali</h2>
            <div className="st-toggle-list">
              <ToggleRow
                id="battle-opt-units"
                label="Unità impiegate"
                description="Aggiunge la sezione unità per ciascuno schieramento"
                checked={battle.units}
                onChange={(val) => updateField('units', val)}
              />
              <ToggleRow
                id="battle-opt-territory"
                label="Modifiche territoriali"
                description="Mostra la riga dedicata ai cambiamenti territoriali nei dettagli"
                checked={battle.territory}
                onChange={(val) => updateField('territory', val)}
              />
              <ToggleRow
                id="battle-opt-civilian"
                label="Vittime civili"
                description="Abilita la sezione dedicata alle perdite civili nei dettagli"
                checked={battle.civilian}
                onChange={(val) => updateField('civilian', val)}
              />
              <ToggleRow
                id="battle-opt-third"
                label="Terzo schieramento"
                description="Estende le colonne degli schieramenti da due a tre fazioni"
                checked={battle.third}
                onChange={(val) => {
                  updateField('third', val);
                  if (!val && activeSide === 2) {
                    setActiveSide(0);
                  }
                }}
              />
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Dettagli */}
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

          <button type="button" className="st-btn st-btn--secondary" onClick={restoreDetails}>
            Ripristina riepilogo
          </button>

          {(!battle.territory || !battle.civilian) && (
            <p className="st-inline-note">
              Sezioni opzionali disattivate:{' '}
              {!battle.territory && (
                <button
                  type="button"
                  className="st-text-link"
                  onClick={() => updateField('territory', true)}
                >
                  attiva modifiche territoriali
                </button>
              )}
              {!battle.territory && !battle.civilian && ', '}
              {!battle.civilian && (
                <button
                  type="button"
                  className="st-text-link"
                  onClick={() => updateField('civilian', true)}
                >
                  attiva vittime civili
                </button>
              )}
              .
            </p>
          )}
        </div>
      )}

      {/* TAB 3: Schieramenti */}
      {activeTab === 'sides' && (
        <div
          role="tabpanel"
          id="battle-panel-sides"
          aria-labelledby="battle-tab-sides"
          className="st-tabpanel"
        >
          <div className="st-side-bar">
            <div className="st-segmented" role="tablist" aria-label="Seleziona fazione">
              {Array.from({ length: sideCount }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={effectiveSide === idx}
                  className={`st-seg-btn${effectiveSide === idx ? ' is-active' : ''}`}
                  onClick={() => setActiveSide(idx)}
                >
                  Fazione {idx + 1}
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
              <span>Terza fazione</span>
            </label>
          </div>

          {visibleSideSections.map((section) => {
            const list = currentSideData[section.key] || [];
            const displayLabel = headings[section.key] || section.label;
            const isCommanders = section.key === 'commanders';

            return (
              <EntrySection
                key={`${effectiveSide}-${section.key}`}
                title={displayLabel}
                entries={list}
                showStatus={isCommanders}
                leaderStatuses={leaderStatuses}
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
            );
          })}

          {!battle.units && (
            <p className="st-inline-note">
              Vuoi indicare i reparti coinvolti?{' '}
              <button
                type="button"
                className="st-text-link"
                onClick={() => updateField('units', true)}
              >
                Attiva la sezione unità impiegate
              </button>
              .
            </p>
          )}
        </div>
      )}

      {/* TAB 4: Mappa */}
      {activeTab === 'map' && (
        <div
          role="tabpanel"
          id="battle-panel-map"
          aria-labelledby="battle-tab-map"
          className="st-tabpanel"
        >
          <section className="st-group">
            <h2 className="st-group-title">Mappa di localizzazione</h2>
            <div className="st-toggle-list">
              <ToggleRow
                id="battle-map-visible"
                label="Mostra mappa nell'infobox"
                description="Inserisce la carta geografica con eventuale segnaposto"
                checked={mapState.visible}
                onChange={(val) => updateMap({ visible: val })}
              />
            </div>

            <div className={`st-map-fields${!mapState.visible ? ' is-muted' : ''}`}>
              <ImageSourceField
                id="battle-map-src"
                label="Immagine della mappa"
                value={mapState.src ?? ''}
                placeholder="https://upload.wikimedia.org/..."
                previewAlt="Anteprima mappa di localizzazione"
                onChange={(val) => updateMap({ src: val })}
              />

              <div className="st-field">
                <label className="st-label" htmlFor="battle-map-caption">
                  Didascalia mappa
                </label>
                <input
                  id="battle-map-caption"
                  type="text"
                  className="st-input"
                  value={mapState.caption ?? ''}
                  placeholder="Es. Posizione della battaglia in Europa"
                  onChange={(e) => updateMap({ caption: e.target.value })}
                />
              </div>
            </div>
          </section>

          <section className="st-group">
            <div className="st-group-head-row">
              <h2 className="st-group-title">Marcatore e coordinate</h2>
              <button
                type="button"
                className="st-btn st-btn--ghost st-btn--compact"
                onClick={() => updateMap({ x: 50, y: 50 })}
              >
                <IconMapPin size={14} />
                <span>Centra</span>
              </button>
            </div>

            <div className="st-toggle-list">
              <ToggleRow
                id="battle-map-marker"
                label="Mostra marcatore"
                description="Posiziona il punto della battaglia sulle coordinate indicate"
                checked={mapState.marker}
                onChange={(val) => updateMap({ marker: val })}
              />
            </div>

            <div className={`st-coords-grid${!mapState.marker ? ' is-muted' : ''}`}>
              <div className="st-coord-control">
                <div className="st-coord-head">
                  <label className="st-label" htmlFor="battle-map-x">
                    Orizzontale (X)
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
                  aria-label="Posizione orizzontale marcatore"
                  value={Number(mapState.x ?? 50)}
                  onChange={(e) => updateMap({ x: parseFloat(e.target.value) })}
                />
              </div>

              <div className="st-coord-control">
                <div className="st-coord-head">
                  <label className="st-label" htmlFor="battle-map-y">
                    Verticale (Y)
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
                  aria-label="Posizione verticale marcatore"
                  value={Number(mapState.y ?? 50)}
                  onChange={(e) => updateMap({ y: parseFloat(e.target.value) })}
                />
              </div>
            </div>

            <p className="st-inline-note">
              Quando la mappa e il marcatore sono attivi, puoi anche trascinare il segnaposto direttamente nell&apos;anteprima.
            </p>
          </section>
        </div>
      )}

      {/* TAB 5: Intestazioni */}
      {activeTab === 'headings' && (
        <div
          role="tabpanel"
          id="battle-panel-headings"
          aria-labelledby="battle-tab-headings"
          className="st-tabpanel"
        >
          <section className="st-group">
            <div className="st-group-head-row">
              <h2 className="st-group-title">Etichette delle sezioni</h2>
              <button
                type="button"
                className="st-btn st-btn--secondary st-btn--compact"
                onClick={resetAllHeadings}
              >
                <IconReset size={14} />
                <span>Ripristina predefinite</span>
              </button>
            </div>

            <div className="st-headings-grid">
              {headingKeys.map((key) => {
                const defaultVal = defaultHeadings[key] ?? '';
                const currentVal = headings[key] ?? '';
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
                          Ripristina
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
