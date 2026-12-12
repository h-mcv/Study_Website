import {isRecord} from '../../data/legacy-snapshot.ts';
import {type ClassCoverage} from './class-coverage.ts';

export type BookIdentity={id:string;title:string;edition:string;publisher:string;subject:string;cycle:'lc'|'jc';isbn?:string;source:string};
export type OutlineTemplate={version:1;book:string;edition:string;chapters:{title:string;sections:string[];topicLabels?:{section:string;tags:string[]}[]}[]};
/** Publisher/library-verified bibliographic metadata only. No textbook pages,
 * copied contents tables, exercise text, or claim of publisher endorsement. */
export const BOOK_CATALOGUE:readonly BookIdentity[]=[
 {id:'fam-3',title:'Fundamental Applied Maths',edition:'3rd edition',publisher:'Folens',subject:'Applied Maths',cycle:'lc',isbn:'9781780909769',source:'https://catalogue.nli.ie/Record/vtls000844190'},
 {id:'physics-book',title:'The Physics Book',edition:'New specification (confirm edition)',publisher:'CJ Fallon',subject:'Physics',cycle:'lc',source:'https://www.cjfallon.ie/book/the-physics-book-pack/'},
 {id:'fusion',title:'Fusion',edition:'Confirm edition',publisher:'Educate.ie',subject:'Physics',cycle:'lc',source:'https://educate.ie/fusion'},
 {id:'essential-science-3',title:'Essential Science',edition:'3rd edition',publisher:'Folens',subject:'Science',cycle:'jc',source:'https://folens.ie/pages/essential-science'},
 {id:'level-up-1',title:'Level Up 1',edition:'Confirm edition',publisher:'Educate.ie',subject:'Maths',cycle:'jc',source:'https://educate.ie/product/level-up-1-junior-cycle-maths/'},
 {id:'maths-in-action-1',title:'Maths in Action 1',edition:'Confirm edition',publisher:'Educate.ie',subject:'Maths',cycle:'jc',source:'https://educate.ie/maths-in-action-1'},
 {id:'maths-in-action-2',title:'Maths in Action 2',edition:'Confirm edition',publisher:'Educate.ie',subject:'Maths',cycle:'jc',source:'https://educate.ie/maths-in-action-2'},
 {id:'maths-in-action-3',title:'Maths in Action 3',edition:'Confirm edition',publisher:'Educate.ie',subject:'Maths',cycle:'jc',source:'https://educate.ie/maths-in-action-3'}
];
const label=(v:unknown,max=200):v is string=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!Array.from(v).some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
const norm=(s:string)=>s.trim().replace(/\s+/g,' ').toLowerCase();
export const learningTopicKey=(value:string)=>value.normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const validLearningTopicTags=(v:unknown):v is string[]=>Array.isArray(v)&&v.length<=20&&v.every(s=>label(s,160)&&!!learningTopicKey(s))&&new Set(v.map(learningTopicKey)).size===v.length;
export function decodeOutlineTemplate(raw:unknown):OutlineTemplate|null{
 if(!isRecord(raw)||raw.version!==1||!label(raw.book)||!label(raw.edition,100)||!Array.isArray(raw.chapters)||!raw.chapters.length||raw.chapters.length>50)return null;
 const chapters:OutlineTemplate['chapters']=[],seen=new Set<string>();
 for(const c of raw.chapters){
  if(!isRecord(c)||!label(c.title)||seen.has(norm(c.title))||!Array.isArray(c.sections)||!c.sections.length||c.sections.length>80||!c.sections.every(s=>label(s))||new Set(c.sections.map(s=>norm(s))).size!==c.sections.length)return null;
  const topicLabels:{section:string;tags:string[]}[]=[],labelled=new Set<string>();
  if(c.topicLabels!==undefined){
   if(!Array.isArray(c.topicLabels)||c.topicLabels.length>c.sections.length)return null;
   for(const mapping of c.topicLabels){
    if(!isRecord(mapping)||!label(mapping.section)||labelled.has(norm(mapping.section))||!validLearningTopicTags(mapping.tags)||!mapping.tags.length)return null;
    const section=c.sections.find(s=>norm(s)===norm(mapping.section as string));if(!section)return null;
    labelled.add(norm(section));topicLabels.push({section:section.trim(),tags:mapping.tags.map(t=>t.trim())});
   }
  }
  seen.add(norm(c.title));chapters.push({title:c.title.trim(),sections:c.sections.map(s=>s.trim()),...(topicLabels.length?{topicLabels}:{})});
 }
 if(JSON.stringify(chapters).length>80000)return null;
 return {version:1,book:raw.book.trim(),edition:raw.edition.trim(),chapters};
}
/** Export only explicitly selected bibliographic and original outline metadata.
 * Explicit opt-in can include reviewed topic labels. Never include IDs,
 * progress, deck links, marks, source excerpts or questions. */
export function exportOutlineTemplate(coverage:ClassCoverage|null|undefined,subjectId:string,book:string,edition:string,includeTopicLabels=false){
 const chapters=coverage?.chapters.filter(c=>c.subjectId===subjectId&&c.book===book&&c.edition===edition).map(c=>{const topicLabels=includeTopicLabels?c.sections.filter(s=>s.topicTags?.length).map(s=>({section:s.title,tags:[...s.topicTags!]})):[];return {title:c.title,sections:c.sections.map(s=>s.title),...(topicLabels.length?{topicLabels}:{})};})??[];
 return decodeOutlineTemplate({version:1,book,edition,chapters});
}
export function parseOutlineTemplate(text:string){
 if(text.length>85000)return null;
 try{return decodeOutlineTemplate(JSON.parse(text));}catch{return null;}
}
export function outlineIdentity(subjectId:string,book:string,edition:string,title:string){
 return JSON.stringify([subjectId,norm(book),norm(edition),norm(title)]);
}
