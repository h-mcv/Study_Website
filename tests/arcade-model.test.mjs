import test from 'node:test';
import assert from 'node:assert/strict';
import {startFlap,flap,stepFlap,buildBricks,startBreakout,stepBreakout} from '../preview/src/features/games/arcade-model.ts';
test('flap spawns a pipe, resets velocity, scores a passed pipe and stops at collision',()=>{
 const state=startFlap(),first=stepFlap(state,()=>.5);
 assert.equal(first.pipes.length,1);assert.equal(first.pipes[0].x,397.3);
 assert.equal(flap({...first,v:10}).v,-8);
 const scored=stepFlap({...state,untilPipe:5,pipes:[{x:21,gapY:150,passed:false}]},()=>.5);
 assert.equal(scored.score,1);
 assert.equal(stepFlap({...state,y:506,v:2},()=>.5).status,'lost');
 const collision=stepFlap({...state,y:70,v:0,untilPipe:5,pipes:[{x:85,gapY:150,passed:false}]});
 assert.equal(collision.status,'lost');
 assert.equal(stepFlap(collision),collision);
});
test('breakout level layouts, paddle bounce and life handling',()=>{
 assert.equal(buildBricks(1).length,45);
 assert.ok(buildBricks(2).some(b=>b.hp===2));
 assert.ok(buildBricks(3,()=>0).every(b=>b.type==='explosive'));
 assert.ok(buildBricks(4,()=>0).every(b=>b.type==='powerup'));
 const start=startBreakout();
 const bounced=stepBreakout({...start,balls:[{x:220,y:534,vx:0,vy:4}]},220);
 assert.ok(bounced.balls[0].vy<0);
 const missed=stepBreakout({...start,balls:[{x:10,y:566,vx:0,vy:4}]},220);
 assert.equal(missed.lives,2);assert.equal(missed.balls.length,1);
 const lost=stepBreakout({...start,lives:1,balls:[{x:10,y:566,vx:0,vy:4}]},220);
 assert.equal(lost.status,'lost');assert.equal(stepBreakout(lost,220),lost);
});
test('breakout removes hit bricks and advances on clearing a level',()=>{
 const start=startBreakout(),brick=start.bricks[0];
 const next=stepBreakout({...start,bricks:[brick],balls:[{x:brick.x+brick.w/2,y:brick.y+brick.h+7,vx:0,vy:-3.2}]},220,()=>.5);
 assert.equal(next.level,2);assert.equal(next.score,10);assert.ok(next.bricks.length);
 assert.equal(start.bricks[0].hp,1);
});
