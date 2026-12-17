import { useState } from 'react';

interface TelemetryHeaderProps {
  onPitch: () => void;
}

const links = [
  { href: '#builds', index: '01', label: 'BUILDS' },
  { href: '#pipeline', index: '02', label: 'PIPELINE' },
  { href: '#team', index: '03', label: 'TEAM' },
  { href: '#repos', index: '04', label: 'REPOS' },
];

export default function TelemetryHeader({ onPitch }: TelemetryHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <a className="brand-lockup" href="#top" aria-label="SCORPIOUS 2.0 home" onClick={closeMenu}>
          <img className="brand-mark" src="/brand/mark.svg" alt="" width="28" height="28" />
          <span>SCORPIOUS_2.0</span>
        </a>

        <div className="header-system" aria-hidden="true">
          <span className="status-dot" /> SYSTEM ONLINE // BLR-IN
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
            <a key={link.href} href={link.href} onClick={closeMenu}><span className="nav-index">[{link.index}]</span> {link.label}</a>
          ))}
          <button className="button button--small nav-pitch" type="button" onClick={() => { closeMenu(); onPitch(); }}>
            PITCH <span aria-hidden="true">↗</span>
          </button>
        </nav>
      </header>
    </>
  );
}
