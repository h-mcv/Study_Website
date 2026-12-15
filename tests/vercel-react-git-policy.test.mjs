import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {vercelGitBuildPolicy,hostedHeaders,isParityPreviewBranch,isHostedPreviewBranch} from '../scripts/vercel-react-git-policy.mjs';
const preview={SITE_VARIANT:'lc',VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'migration/parity-first'};
const approved={SITE_VARIANT:'lc',VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',STUDY_REACT_RELEASE_MODE:'approved',STUDY_REACT_RELEASE_APPROVAL:'reviewed-react-cutover',STUDY_REACT_PRODUCTION_PUBLIC_KEY:'sb_publishable_fixture_other'};
test('normal Git deployment remains fail-closed until production release is explicitly approved',()=>{
 for(const variant of ['lc','jc','hub']){
  assert.deepEqual(vercelGitBuildPolicy({...preview,SITE_VARIANT:variant}),{kind:'preview',variant});
  assert.deepEqual(vercelGitBuildPolicy({...approved,SITE_VARIANT:variant,STUDY_REACT_PRODUCTION_PUBLIC_KEY:variant==='hub'?'':approved.STUDY_REACT_PRODUCTION_PUBLIC_KEY}),{kind:'production',variant});
 }
 for(const change of [{VERCEL_ENV:'production'},{VERCEL_GIT_COMMIT_REF:'main'},{STUDY_REACT_PRODUCTION_PUBLIC_KEY:'sb_publishable_leak'},{STUDY_REACT_RELEASE_APPROVAL:'reviewed-react-cutover'},{SITE_VARIANT:undefined}])assert.throws(()=>vercelGitBuildPolicy({...preview,...change}));
 for(const change of [{STUDY_REACT_RELEASE_APPROVAL:undefined},{STUDY_REACT_RELEASE_MODE:'synthetic'},{VERCEL_GIT_COMMIT_REF:'migration/parity-first'},{VERCEL_ENV:'preview'},{VITE_STUDY_STAGING_PUBLIC_KEY:'sb_publishable_staging'},{STUDY_REACT_PRODUCTION_PUBLIC_KEY:'sb_publishable_synthetic_candidate'}])assert.throws(()=>vercelGitBuildPolicy({...approved,...change}));
});
test('faithful recovery is a parity-only preview branch and cannot use production credentials',()=>{
 const recovery={...preview,VERCEL_GIT_COMMIT_REF:'migration/stage-one-faithful-recovery'};
 for(const variant of ['lc','jc','hub'])assert.deepEqual(vercelGitBuildPolicy({...recovery,SITE_VARIANT:variant}),{kind:'preview',variant});
 assert.equal(isParityPreviewBranch(recovery.VERCEL_GIT_COMMIT_REF),true);
 assert.equal(isParityPreviewBranch('chatgpt/react-hosted-staging'),false);
 assert.equal(isHostedPreviewBranch('chatgpt/react-hosted-staging'),true);
 for(const ref of ['main','migration/stage-one-faithful-recovery-other','migration/parallel-mobile'])assert.equal(isHostedPreviewBranch(ref),false);
 for(const change of [{VERCEL_ENV:'production'},{STUDY_REACT_PRODUCTION_PUBLIC_KEY:'sb_publishable_leak'},{STUDY_REACT_RELEASE_MODE:'approved'},{STUDY_REACT_RELEASE_APPROVAL:'reviewed-react-cutover'},{STUDY_REACT_RELEASE_BUILD:'1'},{STUDY_REACT_PRODUCTION_CANDIDATE:'1'},{VERCEL_GIT_COMMIT_REF:'main'}])assert.throws(()=>vercelGitBuildPolicy({...recovery,...change}));
 assert.throws(()=>vercelGitBuildPolicy({...approved,VERCEL_GIT_COMMIT_REF:recovery.VERCEL_GIT_COMMIT_REF}));
});
test('checked-in Git routing preserves canonical SEO, private noindex and worker cache safety',async()=>{
 const root=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
 assert.equal(root.buildCommand,'node scripts/build-vercel-react.mjs');assert.equal(root.outputDirectory,'dist-hosted');assert.equal(root.cleanUrls,true);
 assert.deepEqual(root.headers,hostedHeaders());
 const regex=new RegExp(root.headers[0].missing[0].value);
 for(const host of ['studylc.vercel.app','studyjc.vercel.app','speedystudy.vercel.app'])assert.equal(regex.test(host),true);
 for(const host of ['studylc-preview.vercel.app','studyjc-sigma.vercel.app','studylc.vercel.app.example.test','localhost'])assert.equal(regex.test(host),false);
 assert.ok(root.headers.some(row=>row.source==='/flashcards'&&row.headers[0].value==='noindex, nofollow'));
 assert.ok(root.headers.some(row=>row.source==='/mobile/'&&row.headers[0].value==='noindex, nofollow'));
 assert.ok(root.headers.some(row=>row.source==='/mobile/sw.js'&&row.headers[0].value==='no-cache'));
 assert.ok(!root.headers.some(row=>row.source==='/scientific-calculator'&&row.headers[0].key==='X-Robots-Tag'));
});
