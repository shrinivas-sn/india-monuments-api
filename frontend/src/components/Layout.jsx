import React from 'react';
import { NavLink } from 'react-router-dom';
import identity from '../content/identity.json';
import { ATTRIBUTION, NAV_LINKS, SITE_NAME, SITE_TAGLINE } from '../content/site';

export default function Layout({ children }) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="site-header">
        <div className="container header-inner">
          <NavLink to="/" className="brand-link">
            <span className="brand-mark" aria-hidden="true">
              ASI
            </span>
            <span className="brand-text">
              <strong>{SITE_NAME}</strong>
              <small>{SITE_TAGLINE}</small>
            </span>
          </NavLink>

          <nav className="primary-nav" aria-label="Main navigation">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main id="main-content" className="container main-content">
        {children}
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <p className="footer-nav-heading">{SITE_NAME}</p>
            <p>{ATTRIBUTION}</p>
            <p>
              Built by{' '}
              <a href={identity.person.url} target="_blank" rel="noopener noreferrer">
                {identity.person.name}
              </a>{' '}
              · <NavLink to="/about#contact">About &amp; Contact</NavLink>
            </p>
            <p className="mono">
              Keyless REST · CORS * · 100 req / 15 min / IP ·{' '}
              <a href="/openapi.json">openapi.json</a> · <a href="/llms.txt">llms.txt</a>
            </p>
          </div>

          <div>
            <p className="footer-nav-heading">Navigation</p>
            <ul className="footer-nav-list">
              {NAV_LINKS.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to}>{item.label}</NavLink>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
