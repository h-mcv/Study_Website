import { readDate, dayLabel } from '../planner/planner-model.ts';

export const sourceTypes=['book','website','journal','report','video','official'] as const;
export type SourceType=typeof sourceTypes[number];
export type ReferenceInput={type:SourceType;author:string;citationAuthor:string;year:string;title:string;publisher:string;url:string;accessed:string;volume:string;issue:string;pages:string};
export type Reference={bibliography:string;inText:string;sortKey:string};

function field(raw:string,label:string,max:number){
  if(typeof raw!=='string'||raw.length>max||Array.from(raw).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127))throw new Error('Invalid '+label+'.');
  return raw.trim().replace(/\s+/g,' ');
}
function fullStop(text:string){return /[.!?]$/.test(text)?text:text+'.';}
export function formatReference(input:ReferenceInput):Reference{
  if(!sourceTypes.includes(input.type))throw new Error('Choose a supported source type.');
  const author=field(input.author,'author',300),citationAuthor=field(input.citationAuthor,'in-text author',160);
  const title=field(input.title,'title',500),publisher=field(input.publisher,'publisher or publication',250);
  if(!title)throw new Error('Enter the actual source title.');
  const rawYear=field(input.year,'publication year',12);
  if(rawYear&&!/^(?:\d{4}|n\.d\.)$/i.test(rawYear))throw new Error('Enter a four-digit year, n.d., or leave it blank if unknown.');
  const year=rawYear&&rawYear.toLowerCase()!=='n.d.'?rawYear:'n.d.';
  const rawUrl=field(input.url,'URL',1000);
  let url='';
  if(rawUrl){
    try{
      const parsed=new URL(rawUrl);
      if(!['http:','https:'].includes(parsed.protocol)||parsed.username||parsed.password)throw Error();
      url=parsed.href;
    }catch{throw new Error('Enter a valid http or https source URL.');}
  }
  const accessed=field(input.accessed,'access date',10);
  if(accessed&&!readDate(accessed))throw new Error('Choose a valid access date.');
  if((input.type==='website'||input.type==='video')&&!url)throw new Error('Enter the source URL for a website or video.');
  if(input.type==='journal'&&!publisher)throw new Error('Enter the journal name.');
  if(accessed&&!url)throw new Error('An access date requires a source URL.');
  if(citationAuthor&&!author)throw new Error('Enter the source author before using an author abbreviation.');
  const head=author||title;
  let bibliography=author?fullStop(author+' ('+year+') '+title):fullStop(title+' ('+year+')');
  if(input.type==='journal'){
    const volume=field(input.volume,'volume',30),issue=field(input.issue,'issue',30),pages=field(input.pages,'pages',40);
    if(issue&&!volume)throw new Error('Enter the journal volume before its issue.');
    bibliography+=' '+fullStop(publisher+(volume?', '+volume+(issue?'('+issue+')':''):'')+(pages?', pp. '+pages:''));
  }else if(publisher)bibliography+=' '+fullStop(publisher);
  if(input.type==='video')bibliography+=' [Video].';
  if(url)bibliography+=' Available at: '+url+(accessed?' (Accessed: '+dayLabel(accessed)+')':'')+'.';
  // Harvard cites "Joyce, James" as (Joyce, 1914). Only a single "Surname, Name" is shortened.
  const surname=author.split(',').length===2?author.split(',')[0]!.trim():'';
  return {bibliography,inText:'('+(citationAuthor||surname||head)+', '+year+')',sortKey:head.toLocaleLowerCase('en-IE')};
}

export function bibliographyText(references:readonly Reference[]){
  if(references.length>200)throw new Error('Limit the bibliography to 200 entries.');
  const sorted=[...references].sort((a,b)=>a.sortKey.localeCompare(b.sortKey,'en-IE')||a.bibliography.localeCompare(b.bibliography,'en-IE'));
  return sorted.map(item=>item.bibliography).join('\n\n');
}
