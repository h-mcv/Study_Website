/** Candidate delivery manifests are not publishing authority. Open originals only. */
export type FallbackPaper={id:string;cycle:string;kind:string};
export type OriginalFallback<P extends FallbackPaper>={paper:P;startPage:1};
const object=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const pathOK=(v:unknown):v is string=>typeof v==='string'&&v.length<=600&&/^lc\/[a-z0-9-]+\/\d{4}\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.pdf$/.test(v)&&v.split('/').every(s=>s!=='.'&&s!=='..');
export function resolveAdaptiveFallbacks<P extends FallbackPaper>(raw:unknown,catalogue:readonly P[],allowedIds?:ReadonlySet<string>):{rows:OriginalFallback<P>[];skipped:number}{
 const inputs=Array.isArray(raw)?raw:[raw];
 if(inputs.length>1000)throw Error('Candidate report is too large.');
 const papers=new Map<string,P>(),ambiguous=new Set<string>(),seen=new Set<string>();
 for(const paper of catalogue){if(paper.cycle!=='lc'||paper.kind!=='paper'||!pathOK(paper.id))continue;if(papers.has(paper.id))ambiguous.add(paper.id);else papers.set(paper.id,paper);}
 const rows:OriginalFallback<P>[]=[];let skipped=0;
 for(const input of inputs){
  if(!object(input)||input.publicationApproved!==false||input.automaticMarkingReady!==false||!object(input.delivery)){skipped++;continue;}
  const d=input.delivery;
  if(d.mode!=='original-full-paper'||d.startPage!==1||!pathOK(d.paperFile)||typeof d.paperSha256!=='string'||!/^[a-f0-9]{64}$/.test(d.paperSha256)){skipped++;continue;}
  const paper=papers.get(d.paperFile);
  if(!paper||ambiguous.has(d.paperFile)||seen.has(d.paperFile)||(allowedIds&&!allowedIds.has(d.paperFile))){skipped++;continue;}
  seen.add(d.paperFile);rows.push({paper,startPage:1});
 }
 return {rows,skipped};
}
