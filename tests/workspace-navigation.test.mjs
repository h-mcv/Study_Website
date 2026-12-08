import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCoreLocation,coreWorkspace,coreTitle} from '../preview/src/workspace-navigation.ts';
test('core navigation is restricted to known workspace and brand routes',()=>{
 assert.deepEqual(resolveCoreLocation('/','lc'),{workspace:null});
 assert.deepEqual(resolveCoreLocation('/classes','jc'),{workspace:'classes'});
 assert.deepEqual(resolveCoreLocation('/cao-planner','lc'),{workspace:'cao-planner'});
 assert.equal(resolveCoreLocation('/cao-planner','jc'),null);
 for(const path of ['/mobile/','/tools','/games','/past-papers','/tools/matrix-calculator','/classes?anything','/unknown','//classes'])assert.equal(resolveCoreLocation(path,'lc'),null);
 assert.equal(resolveCoreLocation('/classes','hub'),null);
 assert.equal(coreWorkspace('account-preview','jc'),true);
 assert.deepEqual(resolveCoreLocation('/maths-helper','lc'),{workspace:'maths-helper'});
 assert.deepEqual(resolveCoreLocation('/maths-helper','jc'),{workspace:'maths-helper'});
 assert.equal(resolveCoreLocation('/maths-helper','hub'),null);
 assert.deepEqual(resolveCoreLocation('/sparky','lc'),{workspace:'sparky'});
 assert.deepEqual(resolveCoreLocation('/sparky','jc'),{workspace:'sparky'});
 assert.equal(resolveCoreLocation('/sparky','hub'),null);
 assert.equal(coreTitle('classes','StudyJC'),'Classes | StudyJC Preview');
});
