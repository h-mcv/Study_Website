import { documentUrl,schemeCandidates,type PaperDocument } from './paper-catalogue.ts';
import {topicAliases} from '../../../../study-prep/content.js';
export type QuestionHit={file:string;page:number;snippet:string;label?:string;difficulty?:'short'|'extended'};
export type SearchMode='phrase'|'words'|'topic';
export type Difficulty='all'|'short'|'extended';
const normalize=(text:string)=>text.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function searchTerms(query:string,mode:SearchMode){
 if(query.length>160)return null;
 const text=normalize(query);
 if(!text||text.length<2)return null;
 const aliases=topicAliases as Record<string,readonly string[]>;
 const terms=mode==='topic'?[...new Set([text,...(Object.hasOwn(aliases,text)?aliases[text]??[]:[])].map(normalize))]:mode==='phrase'?[text]:[...new Set(text.split(' '))];
 return terms.length<=12?terms:null;
}
export function pageMatch(text:string,query:string,mode:SearchMode){
 const terms=searchTerms(query,mode);
 if(!terms||typeof text!=='string')return false;
 const haystack=' '+normalize(text)+' ';
 return mode==='topic'?terms.some(term=>haystack.includes(' '+term+' ')):terms.every(term=>haystack.includes(' '+term+' '));
}
export function pageExcerpt(text:string,query:string){
 const clean=text.replace(/\s+/g,' ').trim();
 const first=query.trim().split(/\s+/)[0]??'';
 const index=clean.toLowerCase().indexOf(first.toLowerCase());
 const start=Math.max(0,index-45);
 return (start?'…':'')+clean.slice(start,start+180)+(start+180<clean.length?'…':'');
}
/** Original topic-finder heuristic, not verified marks or difficulty. */
export function pageDifficulty(text:string):'short'|'extended'{
 const marks=[...text.matchAll(/\b(\d{1,2})\s+marks\b/gi)].map(match=>Number(match[1]));
 const parts=[...text.matchAll(/\((?:i{1,3}|iv|v|[a-d])\)/gi)].length;
 return Math.max(0,...marks)>=30||parts>=3?'extended':'short';
}
export function batchForPage(papers:readonly PaperDocument[],page:number){
 const rows=papers.slice(page*8,(page+1)*8);const selected:PaperDocument[]=[];let bytes=0;
 for(const paper of rows){if(!Number.isSafeInteger(paper.bytes)||paper.bytes<1||paper.bytes>32*1024*1024||bytes+paper.bytes>64*1024*1024)continue;selected.push(paper);bytes+=paper.bytes;}
 return {selected,omitted:rows.length-selected.length};
}
export function questionKey(hit:QuestionHit){return hit.file+'#'+hit.page;}
export function validQuestionHit(hit:QuestionHit,documents:readonly PaperDocument[]){
 const paper=documents.find(doc=>doc.id===hit.file&&doc.kind==='paper');
 return !!paper&&Number.isInteger(hit.page)&&hit.page>=1&&hit.page<=1000&&typeof hit.snippet==='string'&&hit.snippet.length<=300;
}
export function addPracticePage(current:readonly QuestionHit[],hit:QuestionHit,documents:readonly PaperDocument[]){
 if(current.length>=40||!validQuestionHit(hit,documents)||current.some(row=>questionKey(row)===questionKey(hit)))return [...current];
 return [...current,{...hit}];
}
export function practiceList(hits:readonly QuestionHit[],documents:readonly PaperDocument[]){
 const valid=hits.filter(hit=>validQuestionHit(hit,documents));
 return ['Study practice set','Open the linked official paper at the listed page. Check the original question instructions and marks.','',...valid.flatMap((hit,i)=>{
  const paper=documents.find(doc=>doc.id===hit.file)!;
  const schemes=schemeCandidates(paper,documents);
  return [`${i+1}. ${paper.subjectName} · ${paper.year} · ${paper.label} · Page ${hit.page}`,documentUrl(paper)+'#page='+hit.page,
   ...(hit.label?[hit.label]:[]),...(hit.snippet?[hit.snippet]:[]),...schemes.map(s=>'Possible marking scheme (verify paper number): '+documentUrl(s)),''];
 })].join('\n');
}
