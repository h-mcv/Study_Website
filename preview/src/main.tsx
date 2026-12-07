import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './ErrorBoundary';
import { variant } from './site';
import './styles.css';

const mount = document.getElementById('app');
if (!mount) throw new Error('Missing preview mount.');
const requestedSurface = document.documentElement.dataset.surface;
const surface = requestedSurface === 'mobile' && variant !== 'hub' ? 'mobile' : 'web';
const matrix = document.documentElement.dataset.page === 'matrix' && variant !== 'hub';

createRoot(mount).render(
  <StrictMode>
    <ErrorBoundary><App surface={surface} matrix={matrix} /></ErrorBoundary>
  </StrictMode>
);
