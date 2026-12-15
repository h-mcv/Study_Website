import {cp,rm} from 'node:fs/promises';
import {releasePolicy} from './react-production-package-policy.mjs';
import {stageVercelOutput} from './react-vercel-output.mjs';
import {releaseCatalogue} from './react-release-seo.mjs';
import sites from '../config/site-variants.json' with {type:'json'};

export function isParityPreviewBranch(ref){
 return ref==='migration/parity-first'||ref==='migration/stage-one-faithful-recovery';
}
export function isHostedPreviewBranch(ref){
 return isParityPreviewBranch(ref)||ref==='chatgpt/react-hosted-staging';
}

export function vercelGitBuildPolicy(env){
 if(!Object.hasOwn(sites,env.SITE_VARIANT??''))throw Error('Explicit Vercel site variant required.');
 if(env.VERCEL_ENV==='preview'&&isHostedPreviewBranch(env.VERCEL_GIT_COMMIT_REF)){
  if(env.STUDY_REACT_PRODUCTION_PUBLIC_KEY||env.STUDY_REACT_RELEASE_APPROVAL||env.STUDY_REACT_RELEASE_MODE||env.STUDY_REACT_RELEASE_BUILD==='1'||env.STUDY_REACT_PRODUCTION_CANDIDATE==='1')throw Error('Preview cannot inherit release credentials or approval.');
  return {kind:'preview',variant:env.SITE_VARIANT};
 }
 if(env.VERCEL_ENV==='production'&&env.VERCEL_GIT_COMMIT_REF==='main'&&env.STUDY_REACT_RELEASE_MODE==='approved'){
  const approved=releasePolicy(env);
  return {kind:'production',variant:approved.variant};
 }
 throw Error('React Git build requires an isolated preview branch or explicitly reviewed main production release.');
}

/** Root Vercel configuration is shared by the three Git projects. Public
 * metadata remains noindex in every preview HTML and on every noncanonical host.
 * Actual per-variant output has no files for excluded routes. */
export function hostedHeaders(){
 const hosts=Object.values(sites).map(site=>new URL(site.origin).hostname.replaceAll('.','\\.'));
 const privatePaths=new Set([...releaseCatalogue('lc').privateRoutes.keys(),...releaseCatalogue('jc').privateRoutes.keys()]);
 const noindex=[{key:'X-Robots-Tag',value:'noindex, nofollow'}];
 return [
  {source:'/(.*)',missing:[{type:'host',value:'^(?:'+hosts.join('|')+')$'}],headers:noindex},
  ...[...privatePaths].flatMap(route=>route.endsWith('/')?[route,route.slice(0,-1)]:[route,route+'/']).map(source=>({source,headers:noindex})),
  ...['/sw.js','/mobile/sw.js'].map(source=>({source,headers:[{key:'Cache-Control',value:'no-cache'}]}))
 ];
}
/** Reuse the validated Build Output API static tree. No internal reports or
 * synthetic indexable metadata enter the Git hosting output directory. */
export async function stageHostedRelease(packageDir,prebuiltDir,destination,env){
 const staged=await stageVercelOutput(packageDir,prebuiltDir,env);
 await rm(destination,{recursive:true,force:true});
 await cp(staged.output+'/static',destination,{recursive:true});
 return staged;
}
