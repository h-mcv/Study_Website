export type HelloState={authStatus:'loading'|'signed_in'|'signed_out'|'unavailable';unreadCount:number|null;theme:'light'|'dark'|null};
type ParsedMessage={type:'ready'}|{type:'state';state:HelloState};
export const HELLO_ORIGIN = 'https://hello-private-connections.lovable.app';
export const STUDYLC_ORIGIN = 'https://studylc.vercel.app';
export const HELLO_URL = `${HELLO_ORIGIN}/app/chat?embed=true`;
export const SANDBOX = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads';
export const UNKNOWN:Readonly<HelloState> = Object.freeze({authStatus:'unavailable', unreadCount:null, theme:null});
const auth = new Set<unknown>(['loading','signed_in','signed_out','unavailable']);
const record = (x:unknown):x is Record<string,unknown> => x !== null && typeof x === 'object' && !Array.isArray(x);
const exact = (x:unknown, keys:readonly string[]):x is Record<string,unknown> => record(x) && Object.keys(x).length === keys.length && keys.every(k => Object.hasOwn(x,k));
export function parseMessage(event:MessageEvent, frameWindow:Window|null):ParsedMessage|null {
  if (!frameWindow || event.origin !== HELLO_ORIGIN || event.source !== frameWindow || event.ports?.length) return null;
  const m:unknown = event.data;
  if (!record(m) || m.protocol !== 'hello.embed' || m.version !== 1) return null;
  if (m.type === 'hello:ready' && exact(m,['protocol','version','type'])) return {type:'ready'};
  if (m.type !== 'hello:state' || !exact(m,['protocol','version','type','data'])) return null;
  const d = m.data;
  if (!exact(d,['authStatus','unreadCount','theme']) || !auth.has(d.authStatus) || !(d.unreadCount === null || (typeof d.unreadCount==='number' && Number.isSafeInteger(d.unreadCount) && d.unreadCount >= 0)) || (d.theme!==null && d.theme!=='light' && d.theme!=='dark')) return null;
  return {type:'state', state:{authStatus:d.authStatus as HelloState['authStatus'],unreadCount:d.unreadCount as HelloState['unreadCount'],theme:d.theme as HelloState['theme']}};
}
export function attachHello(iframe:HTMLIFrameElement, onState:(state:HelloState)=>void, {onConnection = () => {}, host = window}:{onConnection?:(connected:boolean)=>void;host?:Window} = {}) {
  if (host.location.origin !== STUDYLC_ORIGIN) throw new Error('Hello embed requires the exact StudyLC production origin.');
  let timer:number|null = null, attempts = 0, disposed = false;
  const stop = () => { if (timer !== null) host.clearInterval(timer); timer = null; };
  const connect = () => { if (!disposed) iframe.contentWindow?.postMessage({protocol:'hello.embed',version:1,type:'hello:connect'}, HELLO_ORIGIN); };
  const reset = () => { onState({...UNKNOWN}); onConnection(false); };
  const retry = () => {
    if (disposed) return;
    stop(); attempts = 1; connect();
    timer = host.setInterval(() => { if (attempts >= 30) {stop(); return;} attempts++; connect(); },1000);
  };
  const load = () => {reset(); retry();};
  const receive = (event:MessageEvent) => {
    if (disposed) return;
    const result = parseMessage(event,iframe.contentWindow);
    if (!result) return;
    if (result.type === 'ready') {retry(); return;}
    stop(); onState(result.state); onConnection(true);
    // Hello emits this sentinel when its bridge disconnects; don't keep stale badges.
    if (result.state.authStatus === 'unavailable' && result.state.theme === null && result.state.unreadCount === null) onConnection(false);
  };
  const hide = () => {stop(); reset();};
  const show = (e:PageTransitionEvent) => {if (e.persisted) load();};
  host.addEventListener('message',receive); host.addEventListener('pagehide',hide); host.addEventListener('pageshow',show);
  iframe.addEventListener('load',load); load();
  return { reconnect:load, dispose(){ if(disposed) return; disposed=true; stop(); host.removeEventListener('message',receive); host.removeEventListener('pagehide',hide); host.removeEventListener('pageshow',show); iframe.removeEventListener('load',load); reset(); } };
}
