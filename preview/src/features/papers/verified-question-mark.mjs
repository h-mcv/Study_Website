/** Mark only an explicitly reviewed, versioned rubric. Each independent criterion has an approved scale, including holistic levels where appropriate. Alternatives with dependent criteria require a separately compiled rubric. Visual evidence is provisional. */
export function validateQuestionMark(rubric, answer, proposed) {
  const validText=(v,n)=>typeof v==='string'&&v.trim().length>0&&v.length<=n;
  const validMarks=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=600;
  if(!rubric||!validMarks(rubric.max)||rubric.max<=0||!validText(rubric.version,200)||!Array.isArray(rubric.criteria)||!rubric.criteria.length||rubric.criteria.length>100)throw Error('Missing reviewed marking rubric');
  if(!answer||!['text','image','mixed','blank'].includes(answer.kind)||typeof answer.text!=='string')throw Error('Missing student work');
  if(answer.kind==='blank'&&answer.text.trim())throw Error('A non-empty answer cannot be marked blank');
  const ids=new Set();
  for(const c of rubric.criteria){
    if(!c||!validText(c.id,120)||ids.has(c.id)||!validText(c.label,500)||!validText(c.schemeExcerpt,8000)||!validMarks(c.max)||c.max===0||!Array.isArray(c.allowedAwards)||!c.allowedAwards.length||!c.allowedAwards.every(n=>validMarks(n)&&n<=c.max)||!c.allowedAwards.includes(0)||!c.allowedAwards.includes(c.max))throw Error('Invalid reviewed criterion or mark scale');
    ids.add(c.id);
  }
  if(Math.abs(rubric.criteria.reduce((sum,c)=>sum+c.max,0)-rubric.max)>1e-8)throw Error('Rubric maximum mismatch');
  if(answer.kind==='blank')return {status:'ready',max:rubric.max,earned:0,version:rubric.version,points:rubric.criteria.map(c=>({id:c.id,label:c.label,available:c.max,awarded:0,feedback:'No answer attempted.',schemeExcerpt:c.schemeExcerpt,answerExcerpt:''}))};
  if(!proposed||proposed.status==='review')return {status:'review',reason:'The submitted work needs review before a mark can be calculated.'};
  if(proposed.status!=='ready'||!Array.isArray(proposed.points)||proposed.points.length!==rubric.criteria.length)throw Error('Incomplete marking response');
  const points=rubric.criteria.map(c=>{
    const matches=proposed.points.filter(p=>p&&p.id===c.id);
    if(matches.length!==1)throw Error('Criterion missing or repeated');
    const p=matches[0];
    if(!c.allowedAwards.includes(p.awarded)||!validText(p.feedback,3000)||typeof p.answerExcerpt!=='string'||p.answerExcerpt.length>1200)throw Error('Invalid criterion award or feedback');
    if(answer.kind==='text'&&((p.awarded>0&&!p.answerExcerpt.trim())||(p.answerExcerpt!==''&&!answer.text.includes(p.answerExcerpt))))throw Error('Mark lacks exact student evidence');
    if((answer.kind==='image'||answer.kind==='mixed')&&p.awarded>0&&!p.answerExcerpt.trim())throw Error('Visual mark lacks cited evidence');
    return {id:c.id,label:c.label,available:c.max,awarded:p.awarded,feedback:p.feedback,schemeExcerpt:c.schemeExcerpt,answerExcerpt:p.answerExcerpt};
  });
  return {status:'ready',max:rubric.max,earned:points.reduce((sum,p)=>sum+p.awarded,0),version:rubric.version,points,visualEvidenceUnverified:answer.kind!=='text'};
}
