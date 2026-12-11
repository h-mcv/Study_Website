import test from 'node:test';
import assert from 'node:assert/strict';
import {releasePolicy,productionMetadata,productionRobots,productionLlms} from '../scripts/react-production-package-policy.mjs';
const base={SITE_VARIANT:'lc',STUDY_REACT_RELEASE_MODE:'synthetic',STUDY_REACT_PRODUCTION_PUBLIC_KEY:'sb_publishable_synthetic_candidate'};
test('release packages require explicit reviewed mode and deny staging/preview deployment configuration',()=>{
 assert.equal(releasePolicy(base).mode,'synthetic');assert.throws(()=>releasePolicy({...base,STUDY_REACT_RELEASE_MODE:undefined}));
 assert.throws(()=>releasePolicy({...base,VITE_STUDY_STAGING_PUBLIC_KEY:'sb_publishable_staging'}));
 assert.throws(()=>releasePolicy({...base,STUDY_REACT_RELEASE_MODE:'approved'}));
 const approved={...base,STUDY_REACT_RELEASE_MODE:'approved',VERCEL_ENV:'production',VERCEL_GIT_COMMIT_REF:'main',STUDY_REACT_RELEASE_APPROVAL:'reviewed-react-cutover',STUDY_REACT_PRODUCTION_PUBLIC_KEY:'sb_publishable_fixture_other'};
 assert.equal(releasePolicy(approved).mode,'approved');assert.throws(()=>releasePolicy({...approved,VERCEL_ENV:'preview'}));assert.throws(()=>releasePolicy({...approved,STUDY_REACT_PRODUCTION_PUBLIC_KEY:base.STUDY_REACT_PRODUCTION_PUBLIC_KEY}));
 assert.throws(()=>releasePolicy({...base,SITE_VARIANT:'hub'}));assert.equal(releasePolicy({SITE_VARIANT:'hub',STUDY_REACT_RELEASE_MODE:'synthetic'}).origin,'https://speedystudy.vercel.app');
});
test('public indexing requires correct canonical React document; private documents remain noindex',()=>{
 const origin='https://studylc.vercel.app',html='<html><head><meta name="robots" content="noindex, nofollow"><link rel="canonical" href="'+origin+'/flashcards"><script type="module" src="/assets/app.js"></script></head></html>';
 assert.match(productionMetadata(html,true,origin,'/flashcards'),/index, follow, max-image-preview/);
 assert.equal(productionMetadata(html,false,origin,'/flashcards'),html);
 assert.throws(()=>productionMetadata(html,true,'https://studyjc.vercel.app','/flashcards'));
 assert.throws(()=>productionMetadata(html.replace('/assets/app.js','/index.html'),true,origin,'/flashcards'));
 assert.match(productionRobots(origin),/User-agent: GPTBot\nDisallow: \//);
 assert.match(productionRobots(origin),/Sitemap: https:\/\/studylc.vercel.app\/sitemap.xml/);
 assert.match(productionLlms({variant:'hub'}),/https:\/\/studyjc.vercel.app/);
});
