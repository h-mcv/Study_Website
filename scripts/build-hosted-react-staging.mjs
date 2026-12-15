import { execFileSync } from 'node:child_process';
import { cp, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {isHostedPreviewBranch,isParityPreviewBranch,vercelGitBuildPolicy} from './vercel-react-git-policy.mjs';

if(process.env.VERCEL_ENV!=='preview'||!isHostedPreviewBranch(process.env.VERCEL_GIT_COMMIT_REF)){
 throw new Error('React hosted staging is restricted to the dedicated Vercel preview branch. Do not promote or deploy this branch to production.');
}
// Validate again for direct invocation, including inherited release credentials.
vercelGitBuildPolicy(process.env);
if(isParityPreviewBranch(process.env.VERCEL_GIT_COMMIT_REF))process.env.STUDY_PARITY_SHELL='1';
const variant=process.env.SITE_VARIANT;
if(!['lc','jc','hub'].includes(variant))throw new Error('Set SITE_VARIANT explicitly for this preview project.');
const root=fileURLToPath(new URL('../',import.meta.url));
const dest=path.join(root,'dist-hosted');
await rm(dest,{recursive:true,force:true});
if(variant==='hub'){
 // The preview hub now uses the native React chooser, not legacy hub.html.
 execFileSync(process.execPath,[path.join(root,'node_modules/vite/bin/vite.js'),'build','--outDir',dest],{cwd:root,env:{...process.env,STUDY_DESIGN_PREVIEW:'0',VITE_STUDY_STAGING_PUBLIC_KEY:''},stdio:'inherit'});
 await writeFile(path.join(dest,'robots.txt'),'User-agent: *\nDisallow: /\n');
}else{
 execFileSync(process.execPath,[path.join(root,'scripts/build-react-staging.mjs')],{cwd:root,env:{...process.env,VITE_STUDY_STAGING_PUBLIC_KEY:process.env.VITE_STUDY_STAGING_PUBLIC_KEY||''},stdio:'inherit'});
 await cp(path.join(root,'dist-staging',variant),dest,{recursive:true});
 // Vercel reads routing from the root configuration. Do not serve its internal config.
 await rm(path.join(dest,'vercel.json'),{force:true});
}
console.log('Hosted preview package: '+variant);
