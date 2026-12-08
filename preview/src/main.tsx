import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ErrorBoundary } from './ErrorBoundary';
import { variant } from './site';
import { isWorkspaceRoute } from './workspace-routes';
import { isPreviewTool } from './tools';
import './styles.css';

const mount = document.getElementById('app');
if (!mount) throw new Error('Missing preview mount.');
const requestedSurface = document.documentElement.dataset.surface;
const surface = requestedSurface === 'mobile' && variant !== 'hub' ? 'mobile' : 'web';
const requestedTool = document.documentElement.dataset.page;
const tool = variant !== 'hub' && isPreviewTool(requestedTool) ? requestedTool : null;
const workspace=variant!=='hub'&&isWorkspaceRoute(requestedTool)?requestedTool:null;

createRoot(mount).render(
  <StrictMode>
    <ErrorBoundary><App surface={surface} tool={tool} workspace={workspace} /></ErrorBoundary>
  </StrictMode>
);
