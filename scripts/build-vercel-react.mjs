// Vercel Git entrypoint: previews remain isolated; only the reviewed main
// production configuration can publish the native React release package.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {vercelGitBuildPolicy,stageHostedRelease} from './vercel-react-git-policy.mjs';
const selected=vercelGitBuildPolicy(process.env),root=fileURLToPath(new URL('../',import.meta.url));
const run=file=>execFileSync(process.execPath,[path.join(root,'scripts',file)],{cwd:root,env:process.env,stdio:'inherit'});
if(selected.kind==='preview')run('build-hosted-react-staging.mjs');
else{
 run('build-react-production-package.mjs');
 await stageHostedRelease(path.join(root,'dist-react-production',selected.variant),path.join(root,'dist-react-prebuilt',selected.variant),path.join(root,'dist-hosted'),process.env);
 console.log('Prepared approved React Git build for '+selected.variant+'. Vercel controls deployment and alias assignment.');
}
