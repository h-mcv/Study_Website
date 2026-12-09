/** Compatible local game records. Do not rewrite unknown or damaged legacy entries. */
export type DiveMode='daily'|'practice';
export type DiveSettings={corrections:boolean;clearRejected:boolean;shareLink:boolean};
export const defaultDiveSettings:DiveSettings={corrections:true,clearRejected:false,shareLink:true};
type RecordValue=Record<string,unknown>;
const object=(value:unknown):value is RecordValue=>!!value&&typeof value==='object'&&!Array.isArray(value);
const validDate=(value:unknown):value is string=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(Date.parse(value)).toISOString().slice(0,10)===value;
export function readDiveSettings(value:unknown):DiveSettings{
 const row=object(value)?value:{};
 return {corrections:typeof row.corrections==='boolean'?row.corrections:true,clearRejected:typeof row.clearRejected==='boolean'?row.clearRejected:false,shareLink:typeof row.shareLink==='boolean'?row.shareLink:true};
}
export function changeDiveSetting(value:unknown,key:keyof DiveSettings,enabled:boolean):RecordValue{
 if(value!==null&&!object(value))throw Error('Existing game settings cannot be safely edited.');
 return {...value,[key]:enabled};
}
export type DiveRecord={id:string;date:string;dayNumber:number;mode:DiveMode;score:number};
export function diveRecords(value:unknown):DiveRecord[]{
 if(!object(value))return [];
 const rows:DiveRecord[]=[];
 for(const [id,row] of Object.entries(value)){
  if(!object(row)||!validDate(row.date)||typeof row.dayNumber!=='number'||!Number.isInteger(row.dayNumber)||(row.mode!=='daily'&&row.mode!=='practice')||typeof row.score!=='number'||!Number.isInteger(row.score)||row.score<0||row.score>700||row.mode==='daily'&&id!==row.date)continue;
  rows.push({id,date:row.date,dayNumber:row.dayNumber,mode:row.mode,score:row.score});
 }
 return rows.sort((a,b)=>b.date.localeCompare(a.date)||b.dayNumber-a.dayNumber||a.id.localeCompare(b.id));
}
export function diveStats(records:readonly DiveRecord[],today:string){
 const daily=records.filter(row=>row.mode==='daily').sort((a,b)=>a.date.localeCompare(b.date));
 let bestStreak=0,streak=0,last:string|null=null;
 for(const row of daily){
  streak=last&&Date.parse(row.date)-Date.parse(last)===86400000?streak+1:1;
  bestStreak=Math.max(bestStreak,streak);last=row.date;
 }
 const age=last&&validDate(today)?(Date.parse(today)-Date.parse(last))/86400000:Infinity;
 return {played:daily.length,streak:age>=0&&age<=1?streak:0,bestStreak,best:Math.max(0,...daily.map(row=>row.score)),average:daily.length?Math.round(daily.reduce((sum,row)=>sum+row.score,0)/daily.length):0};
}
export function appendDiveHistory(value:unknown,id:string,record:Omit<DiveRecord,'id'>&{results:unknown[]}):RecordValue{
 if(value!==null&&!object(value))throw Error('Existing game history cannot be safely edited.');
 if(!id||!validDate(record.date)||!Number.isInteger(record.dayNumber)||!Number.isInteger(record.score)||record.score<0||record.score>700||!['daily','practice'].includes(record.mode)||record.mode==='daily'&&id!==record.date||!Array.isArray(record.results)||record.results.length!==7)throw Error('Invalid completed dive.');
 const history=value??{};
 if(Object.hasOwn(history,id))return history;
 return {...history,[id]:record};
}

export const diveBuddies=[{id:'krill',name:'Krill',streak:0},{id:'schooler',name:'Schooler',streak:5},{id:'rare',name:'Rare',streak:14},{id:'deepcut',name:'Deep Cut',streak:30},{id:'evil',name:'Evil Krill',streak:45}] as const;
export type DiveBuddy=typeof diveBuddies[number]['id'];
export function readDiveBuddy(value:unknown,bestStreak:number):DiveBuddy{
 const id=object(value)?value.buddy:null;
 return diveBuddies.find(b=>b.id===id&&b.streak<=bestStreak)?.id??'krill';
}
export function changeDiveBuddy(value:unknown,id:DiveBuddy,bestStreak:number):RecordValue{
 if(value!==null&&!object(value))throw Error('Existing game settings cannot be safely edited.');
 if(!diveBuddies.some(b=>b.id===id&&b.streak<=bestStreak))throw Error('This buddy is not unlocked yet.');
 return {...value,buddy:id};
}
export function resumablePracticeRun(pointer:unknown,runs:unknown,today:string):string|null{
 if(!validDate(today)||!object(runs))return null;
 const candidates=Object.entries(runs).filter(([id,row])=>id.length>0&&object(row)&&row.id===id&&row.mode==='practice'&&row.date===today&&row.completed===false&&typeof row.created==='number'&&Number.isFinite(row.created));
 if(object(pointer)&&pointer.mode==='practice'&&pointer.date===today&&typeof pointer.runId==='string'&&candidates.some(([id])=>id===pointer.runId))return pointer.runId;
 candidates.sort(([,a],[,b])=>Number((b as RecordValue).created)-Number((a as RecordValue).created));
 return candidates[0]?.[0]??null;
}

export type DivePresentationSettings={muted:boolean;lowPower:boolean;colorblind:boolean};
export const defaultDivePresentation:DivePresentationSettings={muted:false,lowPower:false,colorblind:false};
export function readDivePresentation(value:unknown):DivePresentationSettings{
 const row=object(value)?value:{};
 return {muted:row.muted===true,lowPower:row.lowPower===true,colorblind:row.colorblind===true};
}
export function changeDivePresentation(value:unknown,key:keyof DivePresentationSettings,enabled:boolean):RecordValue{
 if(value!==null&&!object(value))throw Error('Existing game settings cannot be safely edited.');
 if(!['muted','lowPower','colorblind'].includes(key)||typeof enabled!=='boolean')throw Error('Invalid presentation setting.');
 return {...value,[key]:enabled};
}
export function appendDiveFeedback(value:unknown,kind:'rating'|'suggestion',text:string,date:string):unknown[]{
 if(value!==null&&!Array.isArray(value))throw Error('Existing feedback cannot be safely edited.');
 if(!validDate(date)||typeof text!=='string'||!text.trim()||text.length>1000||!['rating','suggestion'].includes(kind))throw Error('Enter valid feedback.');
 if(kind==='rating'&&!['1','2','3','4','5'].includes(text))throw Error('Choose a rating.');
 // Keep the original local feedback format and bounded legacy retention.
 return [...(value??[]),{date,kind,text:text.trim()}].slice(-50);
}
export function diveDepthZone(score:number){
 const depth=Number.isFinite(score)?Math.max(0,Math.min(7000,Math.round(score*10))):0;
 return {depth,zone:depth<200?'Sunlight zone':depth<1000?'Twilight zone':depth<3000?'Midnight zone':depth<6000?'Abyssal zone':'Hadal zone'};
}
