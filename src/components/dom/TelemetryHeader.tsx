import { useState } from 'react';
import { BrandLockup } from './BrandLogo';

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
          <BrandLockup />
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
