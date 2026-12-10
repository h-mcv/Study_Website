import test from 'node:test';
import assert from 'node:assert/strict';
import {appendDiveHistory,changeDiveSetting,changeDivePresentation,readDivePresentation,appendDiveFeedback,diveDepthZone,changeDiveBuddy,readDiveBuddy,resumablePracticeRun,diveRecords,diveStats,readDiveSettings} from '../preview/src/features/games/krillion-model.ts';
const record=(date,score,mode='daily')=>({date,dayNumber:1,mode,score,results:Array.from({length:7},()=>({score:0}))});
test('native history preserves legacy records and does not replace existing entries',()=>{
 const original={'2026-12-07':record('2026-12-07',300),unknown:{future:true}};
 const next=appendDiveHistory(original,'2026-12-08',record('2026-12-08',500));
 assert.deepEqual(next.unknown,original.unknown);
 assert.deepEqual(next['2026-12-07'],original['2026-12-07']);
 assert.equal(appendDiveHistory(next,'2026-12-08',record('2026-12-08',700)),next);
 const practice=appendDiveHistory(next,'practice-id',record('2026-12-09',700,'practice'));
 assert.deepEqual(diveStats(diveRecords(practice),'2026-12-09'),{played:2,streak:2,bestStreak:2,best:500,average:400});
 assert.equal(diveStats(diveRecords(practice),'2026-12-10').streak,0);
 assert.throws(()=>appendDiveHistory([], 'x',record('2026-12-09',100,'practice')));
 assert.throws(()=>appendDiveHistory(null,'bad-date',record('2026-12-09',100)));
});
test('settings preserve unrelated visual preferences and reject malformed history',()=>{
 const existing={muted:true,buddy:'rare',corrections:true,extra:{version:2}};
 const updated=changeDiveSetting(existing,'corrections',false);
 assert.deepEqual(updated,{...existing,corrections:false});
 assert.deepEqual(readDiveSettings(updated),{corrections:false,clearRejected:false,shareLink:true});
 assert.throws(()=>changeDiveSetting('bad','shareLink',false));
 assert.deepEqual(diveRecords({'bad':record('2026-02-31',100),'other':record('2026-12-09',900,'practice')}),[]);
});

test('practice recovery validates the existing run record and does not choose completed or previous-day dives',()=>{
 const today='2026-12-09';
 const runs={a:{id:'a',mode:'practice',date:today,created:1,completed:false},b:{id:'b',mode:'practice',date:today,created:2,completed:false},c:{id:'c',mode:'practice',date:today,created:3,completed:true},d:{id:'d',mode:'daily',date:today,created:4,completed:false},e:{id:'e',mode:'practice',date:'2026-12-08',created:5,completed:false}};
 assert.equal(resumablePracticeRun(null,runs,today),'b');
 assert.equal(resumablePracticeRun({runId:'a',mode:'practice',date:today},runs,today),'a');
 assert.equal(resumablePracticeRun({runId:'c',mode:'practice',date:today},runs,today),'b');
 assert.equal(resumablePracticeRun(null,runs,'2026-12-10'),null);
 assert.equal(resumablePracticeRun(null,[],today),null);
});
test('buddy selection respects legacy streak unlocks and preserves settings',()=>{
 const original={buddy:'rare',muted:true,extra:{version:2}};
 assert.equal(readDiveBuddy(original,13),'krill');
 assert.equal(readDiveBuddy(original,14),'rare');
 assert.throws(()=>changeDiveBuddy(original,'evil',44));
 assert.deepEqual(changeDiveBuddy(original,'evil',45),{...original,buddy:'evil'});
 assert.throws(()=>changeDiveBuddy([],'krill',0));
});

test('presentation settings and local feedback retain original keys and bounds',()=>{
 const old={buddy:'rare',corrections:false,extra:{keep:true}};
 const next=changeDivePresentation(old,'lowPower',true);
 assert.deepEqual(next,{...old,lowPower:true});
 assert.deepEqual(readDivePresentation(next),{muted:false,lowPower:true,colorblind:false});
 assert.throws(()=>changeDivePresentation(old,'unknown',true));
 assert.throws(()=>changeDivePresentation([], 'muted',true));
 const feedback=[{date:'2026-12-08',kind:'rating',text:'4',future:true}];
 assert.deepEqual(appendDiveFeedback(feedback,'suggestion','  More prompts  ','2026-12-09'),[...feedback,{date:'2026-12-09',kind:'suggestion',text:'More prompts'}]);
 assert.throws(()=>appendDiveFeedback({},'rating','5','2026-12-09'));
 assert.throws(()=>appendDiveFeedback(null,'rating','6','2026-12-09'));
 assert.deepEqual(diveDepthZone(700),{depth:7000,zone:'Hadal zone'});
 assert.deepEqual(diveDepthZone(NaN),{depth:0,zone:'Sunlight zone'});
});
