import test from 'node:test';
import assert from 'node:assert/strict';
import {appendDiveHistory,changeDiveSetting,diveRecords,diveStats,readDiveSettings} from '../preview/src/features/games/krillion-model.ts';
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
