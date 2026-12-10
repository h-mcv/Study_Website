import { subjectDirectory, subjectDetail } from "./subjects.ts";
const state = {
 subjects:[{id:"math",name:"Maths"},{id:"physics",name:"Physics"},{id:"old",name:"Old",active:false}],
 tasks:[{subjectId:"math",title:"Algebra",type:"homework",due:"2026-12-09",minutes:25,details:"Questions 1-5"},{subjectId:"math",title:"Done",done:true},{subjectId:"physics",title:"Private to other subject"}],
 exams:[{name:"Christmas",sittings:[{subjectId:"math",date:"2026-12-05",result:{markingType:"lc",level:"H",band:1,percent:92}}]},{name:"Test",assessmentType:"test",sittings:[{subjectId:"math",date:"2026-12-07",result:{markingType:"letter",letter:"B",percentUnknown:true}}]},{name:"January",sittings:[{subjectId:"math",date:"2027-01-05",time:"09:00"}]}],
 examTasks:[{subjectId:"math",title:"Project",dueDate:"2027-01-01"}],
 classTopics:[{subjectId:"math",label:"Logs",rating:"bad"},{subjectId:"math",label:"Paused",rating:"bad",status:"paused"}]
};
function assert(condition:unknown){if(!condition)throw Error("Assertion failed");}
Deno.test("subject projection uses real subject IDs and excludes inactive and completed records",()=>{
 assert(subjectDirectory(state).length===2);
 const d=subjectDetail(state,"math","2026-12-10")!;
 assert(d.pendingCount===2&&d.overdueCount===1&&d.homeworkCount===1);
 assert(d.tasks[0].title==="Algebra"&&d.tasks[0].notes==="Questions 1-5");
 assert(d.latestExam?.grade==="H1 / 92%"&&d.latestTest?.grade==="B");
 assert(d.nextAssessment?.name==="January"&&d.weakCount===1);
 assert(!JSON.stringify(d).includes("Private to other subject"));
 assert(subjectDetail(state,"old","2026-12-10")===null);
});
Deno.test("empty data, missing results and unknown percentages are not invented",()=>{
 const d=subjectDetail({subjects:[{id:"x",name:"X"}]},"x","2026-12-10")!;
 assert(d.pendingCount===0&&d.latestExam===null&&d.latestTest===null&&d.nextAssessment===null);
 assert(subjectDetail({},"x","2026-12-10")===null);
});
