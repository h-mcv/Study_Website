import assert from 'node:assert/strict';
import test from 'node:test';
import { beginCardSwipe, continueCardSwipe, finishCardSwipe } from '../preview/src/features/mobile/swipe-gesture.ts';

const point=(x,y,identifier=1)=>({x,y,identifier});
const start=point(100,100);
test('mobile horizontal swipes move in the expected direction',()=>{
 assert.equal(finishCardSwipe(start,point(40,105),0,1),'next');
 assert.equal(finishCardSwipe(start,point(170,105),0,1),'previous');
 assert.equal(finishCardSwipe(start,point(80,100),0,1),null);
 assert.equal(finishCardSwipe(start,point(30,165),0,1),null);
});
test('controls, vertical scrolling, and multi-touch cannot navigate cards',()=>{
 assert.equal(beginCardSwipe(start,1,true),null);
 assert.equal(beginCardSwipe(start,2,false),null);
 assert.equal(beginCardSwipe(start,1,false),start);
 assert.equal(continueCardSwipe(start,point(102,140),1),null);
 assert.equal(continueCardSwipe(start,point(80,102),2),null);
 assert.equal(continueCardSwipe(start,point(80,102,2),1),null);
 assert.equal(continueCardSwipe(start,point(80,102),1),start);
 assert.equal(finishCardSwipe(null,point(20,100),0,1),null);
 assert.equal(finishCardSwipe(start,point(20,100,2),0,1),null);
 assert.equal(finishCardSwipe(start,point(20,100),1,1),null);
 assert.equal(finishCardSwipe(start,point(20,100),0,2),null);
});
test('nonfinite coordinates are rejected',()=>{
 assert.equal(beginCardSwipe(point(Infinity,100),1,false),null);
 assert.equal(continueCardSwipe(start,point(NaN,100),1),null);
 assert.equal(finishCardSwipe(start,point(Infinity,100),0,1),null);
});
