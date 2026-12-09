import test from 'node:test';
import assert from 'node:assert/strict';
import {applyClosetCommand,readCloset} from '../preview/src/features/rewards/closet-model.ts';
import {closetExpressions,closetColors} from '../preview/src/features/rewards/closet-catalog.ts';
test('closet preserves original prices and prevents invalid spends or duplicate purchases',()=>{
 assert.equal(closetExpressions.length,35);assert.equal(closetColors.length,6);
 const start={settings:{other:true},coins:100,unlockedExpressions:[],unlockedColors:['classic'],tasks:[{id:'other'}]};
 const a=applyClosetCommand(start,{kind:'buy-expression',id:'sub_maths'}).snapshot;
 assert.equal(a.coins,50);assert.equal(a.closetPreviewPose,'sub_maths');assert.deepEqual(a.unlockedExpressions,['sub_maths']);assert.deepEqual(a.tasks,start.tasks);
 assert.ok(applyClosetCommand(a,{kind:'buy-expression',id:'sub_maths'}).error);
 assert.ok(applyClosetCommand(a,{kind:'buy-color',id:'forest'}).error);
 assert.ok(applyClosetCommand(a,{kind:'equip-color',id:'forest'}).error);
 assert.ok(applyClosetCommand(a,{kind:'preview-expression',id:'plant'}).error);
 const b=applyClosetCommand(start,{kind:'buy-color',id:'forest'}).snapshot;assert.equal(b.coins,40);assert.equal(b.equippedColor,'forest');
 const c=applyClosetCommand(b,{kind:'equip-color',id:'classic'}).snapshot;assert.equal(c.coins,40);assert.equal(c.equippedColor,'classic');
 assert.equal(start.coins,100);assert.equal(readCloset({settings:{}}).coins,0);assert.equal(readCloset({...start,coins:-1}),null);
});
