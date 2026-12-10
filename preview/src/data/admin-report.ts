import {isRecord} from './legacy-snapshot.ts';

export const adminCsvColumns=['id','email','createdAt','lastSignInAt','sessionCount','sessionCountLast30','totalMinutes','minutesLast30','subjectCount','taskCount','examCount','eventTotal'] as const;
/** Same non-result columns as the legacy student-privacy-filtered admin export. Export exactly the reviewed rows,
 * not another background fetch. Neutralize formula injection in text cells. */
function csvCell(value:unknown){
 let text=typeof value==='string'?value:typeof value==='number'&&Number.isFinite(value)?String(value):'';
 let first=0;while(first<text.length&&(text.charCodeAt(first)<=31||/\s/.test(text.charAt(first))))first++;
 if(typeof value==='string'&&'=-+@'.includes(text.charAt(first))&&first<text.length)text="'"+text;
 if(typeof value==='string'&&/^[\t\r\n]/.test(text)&&!text.startsWith("'"))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}
export function adminUsersCsv(rows:unknown):string|null{
 if(!Array.isArray(rows)||rows.some(row=>!isRecord(row)||typeof row.id!=='string'))return null;
 return [adminCsvColumns.join(','),...rows.map(row=>{
  const metrics=isRecord(row.metrics)?row.metrics:{};
  return adminCsvColumns.map(column=>csvCell(row[column]??metrics[column])).join(',');
 })].join('\r\n');
}
export function adminMetric(value:unknown){
 return typeof value==='number'&&Number.isFinite(value)?new Intl.NumberFormat('en-IE',{maximumFractionDigits:2}).format(value):'—';
}
