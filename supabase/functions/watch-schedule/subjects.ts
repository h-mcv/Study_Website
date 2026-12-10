// Compact, read-only projection of the synced planner and assessment records.
import { taskCanComplete } from "./watch-actions.ts";
type Row = Record<string, unknown>;
const isRow = (x: unknown): x is Row => !!x && typeof x === "object" && !Array.isArray(x);
const rows = (x: unknown): Row[] => Array.isArray(x) ? x.filter(isRow) : [];
const str = (x: unknown, limit = 100): string => typeof x === "string" ? x.trim().slice(0, limit) : "";
const date = (x: unknown): string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x ? x : "";
const jc: Record<string,string> = {distinction:"Distinction",higherMerit:"Higher Merit",merit:"Merit",achieved:"Achieved",partiallyAchieved:"Partially Achieved",notGraded:"Not Graded"};
function grade(r: Row): string {
  const g = r.markingType === "lc" && (r.level === "H" || r.level === "O") && typeof r.band === "number" && Number.isInteger(r.band) && r.band >= 1 && r.band <= 8 ? r.level + r.band
    : r.markingType === "jc" ? jc[str(r.jcGrade)] || "" : typeof r.letter === "string" && /^[A-F]$/.test(r.letter) ? r.letter : "";
  const p = r.percent;
  return [g, typeof p === "number" && Number.isFinite(p) && p >= 0 && p <= 100 && r.percentUnknown !== true ? p + "%" : ""].filter(Boolean).join(" / ");
}
export function subjectDirectory(state: Row) {
  const all = rows(state.subjects);
  return all.filter(s => s.active !== false && str(s.id, 200) && str(s.name) && all.filter(t => t.id === s.id).length === 1)
    .slice(0, 40).map(s => ({id: str(s.id, 200), name: str(s.name, 45)}));
}
export function subjectDetail(state: Row, id: string, today: string) {
  const subject = subjectDirectory(state).find(s => s.id === id);
  if (!subject) return null;
  const tasks = rows(state.tasks).filter(t => t.subjectId === id && t.done !== true && str(t.title)).map(t => ({
    id: taskCanComplete(state,t)?t.id as string:"", canComplete:taskCanComplete(state,t), title: str(t.title, 100), due: date(t.due), type: t.type === "homework" ? "Homework" : t.type === "project" ? "Project" : t.type === "test" ? "Test" : "Task",
    minutes: typeof t.minutes === "number" && Number.isFinite(t.minutes) && t.minutes > 0 ? Math.min(999, Math.round(t.minutes)) : null,
    important: t.important === true, notes: str(t.details, 180)
  }));
  const coursework = rows(state.examTasks).filter(t => t.subjectId === id && t.done !== true && str(t.title)).map(t => ({
    id:"", canComplete:false, title: str(t.title,100), due: date(t.dueDate), type:"Coursework",minutes:null,important:false,notes:""
  }));
  const pending = [...tasks,...coursework].sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999") || Number(b.important)-Number(a.important));
  const assessments = rows(state.exams).flatMap(e => rows(e.sittings).filter(s=>s.subjectId===id).map(s=>({
    name: str(e.name,65) || (e.assessmentType==="test"?"Test":"Exam"), type:e.assessmentType==="test"?"Test":"Exam",
    date:date(s.date)||date(e.start)||date(e.end), time:str(s.time,5), result:isRow(s.result)?grade(s.result):"",
    recorded:isRow(s.result)?date(s.result.recordedDate):"",
    percent:isRow(s.result)&&typeof s.result.percent==="number"&&Number.isFinite(s.result.percent)&&s.result.percent>=0&&s.result.percent<=100&&s.result.percentUnknown!==true?s.result.percent:null
  })));
  const results = assessments.filter(a=>a.result && (a.date||a.recorded) && (a.date||a.recorded)<=today)
    .sort((a,b)=>(b.date||b.recorded).localeCompare(a.date||a.recorded)||b.recorded.localeCompare(a.recorded));
  const next=assessments.filter(a=>a.date>=today&&!a.result).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))[0]??null;
  const latest = (a: typeof results[number] | undefined) => a ? {name:a.name,date:a.date||a.recorded,grade:a.result} : null;
  const percentages=results.filter(a=>a.percent!==null).map(a=>a.percent as number);
  const performance={count:results.length,percentCount:percentages.length,average:percentages.length?Math.round(percentages.reduce((a,b)=>a+b,0)/percentages.length*10)/10:null,best:percentages.length?Math.max(...percentages):null,change:percentages.length>=2?Math.round((percentages[0]-percentages[1])*10)/10:null,recent:results.slice(0,5).map(a=>({name:a.name,date:a.date||a.recorded,grade:a.result,percent:a.percent}))};
  const weak=rows(state.classTopics).filter(t=>t.subjectId===id&&t.status!=="paused"&&t.rating==="bad"&&str(t.label));
  return { ...subject, pendingCount:pending.length, overdueCount:pending.filter(t=>t.due&&t.due<today).length,
    homeworkCount:tasks.filter(t=>t.type==="Homework").length, tasks:pending.slice(0,12), latestExam:latest(results.find(a=>a.type==="Exam")),
    latestTest:latest(results.find(a=>a.type==="Test")), nextAssessment:next?{name:next.name,date:next.date,time:next.time}:null,
    performance, weakCount:weak.length, weakTopics:weak.slice(0,5).map(t=>str(t.label,75)) };
}
