import { useState } from 'react';

interface TelemetryHeaderProps {
  onPitch: () => void;
}

const links = [
  { href: '#builds', label: '// BUILDS' },
  { href: '#pipeline', label: '// PIPELINE' },
  { href: '#lead-project', label: '// LEAD_A_PROJECT' },
  { href: '#instagram', label: '// INSTAGRAM' },
];

export default function TelemetryHeader({ onPitch }: TelemetryHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <a className="brand-lockup" href="#top" aria-label="SCORPIOUS 2.0 home" onClick={closeMenu}>
          <svg className="brand-mark" viewBox="0 0 36 36" aria-hidden="true">
            <circle cx="18" cy="18" r="13" />
            <path d="M18 2v32M2 18h32M8 8l20 20M28 8 8 28" />
            <circle cx="18" cy="18" r="4" />
          </svg>
          <span className="brand-wordmark">SCORPIOUS<span>_2.0</span></span>
        </a>

        <div className="header-system" aria-hidden="true">
          <span className="status-dot" /> OPEN STUDENT ENGINEERING COLLECTIVE
        </div>

        <button
          className="menu-toggle"
          type="button"
          aria-expanded={menuOpen}
          aria-controls="site-navigation"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
        </button>

        <nav id="site-navigation" className={`site-nav${menuOpen ? ' is-open' : ''}`} aria-label="Main navigation">
          {links.map((link) => (
            <a key={link.href} href={link.href} onClick={closeMenu}>{link.label}</a>
          ))}
          <button className="button button--small button--primary nav-pitch" type="button" onClick={() => { closeMenu(); onPitch(); }}>
            PITCH &amp; LEAD <span aria-hidden="true">↗</span>
          </button>
        </nav>
      </header>
    </>
  );
}
