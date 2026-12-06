import { useState } from 'react';
import { site, studySites, variant, type Surface } from './site';

export function App({ surface }: { surface: Surface }) {
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const mobile = surface === 'mobile';
  const hub = variant === 'hub';
  const livePath = mobile ? '/mobile/' : '/';

  return (
    <div className="preview-shell" data-theme={theme}>
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="preview-header">
        <a className="brand" href="/">{site.brand}</a>
        <label className="theme-control">
          Appearance
          <select
            value={theme}
            onChange={(event) => {
              const value = event.currentTarget.value;
              if (value === 'light' || value === 'dark' || value === 'system') setTheme(value);
            }}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
      </header>
      {!hub && (
        <nav className="preview-nav" aria-label="Preview">
          <a href="/" aria-current={!mobile ? 'page' : undefined}>Web</a>
          <a href="/mobile/" aria-current={mobile ? 'page' : undefined}>Mobile</a>
        </nav>
      )}
      <main className="preview-content" id="content" tabIndex={-1}>
        <h1>{site.brand}{mobile ? ' Mobile' : ''} Preview</h1>
        <p>Use the live site to access your study tools and saved work.</p>
        <div className="preview-actions">
          {hub ? studySites.map(({ brand, origin }) => (
            <a key={brand} href={origin + '/'}>Open {brand}</a>
          )) : (
            <a href={site.origin + livePath}>Open {site.brand}{mobile ? ' Mobile' : ''}</a>
          )}
        </div>
      </main>
    </div>
  );
}
