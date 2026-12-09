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
 return {...(value??{}),[key]:enabled};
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
