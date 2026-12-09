function isArray(value: unknown): boolean { return Array.isArray(value); }
export type SegmentDatum = {id: string; value: number};
export type LinePoint = {x: number; y: number | null};
export type BarCategory = {id: string; values: readonly {id: string; value: number | null}[]};
export type CsvValue = string | number | boolean | null;
function finite(v: number,label: string): number {if(!Number.isFinite(v))throw new RangeError(label+" must be finite");return v;}
function checkId(v: string): string {if(typeof v!=="string"||!v.trim()||v.length>120)throw new RangeError("Invalid data identifier");return v}
function bounded(v: unknown,max: number): void {if(!Array.isArray(v)||v.length>max)throw new RangeError("Invalid or oversized dataset")}
export function pieSegments(items: readonly SegmentDatum[]) {
 bounded(items,100);
 const ids=new Set();
 let total=0;
 for(const item of items){
  checkId(item.id);
  if(ids.has(item.id))throw new RangeError("Duplicate segment ID");ids.add(item.id);
  finite(item.value,"segment value");if(item.value<0)throw new RangeError("Pie charts require nonnegative values");
  total=finite(total+item.value,"total");
 }
 let offset=0;
 const segments=items.map(item=>{
  const fraction=total===0?0:item.value/total;
  const startFraction=offset;
  offset=Math.min(1,offset+fraction);
  return {id:item.id,value:item.value,fraction,startFraction,endFraction:offset};
 });
 let lastPositive=-1; for(let i=0;i<segments.length;i++) if(segments[i]!.value>0) lastPositive=i;
 if(lastPositive>=0){
  segments[lastPositive]!.endFraction=1;
  for(let i=lastPositive+1;i<segments.length;i++){segments[i]!.startFraction=1;segments[i]!.endFraction=1;}
 }
 return {total,empty:total===0,segments};
}
export function lineSegments(points: readonly LinePoint[]) {
 bounded(points,10000);
 let lastX=-Infinity;
 const segments: {x: number; y: number}[][]=[];
 let current: {x: number; y: number}[]=[];
 for(const point of points){
  finite(point.x,"x");
  if(point.x<=lastX)throw new RangeError("Line points must have strictly increasing x values");
  lastX=point.x;
  if(point.y===null){if(current.length)segments.push(current);current=[];continue;}
  current.push({x:point.x,y:finite(point.y,"y")});
 }
 if(current.length)segments.push(current);
 return segments;
}
export function stackBars(categories: readonly BarCategory[],mode: 'absolute' | 'percent' = 'absolute') {
 bounded(categories,500);
 if(mode!=="absolute"&&mode!=="percent")throw new RangeError("Unknown stacking mode");
 const categoryIds=new Set();
 let min=0,max=0;
 let hasData=false;
 const rows=categories.map(category=>{
  checkId(category.id);if(categoryIds.has(category.id))throw new RangeError("Duplicate category ID");categoryIds.add(category.id);
  bounded(category.values,100);
  const seriesIds=new Set();
  let totalPositive=0,totalNegativeMagnitude=0,missing=0;
  for(const item of category.values){
   checkId(item.id);if(seriesIds.has(item.id))throw new RangeError("Duplicate series ID");seriesIds.add(item.id);
   if(item.value===null){missing++;continue}
   hasData=true;
   const v=finite(item.value,"bar value");
   if(v>0)totalPositive=finite(totalPositive+v,"positive total");
   if(v<0)totalNegativeMagnitude=finite(totalNegativeMagnitude-v,"negative total");
  }
  let positive=0,negative=0;
  const segments=category.values.map(item=>{
   if(item.value===null)return {id:item.id,value:null,displayValue:null,start:null,end:null};
   const v=item.value;
   const d=mode==="absolute"?v:v>0?v/totalPositive*100:v<0?v/totalNegativeMagnitude*100:0;
   const start=d>=0?positive:negative;
   const end=finite(start+d,"stack position");
   if(d>=0)positive=end;else negative=end;
   return {id:item.id,value:v,displayValue:d,start,end};
  });
  min=Math.min(min,negative);max=Math.max(max,positive);
  return {id:category.id,totalPositive,totalNegativeMagnitude,missing,segments};
 });
 return {mode,rows,domain:hasData?[min,max]:null};
}
function escapeCell(value: CsvValue): string {
 if(value===null)return "";
 if(typeof value==="number")return String(finite(value,"CSV number"));
 if(typeof value==="boolean")return value?"true":"false";
 if(typeof value!=="string"||value.length>10000)throw new RangeError("Unsupported CSV value");
 // Spreadsheet formula injection protection: quote strings beginning with formula
 // markers (including after leading whitespace), or leading control characters.
 const safe=/^[\s\uFEFF]*[=+\-@]/u.test(value)||/^[\t\r\n]/u.test(value)?"'"+value:value;
 return '"'+safe.replace(/"/g,'""')+'"';
}
export function exportCsv(headers: readonly string[],rows: readonly (readonly CsvValue[])[]): string {
 bounded(headers,100);bounded(rows,10000);
 if(!headers.length||rows.length*headers.length>100000)throw new RangeError("CSV exceeds supported size");
 if(headers.some(h=>typeof h!=="string"||!h.trim()))throw new RangeError("CSV headers must be nonempty text");
 const lines=[headers.map(escapeCell).join(",")];
 let chars=lines[0]!.length;
 for(const row of rows){
  if(!isArray(row)||row.length!==headers.length)throw new RangeError("CSV row width differs from headers");
  const line=row.map(escapeCell).join(",");
  chars+=line.length+2;
  if(chars>5000000)throw new RangeError("CSV exceeds character limit");
  lines.push(line);
 }
 return lines.join("\r\n")+"\r\n";
}
