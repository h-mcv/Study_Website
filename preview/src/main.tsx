import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App,accountConfig } from './App';
import { StandaloneOpenKrillion } from './features/games/StandaloneOpenKrillion';
import { ReferencePage } from './features/exam-prep/ReferencePage';
import {readSpotifyReturn,clearSpotifyReturn} from './data/spotify-auth';
import { ErrorBoundary } from './ErrorBoundary';
import { variant } from './site';
import { isWorkspaceRoute } from './workspace-routes';
import { isPreviewTool, toolAvailable } from './tools';
import './styles.css';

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

createRoot(mount).render(
  <StrictMode>
    <ErrorBoundary>{document.documentElement.dataset.game==='openkrillion'&&variant!=='hub'?<StandaloneOpenKrillion noticeConfig={accountConfig}/>:document.documentElement.dataset.reference==='true'&&variant!=='hub'?<ReferencePage noticeConfig={accountConfig}/>:<App surface={surface} tool={tool} workspace={workspace} spotifyReturn={spotifyReturn}/>}</ErrorBoundary>
  </StrictMode>
);
