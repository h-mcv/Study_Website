import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from '../src/ErrorBoundary';
import { designPreview, site } from '../src/site';

const DesignPlayground = lazy(async () => ({
  default: (await import('./react-ui/DesignPlayground')).DesignPlayground
}));
const mount = document.getElementById('app');
if (!mount) throw new Error('Missing design playground mount.');

createRoot(mount).render(
  <StrictMode>
    <ErrorBoundary>
      {designPreview ? <Suspense fallback={<p role="status">Loading the design system…</p>}>
        <DesignPlayground brand={site.brand} />
      </Suspense> : <main><h1>Design system unavailable</h1><a href="/">Return to the study preview</a></main>}
    </ErrorBoundary>
  </StrictMode>
);
