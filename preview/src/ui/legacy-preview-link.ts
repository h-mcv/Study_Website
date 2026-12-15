/** A link to the original site is useful only on an isolated preview host.
 * On the canonical site it leads to the React app itself and cannot be a fallback.
 * Do not derive a cross-brand or non-HTTPS destination from the current host. */
export function legacyPreviewLink(target:string,origin?:string):string|null{
 if(!origin)return null;
 try{
  const url=new URL(target),current=new URL(origin);
  if(url.protocol!=='https:'||url.username||url.password||url.origin===current.origin)return null;
  if(!['https://studylc.vercel.app','https://studyjc.vercel.app','https://speedystudy.vercel.app'].includes(url.origin))return null;
  // A different canonical brand is not a legacy fallback.
  if(['https://studylc.vercel.app','https://studyjc.vercel.app','https://speedystudy.vercel.app','https://h-mcv.github.io'].includes(current.origin))return null;
  return url.href;
 }catch{return null;}
}
export function browserLegacyPreviewLink(target:string){
 return legacyPreviewLink(target,typeof window==='undefined'?undefined:window.location.origin);
}
