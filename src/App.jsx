import { BrowserRouter as Router, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import BiographyBuilder from './infoboxes/biography/BiographyBuilder';
import ElectionBuilder from './infoboxes/election/ElectionBuilder';
import BattleBuilder from './infoboxes/battle/BattleBuilder.jsx';
import './studio/studio.css';

const NAV_ITEMS = [
  { to: '/biography', label: 'Biografia', matchRoot: true },
  { to: '/election', label: 'Elezione', matchRoot: false },
  { to: '/battle', label: 'Battaglia', matchRoot: false },
];

function StudioShell() {
  const { pathname } = useLocation();

  return (
    <div className="studio-app">
      <a href="#studio-main" className="studio-skip-link">
        Vai al contenuto principale
      </a>

      <header className="studio-header">
        <div className="studio-header-inner">
          <NavLink to="/" className="studio-brand" aria-label="Infobox Studio, pagina iniziale">
            <span className="studio-brand-mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <rect x="2" y="2.5" width="16" height="15" rx="2" stroke="currentColor" strokeWidth="1.6" />
                <path d="M2 7h16M8.5 7v10.5" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </span>
            <span className="studio-brand-name">Infobox Studio</span>
          </NavLink>

          <nav className="studio-nav" aria-label="Tipologie di infobox">
            {NAV_ITEMS.map((item) => {
              const isCurrent =
                pathname === item.to || (item.matchRoot && pathname === '/');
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
          <Route path="/" element={<BiographyBuilder />} />
          <Route path="/biography" element={<BiographyBuilder />} />
          <Route path="/election" element={<ElectionBuilder />} />
          <Route path="/battle" element={<BattleBuilder />} />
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
