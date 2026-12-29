import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { App,accountConfig } from './App';

import {readSpotifyReturn,clearSpotifyReturn} from './data/spotify-auth';
import { ErrorBoundary } from './ErrorBoundary';
import { variant } from './site';
import { isWorkspaceRoute } from './workspace-routes';
import { isPreviewTool, toolAvailable } from './tools';
import './styles.css';
import './motion/motion.css';
import {installMotion} from './motion/engine';
import {startDesignPreference} from './designs/preference';
import './designs/designs.css';
import './designs/line/line.css';
import './designs/paper/paper.css';
import './designs/summit/summit.css';
const StandaloneOpenKrillion=lazy(()=>import('./features/games/StandaloneOpenKrillion').then(module=>({default:module.StandaloneOpenKrillion})));
const ReferencePage=lazy(()=>import('./features/exam-prep/ReferencePage').then(module=>({default:module.ReferencePage})));

const mount = document.getElementById('app');
if (!mount) throw new Error('Missing preview mount.');
const requestedSurface = document.documentElement.dataset.surface;
const surface = requestedSurface === 'mobile' && variant !== 'hub' ? 'mobile' : 'web';
const requestedTool = document.documentElement.dataset.page;
const tool = variant !== 'hub' && isPreviewTool(requestedTool) && toolAvailable(requestedTool,variant) ? requestedTool : null;
const workspace=variant!=='hub'&&isWorkspaceRoute(requestedTool)?requestedTool:null;

// Capture the provider return in memory and remove the authorization code from
// the address bar before mounting the account or making provider requests.
let spotifyReturn=readSpotifyReturn(window.location.href);
if(spotifyReturn){try{window.history.replaceState(null,'',clearSpotifyReturn(window.location.href));}catch{spotifyReturn=null;}}

installMotion();
startDesignPreference();

createRoot(mount).render(
  <StrictMode>
    <ErrorBoundary>{document.documentElement.dataset.game==='openkrillion'&&variant!=='hub'?<Suspense fallback={<p role="status">Loading game…</p>}><StandaloneOpenKrillion noticeConfig={accountConfig}/></Suspense>:document.documentElement.dataset.reference==='true'&&variant!=='hub'?<Suspense fallback={<p role="status">Loading reference…</p>}><ReferencePage noticeConfig={accountConfig}/></Suspense>:<App surface={surface} tool={tool} workspace={workspace} spotifyReturn={spotifyReturn}/>}</ErrorBoundary>
  </StrictMode>
);
