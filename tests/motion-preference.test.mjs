import assert from 'node:assert/strict';
import test from 'node:test';

const stored=new Map(),watchers=[];
let reduced=false;
globalThis.document={documentElement:{dataset:{}}};
globalThis.window={
 localStorage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value),removeItem:key=>stored.delete(key)},
 matchMedia:()=>({get matches(){return reduced;},addEventListener:(_,listener)=>watchers.push(listener)}),
 addEventListener:(_,listener)=>watchers.push(listener)
};
const motion=await import('../preview/src/motion/preference.ts');

test('animations start at normal, and the choice is remembered on the device only',()=>{
 motion.startMotionPreference();
 assert.equal(motion.motionLevel(),'normal');
 assert.equal(document.documentElement.dataset.motion,'on');
 motion.setMotionChoice('none');
 assert.equal(document.documentElement.dataset.motion,'off');
 assert.deepEqual([...stored],[['study-motion-v1','off']]);
 motion.setMotionChoice('fancy');
 assert.equal(document.documentElement.dataset.motionLevel,'fancy');
 assert.equal(motion.fancyEnabled(),true);
 motion.setMotionChoice('normal');
 assert.equal(motion.fancyEnabled(),false);
 assert.equal(stored.size,0);
});

test('the device reduce-motion setting always wins over the choice',()=>{
 motion.setMotionChoice('fancy');
 reduced=true;watchers.forEach(watcher=>watcher({key:'unrelated'}));
 assert.equal(motion.motionChoice(),'fancy');
 assert.equal(motion.motionLevel(),'none');
 assert.equal(motion.fancyEnabled(),false);
 assert.equal(document.documentElement.dataset.motion,'off');
 reduced=false;
});

test('a choice made in another tab, or by the earlier on/off switch, is picked up',()=>{
 stored.set('study-motion-v1','off');watchers.forEach(watcher=>watcher({key:'study-motion-v1'}));
 assert.equal(motion.motionChoice(),'none');
 assert.equal(document.documentElement.dataset.motionLevel,'none');
});
