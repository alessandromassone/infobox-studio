import { useRef, useState } from 'react';
import ExportControls from './ExportControls.jsx';
import { IconEdit, IconEye } from './Icons.jsx';
import './studio.css';

export default function Workspace({ title, subtitle, editor, preview, exportName }) {
  const exportRef = useRef(null);
  const [mobilePane, setMobilePane] = useState('editor');

  return (
    <div className="studio-workspace">
      <div className="studio-mobile-bar" role="tablist" aria-label="Vista area di lavoro">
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
          <span>Modifica</span>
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
          <span>Anteprima</span>
        </button>
      </div>

      <div className="studio-split">
        <section
          id="studio-panel-editor"
          aria-labelledby="studio-workspace-title"
          className={`studio-editor${mobilePane !== 'editor' ? ' is-hidden-mobile' : ''}`}
        >
          <header className="studio-editor-head">
            <h1 id="studio-workspace-title" className="studio-editor-title">
              {title}
            </h1>
            {subtitle && <p className="studio-editor-subtitle">{subtitle}</p>}
          </header>

          <div className="studio-editor-body">{editor}</div>
        </section>

        <aside
          id="studio-panel-preview"
          aria-label="Anteprima infobox in tempo reale"
          className={`studio-preview-pane${mobilePane !== 'preview' ? ' is-hidden-mobile' : ''}`}
        >
          <div className="studio-preview-toolbar">
            <h2 className="studio-preview-heading">Anteprima</h2>
            <div className="studio-export-slot">
              <ExportControls targetRef={exportRef} name={exportName} />
            </div>
          </div>

          <div className="studio-stage">
            <div className="studio-stage-canvas">
              <div ref={exportRef} className="studio-export-frame">
                {preview}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
