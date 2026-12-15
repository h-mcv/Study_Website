/** Assign existing editor work without guessing. Unknown geometry, cross-boundary work and extra pages require review. Coordinates are normalized percentages. Do not mark an unresolved item as blank. */
export function assignPaperWork(regions, draft) {
  if (!Array.isArray(regions) || !draft || !Array.isArray(draft.boxes) || !Array.isArray(draft.strokes) || !Array.isArray(draft.pageOrder)) throw Error('Invalid paper work');
  const pages = new Set(draft.pageOrder);
  const position = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 100;
  const point = p => Array.isArray(p) && p.length === 2 && p.every(position);
  for (const r of regions) {
    if (!r || typeof r.questionId !== 'string' || !r.questionId || typeof r.page !== 'string' || !pages.has(r.page) || ![r.x,r.y,r.w,r.h].every(position) || r.w<=0 || r.h<=0 || r.x+r.w>100 || r.y+r.h>100) throw Error('Invalid reviewed question region');
  }
  const assigned = [], unresolved = [], ignored = [];
  const matches = (page, points) => [...new Set(regions.filter(r=>r.page===page && points.every(([x,y])=>x>=r.x && x<=r.x+r.w && y>=r.y && y<=r.y+r.h)).map(r=>r.questionId))];
  const seen = new Set();
  function record(item,kind,points,reason) {
    if (typeof item.id !== 'string' || !item.id || seen.has(item.id)) throw Error('Missing or duplicate answer identity');
    seen.add(item.id);
    const candidates = reason ? [] : matches(item.page,points);
    if(candidates.length===1) assigned.push({id:item.id,kind,questionId:candidates[0]});
    else unresolved.push({id:item.id,kind,candidates,reason:reason??(candidates.length?'overlapping-regions':'outside-reviewed-region')});
  }
  for(const item of draft.boxes){
    if (!item || typeof item !== 'object') throw Error('Invalid answer box');
    if(item.type==='text'&&typeof item.value==='string'&&!item.value.trim()||item.type==='checkbox'&&item.value===false){ignored.push(item.id);continue;}
    if(item.type!=='text'&&item.type!=='checkbox'||item.type==='text'&&typeof item.value!=='string'||item.type==='checkbox'&&item.value!==true){record(item,'box',[],'unsupported-answer-type');continue;}
    const {x,y,w,h}=item;
    if(!pages.has(item.page)||!position(x)||!position(y)||!position(w)||!position(h)||w<=0||h<=0||x+w>100||y+h>100){record(item,'box',[],'unverified-box-bounds');continue;}
    record(item,'box',[[x,y],[x+w,y],[x,y+h],[x+w,y+h]]);
  }
  for(const item of draft.strokes){
    if(!item||typeof item!=='object')throw Error('Invalid ink stroke');
    if(!pages.has(item.page)||!Array.isArray(item.points)||!item.points.length||!item.points.every(point)){record(item,'ink',[],'unverified-ink-bounds');continue;}
    record(item,'ink',item.points);
  }
  return {assigned,unresolved,ignored};
}
