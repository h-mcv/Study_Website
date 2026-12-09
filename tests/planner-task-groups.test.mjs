import assert from 'node:assert/strict';
import test from 'node:test';
import {groupPlannerTasks} from '../preview/src/features/planner/planner-task-groups.ts';
import {readPlannerData} from '../preview/src/features/planner/backup-planner.ts';
test('tasks use legacy deadline groups, include undated work, and do not duplicate completed items',()=>{
 const today='2026-12-09',data=readPlannerData({settings:{},tasks:[
  {id:'late',title:'Late',due:'2026-12-08'},{id:'now',title:'Today',due:today},{id:'week',title:'Within seven',due:'2026-12-16'},
  {id:'later',title:'Later',due:'2026-12-17'},{id:'undated',title:'No date'},{id:'done',title:'Done',due:'2026-12-01',done:true}
 ]});
 assert.deepEqual(groupPlannerTasks(data.tasks,today).map(g=>g.tasks.map(t=>t.id)),[['late'],['now'],['week'],['later'],['undated'],['done']]);
});
