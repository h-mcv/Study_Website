import { completeTask, watchReminders } from "./watch-actions.ts";
import { subjectDetail } from "./subjects.ts";
function assert(v:unknown){if(!v)throw Error("Assertion failed");}
Deno.test("task completion is exact, idempotent and preserves unrelated data",()=>{
 const s={subjects:[{id:"s",name:"Maths"}],tasks:[{id:"a",subjectId:"s",type:"homework",done:false,title:"A"},{id:"b",subjectId:"s",type:"test",done:false}],reminders:[{id:"old"}],other:{keep:true}};
 const r=completeTask(s,"a","s")!;assert(r.changed&&JSON.stringify(r.state.tasks).includes('"done":true'));assert(r.state.reminders===s.reminders&&r.state.other===s.other);assert(!s.tasks[0].done);assert(completeTask(r.state,"a","s")?.changed===false);assert(!completeTask(s,"b","s"));assert(!completeTask(s,"a","other"));
 assert(!completeTask({...s,tasks:[...s.tasks,s.tasks[0]]},"a","s"));
 assert(!completeTask({...s,examTasks:[{milestones:[{taskId:"a"}]}]},"a","s"));
});
Deno.test("reminders are independent, dated, and validate times",()=>{
 const r=watchReminders({tasks:[{id:"a",due:"2026-12-10"}],reminders:[{id:"old",date:"2026-12-10",time:"09:00",text:"old"}],watchReminders:[{id:"r",date:"2026-12-10",time:"10:30",text:"Bring calculator"},{id:"bad",date:"2026-12-10",time:"29:00",text:"invalid"},{id:"tomorrow",date:"2026-12-11",time:"10:00",text:"Tomorrow"}]},"2026-12-10");assert(r.length===1&&r[0].minute===630);
});
Deno.test("performance excludes unknown percentages and preserves grade history",()=>{
 const d=subjectDetail({subjects:[{id:"s",name:"Maths"}],exams:[{name:"A",sittings:[{subjectId:"s",date:"2026-12-01",result:{markingType:"letter",letter:"B",percent:80}}]},{name:"B",sittings:[{subjectId:"s",date:"2026-12-02",result:{markingType:"letter",letter:"A",percent:90}}]},{name:"C",sittings:[{subjectId:"s",date:"2026-12-03",result:{markingType:"letter",letter:"A",percentUnknown:true}}]}]},"s","2026-12-10")!;
 assert(d.performance.count===3&&d.performance.percentCount===2&&d.performance.average===85&&d.performance.best===90&&d.performance.change===10);
});
