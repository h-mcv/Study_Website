import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAccountConfig } from '../preview/src/data/account-config.ts';
const base={variant:'lc',origin:'https://studylc.vercel.app',stagingKey:undefined,productionKey:'sb_publishable_fixture',productionCandidate:true};
test('explicit candidate reuses only the canonical brand and original production auth storage',()=>{
 const config=resolveAccountConfig(base);
 assert.equal(config.mode,'production');
 assert.equal(config.storageKey,'sb-rlwfxvnwekkyfslxltus-auth-token');
 assert.equal(config.projectUrl,'https://rlwfxvnwekkyfslxltus.supabase.co');
 for(const patch of [{origin:'https://preview.vercel.app'},{origin:'https://studyjc.vercel.app'},{variant:'hub'},{stagingKey:'sb_publishable_staging'},{productionKey:'sb_secret_fixture'},{productionKey:undefined},{productionCandidate:false}])assert.equal(resolveAccountConfig({...base,...patch}),null);
 assert.equal(resolveAccountConfig({...base,variant:'jc',origin:'https://studyjc.vercel.app'}).mode,'production');
});
test('staging remains isolated from every canonical production origin',()=>{
 const input={...base,origin:'https://preview.vercel.app',productionCandidate:false,productionKey:undefined,stagingKey:'sb_publishable_staging'};
 assert.equal(resolveAccountConfig(input).storageKey,'studylc-react-staging-lc');
 assert.equal(resolveAccountConfig(input).projectUrl,'https://qsvttqhjbrxoqynwvqwt.supabase.co');
 for(const origin of ['https://studylc.vercel.app','https://studyjc.vercel.app','https://speedystudy.vercel.app'])assert.equal(resolveAccountConfig({...input,origin}),null);
 assert.equal(resolveAccountConfig({...input,stagingKey:'sb_secret_fixture'}),null);
});

test('only the compiled LC Pages project path can connect production accounts',()=>{
 const input={...base,origin:'https://h-mcv.github.io',pathname:'/Study_Website/flashcards/',pagesBase:'/Study_Website/'};
 assert.equal(resolveAccountConfig(input).mode,'production');
 for(const patch of [{pagesBase:''},{pathname:'/other-project/'},{origin:'https://evil.github.io'},{variant:'jc'},{productionCandidate:false},{stagingKey:'sb_publishable_staging'}])assert.equal(resolveAccountConfig({...input,...patch}),null);
});
