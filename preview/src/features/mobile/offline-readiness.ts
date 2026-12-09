const statusMessage='STUDY_MOBILE_SHELL_STATUS';
type MobileBrand='lc'|'jc';

export type ShellProbeResult='complete'|'incomplete'|'unsupported';
type WorkerMessenger=Pick<ServiceWorker,'postMessage'>;
type CacheReader=Pick<CacheStorage,'keys'|'match'>;

/** Ask the controlling worker, not a waiting registration, to inspect its exact
 * cache generation. A timeout is not proof of readiness; v1 workers predate
 * this protocol and receive a separate conservative read-only cache check.
 */
export function requestShellStatus(worker:WorkerMessenger,timeoutMs=1500):Promise<ShellProbeResult>{
 if(typeof MessageChannel!=='function')return Promise.resolve('unsupported');
 return new Promise(resolve=>{
  const channel=new MessageChannel();
  let finished=false;
  const finish=(result:ShellProbeResult)=>{
   if(finished)return;
   finished=true;
   clearTimeout(timeout);
   channel.port1.close();
   resolve(result);
  };
  const timeout=setTimeout(()=>finish('unsupported'),timeoutMs);
  channel.port1.onmessage=event=>{
   const data:unknown=event.data;
   if(typeof data==='object'&&data!==null&&'type' in data&&data.type===statusMessage
    &&'complete' in data&&typeof data.complete==='boolean')finish(data.complete?'complete':'incomplete');
  };
  channel.port1.onmessageerror=()=>finish('unsupported');
  try{worker.postMessage({type:statusMessage},[channel.port2]);}
  catch{channel.port2.close();finish('unsupported');}
 });
}

/** v1 deleted older brand caches on activation. Only a single matching cache
 * with the expected preview manifest, React document and all its entry
 * JS/CSS references is acceptable as a backwards-compatible shell proof.
 * Never open a new cache, inspect study data, or substitute another brand.
 */
export async function inspectLegacyPreviewShell(storage:CacheReader,origin:string,variant:MobileBrand):Promise<boolean>{
 try{
  const names=(await storage.keys()).filter(name=>name.startsWith('studylc-react-mobile-'+variant+'-'));
  if(names.length!==1)return false;
  const cacheName=names[0]!;
  const read=(path:string)=>storage.match(new URL(path,origin).href,{cacheName});
  const [document,manifest,icon192,icon512]=await Promise.all([
   read('/mobile/'),read('/mobile/manifest.json'),read('/mobile/icon-192.png'),read('/mobile/icon-512.png')
  ]);
  if(!document?.ok||!manifest?.ok||!icon192?.ok||!icon512?.ok)return false;
  const html=await document.text();
  if(!/<html\b[^>]*\bdata-surface\s*=\s*["']mobile["']/i.test(html))return false;
  const identity=await manifest.json();
  if(identity?.id!=='/mobile/react-preview'||identity?.short_name!==(variant==='lc'?'StudyLC':'StudyJC')
   ||identity?.start_url!=='/mobile/'||identity?.scope!=='/mobile/')return false;
  const assets=[...new Set([...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["'](\/assets\/[A-Za-z0-9._-]+\.(?:js|css))["']/gi)].map(match=>match[1]!))];
  if(!assets.some(path=>path.endsWith('.js')))return false;
  return (await Promise.all(assets.map(read))).every(response=>response?.ok);
 }catch{return false;}
}
