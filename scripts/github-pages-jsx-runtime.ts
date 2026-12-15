// Pages-only JSX runtime adapter. Keep JSX link props and Vite asset URLs in
// the same project subdirectory; external URLs, hashes and downloads are unchanged.
// Vite aliases the second import to the actual installed React runtime.
import {jsx as render,jsxs as renderMany,Fragment} from 'study-pages-original-runtime';
import {pagesHref} from '../preview/src/pages-path';
function localProps(type:unknown,props:Record<string,unknown>|null){
 if(typeof type!=='string'||!props)return props;
 let next=props;
 for(const key of ['href','src','action','poster'] as const){
  const value=props[key],url=pagesHref(value);
  if(url!==value){if(next===props)next={...props};next[key]=url;}
 }
 return next;
}
export {Fragment};
export function jsx(type:unknown,props:Record<string,unknown>|null,key?:unknown){return render(type,localProps(type,props),key);}
export function jsxs(type:unknown,props:Record<string,unknown>|null,key?:unknown){return renderMany(type,localProps(type,props),key);}
