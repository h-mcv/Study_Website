import type {PaperDocument} from '../papers/paper-catalogue.ts';

/** The archive has no listening flag, so this follows how the SEC splits each
 * subject: a separate aural paper for most Leaving Cert languages, the
 * Cluastuiscint inside Irish Paper One and Foundation, and a listening section
 * inside the Junior Cycle language, Irish and Music papers. */
export function listeningNote(doc:PaperDocument):string|null{
 if(doc.kind!=='paper'||doc.generated)return null;
 if(/\baural\b/i.test(doc.label))return 'This is the aural (listening) paper.';
 if(doc.cycle==='lc'&&doc.subjectId==='irish'&&/\bpaper one\b|foundation level/i.test(doc.label))return 'The Cluastuiscint (listening test) is part of this paper.';
 if(doc.cycle==='jc'&&['french','german','italian','spanish','irish','music'].includes(doc.subjectId))return 'This paper includes a listening section.';
 return null;
}
export const listeningPapers=(docs:readonly PaperDocument[])=>docs.filter(doc=>listeningNote(doc)!==null);
export const paperLink=(doc:PaperDocument)=>'/past-papers?paper='+encodeURIComponent(doc.id);
/** Only an id that is really in the loaded catalogue can be opened by a link. */
export function linkedPaper(search:string,docs:readonly PaperDocument[]){
 const id=new URLSearchParams(search).get('paper');
 return id?docs.find(doc=>doc.id===id&&!doc.generated)??null:null;
}
export function describeListeningKey(key:string){
 const [cycle,subject='',year='']=key.split('/');
 return (cycle==='jc'?'Junior Cycle ':'')+subject.replaceAll('-',' ').replace(/^./,c=>c.toUpperCase())+' '+year;
}
