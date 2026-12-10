import test from 'node:test';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {firstPartyScriptPath} from '../scripts/react-script-audit.ts';
test('only actual first-party JavaScript module paths enter the migration audit',()=>{
 const root=resolve('synthetic-repo');
 for(const path of ['study-prep/paper-field-geometry.mjs','preview/src/old.js','preview/src/old.jsx','engine.cjs'])assert.equal(firstPartyScriptPath(root,resolve(root,path)),path);
 for(const id of [resolve(root,'preview/src/main.tsx'),resolve(root,'node_modules/react/index.js'),resolve(root,'../other.js'),'\0virtual.js','https://example.test/remote.js','virtual.js'])assert.equal(firstPartyScriptPath(root,id),null);
 assert.equal(firstPartyScriptPath(root,resolve(root,'old.js')+'?import'),'old.js');
});
