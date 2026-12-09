import { execFileSync } from 'node:child_process';
import { cp, rm, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='chatgpt/react-hosted-staging'){
 throw new Error('React hosted staging is restricted to the dedicated Vercel preview branch. Do not promote or deploy this branch to production.');
}
const variant=process.env.SITE_VARIANT;
if(!['lc','jc','hub'].includes(variant))throw new Error('Set SITE_VARIANT explicitly for this preview project.');
const root=fileURLToPath(new URL('../',import.meta.url));
const dest=path.join(root,'dist-hosted');
await rm(dest,{recursive:true,force:true});
if(variant==='hub'){
 // The hub is not part of the LC/JC React cutover.
 await mkdir(dest,{recursive:true});
 await cp(path.join(root,'hub.html'),path.join(dest,'index.html'));
 await writeFile(path.join(dest,'robots.txt'),'User-agent: *\nDisallow: /\n');
}else{
 execFileSync(process.execPath,[path.join(root,'scripts/build-react-staging.mjs')],{cwd:root,env:{...process.env,VITE_STUDY_STAGING_PUBLIC_KEY:process.env.VITE_STUDY_STAGING_PUBLIC_KEY||''},stdio:'inherit'});
 await cp(path.join(root,'dist-staging',variant),dest,{recursive:true});
 // Vercel reads routing from the root configuration. Do not serve its internal config.
 await rm(path.join(dest,'vercel.json'),{force:true});
}
console.log('Hosted preview package: '+variant);
