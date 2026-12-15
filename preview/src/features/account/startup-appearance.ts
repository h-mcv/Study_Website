import {accountColourTokens,type AccountAppearance} from './account-appearance';

// Non-authoritative, device-local paint hint. No account IDs, tokens, study data
// or other profile information may be saved or read through this cache.
const key=(variant:string)=>'study-appearance-v1:'+variant;
const validColor=(value:unknown):value is string=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
export function readStartupAppearance(variant:string):AccountAppearance|null{
 try{
  const value=JSON.parse(window.localStorage.getItem(key(variant))??'null');
  if(!value||!['light','dark','color'].includes(value.theme))return null;
  return {theme:value.theme,sidebarMode:['hover','collapsed','expanded'].includes(value.sidebarMode)?value.sidebarMode:'hover',accent:validColor(value.accent)?value.accent:'#E93D82',mascotFilter:'none'};
 }catch{return null;}
}
export function writeStartupAppearance(variant:string,appearance:AccountAppearance){
 const background=appearance.theme==='dark'?'#151521':appearance.theme==='color'?accountColourTokens(appearance.accent)['--legacy-theme-bg']:'#f5f5fb';
 const root=document.documentElement;
 root.style.backgroundColor=background;
 root.style.colorScheme=appearance.theme==='dark'?'dark':'light';
 root.style.color=appearance.theme==='dark'?'#f5f4fb':'#222238';
 try{
  window.localStorage.setItem(key(variant),JSON.stringify({theme:appearance.theme,sidebarMode:appearance.sidebarMode,accent:appearance.accent,background}));
 }catch{/* Storage may be disabled; navigation still keeps the mounted shell. */}
}
