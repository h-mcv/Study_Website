/** Watch projection of the native React dated timetable. The contract test
 * compares this dependency-free Edge module with readPlannerData/calendarSegments.
 * Keep the compact Connect IQ JSON contract unchanged. */
type Row=Record<string,unknown>;
type Item={start:number;end:number;name:string;type:string;icon:string;color:string};
const record=(v:unknown):v is Row=>!!v&&typeof v==='object'&&!Array.isArray(v);
const array=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
const str=(v:unknown)=>typeof v==='string'?v:'';
function distinct(v:unknown){
 const rows=new Map<string,Row|null>();
 for(const r of array(v))if(record(r)&&typeof r.id==='string'&&r.id.trim())rows.set(r.id,rows.has(r.id)?null:r);
 return [...rows.values()].filter((r):r is Row=>r!==null);
}
export function readWatchDate(v:unknown):string|null{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))return null;
 const d=new Date(v+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v?v:null;
}
function previousDate(date:string){const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);}
const weekday=(date:string)=>(new Date(date+'T00:00:00Z').getUTCDay()+6)%7;
function minutes(v:unknown){
 const m=typeof v==='string'?/^(\d{1,2}):([0-5]\d)$/.exec(v):null;
 if(!m)return null;const h=Number(m[1]),min=Number(m[2]);return h>24||(h===24&&min!==0)?null:h*60+min;
}
const icons:Record<string,string>={class:'◫',activity:'◌',sleep:'☾',meal:'◒',study:'✦',travel:'✈',examSitting:'📝'};
const color=(v:unknown,fallback:string)=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
export function buildItemsForDate(input:unknown,date:string):Item[]{
 if(!readWatchDate(date))throw Error('Invalid calendar date.');
 if(!record(input))throw Error('Invalid timetable snapshot.');
 const state=input,settings=record(state.settings)?state.settings:{};
 const termStart=readWatchDate(settings.termStart),termEnd=readWatchDate(settings.termEnd);
 const term=termStart&&termEnd&&termStart<=termEnd?{start:termStart,end:termEnd}:null;
 const exams=distinct(state.exams).map(row=>({row,start:readWatchDate(row.start),end:readWatchDate(row.end),sittings:array(row.sittings).filter(record).filter(s=>readWatchDate(s.date)!==null)}));
 const subjects=new Map(distinct(state.subjects).filter(s=>str(s.name).trim()).map(s=>[s.id,s]));
 const holidays=distinct(state.holidays).flatMap(h=>{
  const start=readWatchDate(h.start),end=readWatchDate(h.end);
  return start&&end&&start<=end&&(h.kind==='holiday'||h.kind==='dayoff')?[{start,end,kind:h.kind}]:[];
 });
 function schoolWindow(e:Row,day:string){
  const period=str(e.examPeriodId);
  if(period)return exams.some(ex=>ex.row.id===period&&ex.start&&ex.end&&day>=ex.start&&day<=ex.end);
  if(!term)return true;
  if(day<term.start)return false;
  if(day<=term.end)return true;
  return e.type==='study'&&exams.some(ex=>(ex.end!==null&&ex.end>=day)||ex.sittings.some(s=>str(s.date)>=day));
 }
 function visible(e:Row,day:string){
  if(str(e.examPeriodId)||e.type==='sleep'||e.type==='meal')return true;
  const h=holidays.find(h=>day>=h.start&&day<=h.end);
  if(h?.kind==='holiday')return false;
  const supervised=e.type==='study'&&(e.studyKind==='supervised'||(e.studyKind==null&&e.skippable===false));
  if(h?.kind!=='dayoff'&&weekday(day)===5&&e.presetKey==='saturday-study'&&supervised)return true;
  return !((h?.kind==='dayoff'||weekday(day)>=5)&&(e.type==='class'||e.inSchool===true));
 }
 const result:Item[]=[],previous=previousDate(date);
 for(const e of distinct(state.events)){
  const name=str(e.name),once=readWatchDate(e.date),type=str(e.type);
  if(!name.trim()||(e.date&&!once))continue;
  const item=(start:number,end:number)=>({start,end,name,type,icon:Object.hasOwn(icons,type)?icons[type]!:'◫',color:color(e.color,'#5B5BD6')});
  for(const slot of array(e.slots).filter(record)){
   const start=minutes(slot.start),end=minutes(slot.end);
   if(start===null||start===1440||end===null)continue;
   const matches=(day:string)=>!array(e.skipDates).includes(day)&&(!str(e.examPeriodId)||schoolWindow(e,day))&&(once?once===day:array(slot.days).includes(weekday(day))&&schoolWindow(e,day))&&visible(e,day);
   const overnight=end<=start;
   if(matches(date))result.push(item(start,overnight?1440:end));
   if(overnight&&end>0&&matches(previous))result.push(item(0,end));
  }
 }
 for(const ex of exams)for(const sitting of ex.sittings){
  if(sitting.date!==date)continue;
  const subject=subjects.get(sitting.subjectId),start=minutes(sitting.time);
  const knownStart=start!==null&&start!==1440?start:null;
  const proposedEnd=minutes(sitting.end)??(knownStart===null?null:Math.min(knownStart+120,1440));
  const end=knownStart!==null&&proposedEnd!==null&&proposedEnd>knownStart?proposedEnd:knownStart;
  const subjectName=str(sitting.subjectName)||str(subject?.name);
  const examName=str(ex.row.name)||'Exam';
  result.push({start:knownStart??-1,end:end??-1,name:subjectName?subjectName+' exam':examName,type:'examSitting',icon:icons.examSitting!,color:color(subject?.color,'#E5484D')});
 }
 return result.sort((a,b)=>a.start-b.start||a.end-b.end);
}
