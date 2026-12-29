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

test('animations are on until switched off, and the choice is remembered on the device only',()=>{
 motion.startMotionPreference();
 assert.equal(motion.motionEnabled(),true);
 assert.equal(document.documentElement.dataset.motion,'on');
 motion.setMotionChoice(false);
 assert.equal(document.documentElement.dataset.motion,'off');
 assert.deepEqual([...stored],[['study-motion-v1','off']]);
 motion.setMotionChoice(true);
 assert.equal(stored.size,0);
});

test('the device reduce-motion setting always wins over the switch',()=>{
 reduced=true;watchers.forEach(watcher=>watcher({key:'unrelated'}));
 assert.equal(motion.motionChoice(),true);
 assert.equal(motion.motionEnabled(),false);
 assert.equal(document.documentElement.dataset.motion,'off');
 reduced=false;
});

test('a choice made in another tab is picked up',()=>{
 stored.set('study-motion-v1','off');watchers.forEach(watcher=>watcher({key:'study-motion-v1'}));
 assert.equal(motion.motionEnabled(),false);
 assert.equal(document.documentElement.dataset.motion,'off');
});
