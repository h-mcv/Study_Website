/** Offline reference from existing manual index; structural checks only, no source PDF review. */
export function buildTopicReference(records) {
 const norm=s=>typeof s==="string"?s.normalize("NFKC").toLowerCase().trim().replace(/\s+/g," "):"";
 const validHash=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
 const validPath=s=>typeof s==="string"&&/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/.+\.pdf$/i.test(s)&&!s.includes("\\")&&!s.split("/").some(x=>!x||x==="."||x==="..");
 const validPage=p=>Number.isSafeInteger(p)&&p>0;
 const pages=(...lists)=>[...new Set(lists.flatMap(l=>Array.isArray(l)?l:[]).filter(validPage))].sort((a,b)=>a-b);
 const validRegion=r=>r&&validPage(r.page)&&Array.isArray(r.rect)&&r.rect.length===4&&r.rect.every(x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=100)&&r.rect[0]<r.rect[2]&&r.rect[1]<r.rect[3];
 const rows=[],issues=[],papers=[],ids=new Set(),paperIds=new Set(),topicMap=new Map();
 for(const {entry,doc:d} of records){
  const source=entry?.indexFile??"(unknown)";
  const issue=(code,key=null)=>issues.push({source,key,code});
  if(!d||!validPath(d.paperFile)||!validHash(d.paperSha256)||d.paperFile!==entry?.paperFile||d.paperSha256!==entry?.sourceSha256||paperIds.has(d.paperFile)){issue("invalid-or-duplicate-paper");continue;}
  paperIds.add(d.paperFile);
  if(!Array.isArray(d.questions)){issue("questions-missing");continue;}
  if(d.questions.length!==entry.units)issue("progress-unit-count-mismatch");
  const paired=validPath(d.schemeFile)&&validHash(d.schemeSha256)&&d.schemeSha256===entry.schemeSha256;
  if(!paired&&(d.schemeFile!=null||d.schemeSha256!=null||entry.schemeSha256!=null))issue("scheme-identity-mismatch");
  let count=0,contentCount=0,linkedCount=0;
  for(const q of d.questions){
   if(!q||typeof q.key!=="string"||!q.key.trim()||q.key.length>100){issue("invalid-key");continue;}
   const id=d.paperFile+"#"+q.key;
   if(ids.has(id)){issue("duplicate-question-key",q.key);continue;}
   ids.add(id);
   const tags=Array.isArray(q.topics)?[...new Set(q.topics.map(norm).filter(x=>x&&x.length<=200))].sort():[];
   const qPages=pages(q.paperPages,q.paperRegionCandidates?.filter?.(validRegion).map(r=>r.page),q.content?.question?.regions?.filter?.(validRegion).map(r=>r.page));
   const schemePages=paired?pages(q.schemePages,q.content?.scheme?.regions?.filter?.(validRegion).map(r=>r.page)):[];
   if(!tags.length)issue("missing-topics",q.key);
   if(!qPages.length)issue("missing-paper-pages",q.key);
   if(paired&&!schemePages.length)issue("missing-scheme-pages",q.key);
   const c=q.content;
   const sourceMatches=(part,file,hash)=>part?.sourceFile===file&&part?.sourceSha256===hash&&Array.isArray(part.regions)&&part.regions.length>0&&part.regions.every(validRegion);
   const contentRecorded=!!(paired&&c?.version===2&&sourceMatches(c.question,d.paperFile,d.paperSha256)&&sourceMatches(c.scheme,d.schemeFile,d.schemeSha256)&&typeof c.question.rawText==="string"&&c.question.rawText.trim()&&typeof c.scheme.rawText==="string"&&c.scheme.rawText.trim()&&typeof c.question.text==="string"&&c.question.text.trim()&&typeof c.scheme.text==="string"&&c.scheme.text.trim()&&Array.isArray(c.answerRegions)&&Array.isArray(c.question.figures)&&Array.isArray(c.scheme.figures));
   if(c&&!contentRecorded)issue("content-package-incomplete-or-source-mismatch",q.key);
   if(!tags.length||!qPages.length)continue;
   const row={id,cycle:d.cycle,subject:d.subject,year:d.year,level:d.level,paperNumber:d.paperNumber??null,paperFile:d.paperFile,paperSha256:d.paperSha256,key:q.key,topics:tags,paperPages:qPages,schemeFile:paired?d.schemeFile:null,schemeSha256:paired?d.schemeSha256:null,schemePages,contentRecorded,automaticMarkingReady:false,publicationApproved:false};
   rows.push(row);count++;if(contentRecorded)contentCount++;if(schemePages.length)linkedCount++;
   for(const topic of tags){const tk=[d.cycle,d.subject,topic].join("\u001f");if(!topicMap.has(tk))topicMap.set(tk,{cycle:d.cycle,subject:d.subject,topic,ids:[]});topicMap.get(tk).ids.push(id);}
  }
  papers.push({paperFile:d.paperFile,rows:count,schemePaired:paired,schemePageLinked:linkedCount,contentRecorded:contentCount});
 }
 rows.sort((a,b)=>a.id.localeCompare(b.id,"en"));papers.sort((a,b)=>a.paperFile.localeCompare(b.paperFile,"en"));
 const topics=[...topicMap.values()].map(t=>({...t,ids:t.ids.sort()})).sort((a,b)=>(a.cycle+"\u001f"+a.subject+"\u001f"+a.topic).localeCompare(b.cycle+"\u001f"+b.subject+"\u001f"+b.topic,"en"));
 return {formatVersion:1,purpose:"offline-manual-topic-reference-not-publication",publicationApproved:false,automaticMarkingReady:false,summary:{papers:papers.length,rows:rows.length,topics:topics.length,schemePairedPapers:papers.filter(p=>p.schemePaired).length,schemePageLinked:papers.reduce((s,p)=>s+p.schemePageLinked,0),contentRecorded:papers.reduce((s,p)=>s+p.contentRecorded,0),issues:issues.length},papers,topics,rows,issues};
}
