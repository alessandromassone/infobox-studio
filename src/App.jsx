import { BrowserRouter as Router, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import BiographyBuilder from './infoboxes/biography/BiographyBuilder';
import ElectionBuilder from './infoboxes/election/ElectionBuilder';
import BattleBuilder from './infoboxes/battle/BattleBuilder.jsx';
import Projects from './studio/Projects.jsx';
import SharedLibrary, { OpenSharedDraft } from './studio/SharedLibrary.jsx';
import ImportDraft from './studio/ImportDraft.jsx';
import './studio/studio.css';

const NAV_ITEMS = [
  { to: '/biography', label: 'Biography', matchRoot: true },
  { to: '/election', label: 'Election', matchRoot: false },
  { to: '/battle', label: 'Battle', matchRoot: false },
  { to: '/projects', label: 'Projects', matchRoot: false },
];

function StudioShell() {
  const { pathname, search, hash } = useLocation();
  const editorKey = pathname + search;

  return (
    <div className="studio-app">
      <a href="#studio-main" className="studio-skip-link">
        Skip to main content
      </a>

      <header className="studio-header">
        <div className="studio-header-inner">
          <NavLink to="/" className="studio-brand" aria-label="Infobox Studio, home">
            <span className="studio-brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <rect x="2" y="2.5" width="16" height="15" rx="2" stroke="currentColor" strokeWidth="1.6" />
                <path d="M2 7h16M8.5 7v10.5" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </span>
            <span className="studio-brand-name">Infobox Studio</span>
          </NavLink>

          <nav className="studio-nav" aria-label="Infobox types">
            {NAV_ITEMS.map((item) => {
              const isCurrent =
                pathname === item.to || pathname.startsWith(`${item.to}/`) || (item.matchRoot && pathname === '/') ||
                (item.to === '/projects' && (pathname === '/shared' || pathname.startsWith('/shared/')));
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={`studio-nav-link${isCurrent ? ' is-active' : ''}`}
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  {item.label}
                </NavLink>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="studio-main" className="studio-main">
        <Routes>
          <Route path="/" element={<BiographyBuilder key={editorKey} />} />
          <Route path="/biography/:projectId?" element={<BiographyBuilder key={editorKey} />} />
          <Route path="/election/:projectId?" element={<ElectionBuilder key={editorKey} />} />
          <Route path="/battle/:projectId?" element={<BattleBuilder key={editorKey} />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/shared" element={<SharedLibrary />} />
          <Route path="/shared/:id" element={<OpenSharedDraft key={pathname} />} />
          <Route path="/import" element={<ImportDraft key={hash} token={hash.slice(1)} />} />
          <Route path="*" element={<Navigate to="/biography" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function App() {
  return (
    <Router>
      <StudioShell />
    </Router>
  );
}

export default App;
