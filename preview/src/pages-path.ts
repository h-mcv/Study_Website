/** Nonempty only in the separately compiled GitHub Pages guest build.
 * Canonical Vercel URLs and account-origin policies remain unchanged. */
declare const __STUDY_PAGES_BASE__:string;
export const pagesBase=typeof __STUDY_PAGES_BASE__==='undefined'?'':__STUDY_PAGES_BASE__;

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
