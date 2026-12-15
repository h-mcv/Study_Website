/** Nonempty only in the explicitly compiled GitHub Pages deployment. */
declare const __STUDY_PAGES_BASE__:string;
export const pagesBase=typeof __STUDY_PAGES_BASE__==='undefined'?'':__STUDY_PAGES_BASE__;
export const pagesOrigin='https://h-mcv.github.io';
export const pagesProjectBase='/Study_Website/';
export function isPagesProductionLocation(origin:string,pathname:string,base:string){
 return base===pagesProjectBase&&origin===pagesOrigin&&pathname.startsWith(pagesProjectBase);
}
export const pagesLive=typeof window!=='undefined'&&isPagesProductionLocation(window.location.origin,window.location.pathname,pagesBase);
// Local browser tests still exercise the disposable demo, never a real account.
export const pagesDemo=!!pagesBase&&!pagesLive;

export function pagesHref<T>(href:T):T{
 if(!pagesBase||typeof href!=='string'||!href.startsWith('/')||href.startsWith('//')||href.startsWith(pagesBase))return href;
 return (pagesBase.slice(0,-1)+href) as T;
}

export function localPath(path:string):string{
 if(!pagesBase)return path;
 if(path===pagesBase.slice(0,-1))return '/';
 if(!path.startsWith(pagesBase))return path;
 return ('/'+path.slice(pagesBase.length)).replace(/\/index\.html$/,'/').replace(/\.html$/,'');
}
