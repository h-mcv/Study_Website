// Package only. The actual deployment must be a separately approved release.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {releasePolicy} from './react-production-package-policy.mjs';
import {stageVercelOutput} from './react-vercel-output.mjs';
const policy=releasePolicy(process.env),root=fileURLToPath(new URL('../',import.meta.url));
execFileSync(process.execPath,[path.join(root,'scripts/build-react-production-package.mjs')],{cwd:root,env:process.env,stdio:'inherit'});
const result=await stageVercelOutput(path.join(root,'dist-react-production',policy.variant),path.join(root,'dist-react-prebuilt',policy.variant),process.env);
console.log('Prepared '+policy.brand+' '+policy.mode+' Vercel output ('+result.pages+' exact page routes). No deployment performed.');
