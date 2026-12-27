import type {DetectedPaperField} from './paper-field-geometry.ts';

// Reviewed on the original A4 page at 292 x 413. Keep the final-answer
// lines separate from the large squared working area above them.
type Box=[number,number,number,number,'checkbox'?];
function column(x:number,right:number,edges:number[],check=false):Box[]{
 return edges.slice(1).map((bottom,i):Box=>{
  const top=edges[i]!;
  if(!check)return [x,top+1,right,bottom-1];
  const center=(x+right)/2;
  return [center-4,(top+bottom)/2-4,center+4,(top+bottom)/2+4,'checkbox'];
 });
}
const additions:Record<string,Box[]>={
 'lc/maths/2026/paper-paper-one-higher-level-ev.pdf#23':[
  [41,93,262,322],[55,330,85,338],[111,330,141,338],[166,330,196,338],[222,330,252,338]],
 'lc/maths/2026/paper-paper-two-higher-level-ev.pdf#23':[
  [41,63,262,333],[92,341,127,349],[210,341,245,349]],
 'lc/maths/2025/paper-paper-one-higher-level-ev.pdf#11':[
  [41,67,262,309],[73,311,172,319],[73,330,172,338]],
 'lc/maths/2023/paper-paper-two-higher-level-ev.pdf#9':[
  [41,64,262,269],[56,270,104,278],[168,270,215,278]],
 'lc/maths/2023/paper-paper-two-higher-level-ev.pdf#27':[
  [41,66,262,294],[87,298,102,307],[106,298,122,307],[200,298,227,307]],
 'lc/biology/2026/paper-section-a-b-ordinary-level-ev.pdf#4':[[189,239,258,251],[189,257,258,265],[189,269,258,297],[189,303,258,311],[189,315,258,329]],
 'lc/agricultural-science/2026/paper-higher-level-ev.pdf#24':column(225,247,[136,150,164,179],true),
 'lc/agricultural-science/2026/paper-higher-level-ev.pdf#25':column(152,174,[278,289,300,313],true),
 'lc/agricultural-science/2026/paper-ordinary-level-ev.pdf#29':column(149,170,[221,235,249,264],true),
 'lc/agricultural-science/2025/paper-higher-level-ev.pdf#29':[
  [105,227,124,240],[146,227,166,240],[188,227,207,240],[230,227,249,240]],
 'lc/agricultural-science/2024/paper-higher-level-ev.pdf#34':column(154,179,[320,333,345,359],true),
 'lc/agricultural-science/2024/paper-ordinary-level-ev.pdf#14':column(163,188,[308,318,328,339,350],true),
 'lc/agricultural-science/2024/paper-ordinary-level-ev.pdf#23':column(158,183,[90,104,117,131],true),
 'lc/agricultural-science/2024/paper-ordinary-level-ev.pdf#11':column(53,263,[175,213,250,288])
};
export function reviewedFields(id:string,page:number):DetectedPaperField[]{
 return (additions[id+'#'+page]??[]).map(([x,y,right,bottom,type])=>({
  page:'pdf-'+page,type:type??'text',x:x*100/292,y:y*100/413,w:(right-x)*100/292,h:(bottom-y)*100/413
 }));
}
