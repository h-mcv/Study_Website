import { useState } from 'react';
import { FlashcardStudy } from './features/flashcards/FlashcardStudy';
import { MatrixCalculator } from './features/tools/MatrixCalculator';
import { site, studySites, variant, type Surface } from './site';

export function App({ surface, matrix }: { surface: Surface; matrix: boolean }) {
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
          <a href="/" aria-current={!mobile && !matrix ? 'page' : undefined}>Web</a>
          <a href="/mobile/" aria-current={mobile ? 'page' : undefined}>Mobile</a>
          <a href="/tools/matrix-calculator" aria-current={matrix ? 'page' : undefined}>Matrix calculator</a>
        </nav>
      )}
      <main className="preview-content" id="content" tabIndex={-1}>
        {matrix ? <MatrixCalculator /> : (
          <>
            <h1>{site.brand}{mobile ? ' Mobile' : ''} Preview</h1>
            <div className="preview-actions">
              {hub ? studySites.map(({ brand, origin }) => (
                <a key={brand} href={origin + '/'}>Open {brand}</a>
              )) : (
                <a href={site.origin + livePath}>Open {site.brand}{mobile ? ' Mobile' : ''}</a>
              )}
            </div>
            {!hub && <FlashcardStudy />}
          </>
        )}
      </main>
    </div>
  );
}
