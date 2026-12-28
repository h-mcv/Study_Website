/** Split an examination paper and its marking scheme into questions from the
 * PDF text layer, and work out which saved answers belong to which question.
 * Layouts differ between subjects, so everything here is a best effort that the
 * student can override by choosing pages by hand. Positions are fractions of a
 * page measured from the top left. */
import type {PaperDraft} from './paper-workspace.ts';

export type TextLine={page:number;x:number;y:number;text:string};
export type Position={page:number;y:number};
export type Region={start:Position;end:Position};
export type QuestionBlock=Region&{id:string;number:number;section:string;label:string;max:number|null;text:string};
export type PaperStructure={questions:QuestionBlock[];
 /** Section letter to the number of questions a candidate must answer there. */
 rules:Record<string,number>};
export type SchemeBlock=Region&{number:number;text:string};

type Item={str?:unknown;transform?:unknown;width?:unknown;height?:unknown};
/** Maths fonts in some papers report each italic letter twice, and glyphs
 * with no text mapping arrive as replacement characters. */
const readable=(text:string)=>text.replace(/([\u{1D400}-\u{1D7FF}])\1/gu,'$1').replace(/\uFFFD/g,'').replace(/\s+/g,' ').trim();
type View={width:number;height:number;transform?:number[]};

/** Group PDF.js text items into reading lines. */
export function linesFromItems(page:number,items:readonly unknown[],view:View):TextLine[]{
 const t=view.transform??[1,0,0,-1,0,view.height];
 const parts=items.flatMap(raw=>{
  const item=raw as Item;
  if(typeof item.str!=='string'||!item.str.trim()||!Array.isArray(item.transform)||item.transform.length<6)return [];
  const e=Number(item.transform[4]),f=Number(item.transform[5]);
  const x=t[0]!*e+t[2]!*f+t[4]!,y=t[1]!*e+t[3]!*f+t[5]!;
  if(!Number.isFinite(x)||!Number.isFinite(y))return [];
  return [{str:item.str,x,y,width:Number(item.width)||0,height:Math.abs(Number(item.height))||10}];
 }).sort((a,b)=>a.y-b.y||a.x-b.x);
 const rows:(typeof parts)[]=[];
 for(const part of parts){
  const row=rows[rows.length-1];
  if(row&&Math.abs(part.y-row[0]!.y)<=Math.max(3,row[0]!.height*.5))row.push(part);else rows.push([part]);
 }
 return rows.map(row=>{
  row.sort((a,b)=>a.x-b.x);
  let text='',right=row[0]!.x;
  for(const part of row){
   if(text&&part.x-right>part.height*.18&&!/\s$/.test(text))text+=' ';
   text+=part.str;right=part.x+part.width;
  }
  return {page,x:Math.max(0,row[0]!.x/view.width),y:Math.max(0,(row[0]!.y-row[0]!.height)/view.height),text:readable(text)};
 }).filter(line=>line.text);
}

type Candidate={index:number;number:number;x:number};
type Style='word'|'dot'|'bare';
/** Some schemes head each page of a table "P1 Q4 Model Solution", or in Irish
 * "P1 C4 Réiteach Samplach". A heading for
 * the other paper is left as it is, so it is not read as a heading. */
const tableHeading=(text:string,paper:number|null)=>{
 const match=/^P\s?([12])\s+(?=(?:Q\s?\d{1,2}\s+Model Solution|C\s?\d{1,2}\s+Réiteach))/.exec(text);
 return match&&(paper===null||Number(match[1])===paper)?text.slice(match[0].length):text;
};
/** "3(a)", "3. (ii)", "Question 1b", "Qu. 1A" or "(continued)": a heading for
 * one part of a question. A lower-case "(a)" is not the word "A". */
const partHeading=(text:string)=>/^(?:\D{0,12}?)\d{1,2}(?:\s*\.?\s*\((?:[a-h]|i{1,3}|iv|vi{0,3})\)|[a-hA-H](?![A-Za-z]))|continued|contd/.test(text);
/** Only the first of a run of headings for one question starts it. */
const starts=(found:Candidate[],lines:readonly TextLine[])=>found.filter((c,i)=>found[i-1]?.number!==c.number||!partHeading(lines[c.index]!.text));
function candidates(lines:readonly TextLine[],style:Style,paper:number|null=null,answerLines=false):Candidate[]{
 const found=lines.flatMap((line,index):Candidate[]=>{
  let match:RegExpExecArray|null=null;
  // Page numbers and footers are not headings.
  if(style!=='dot'&&line.y>.89)return [];
  if(style==='word'){
   // Scheme headings are often centred; only a bare heading counts there.
   if(line.x>.25&&!(line.x<=.55&&/^(?:question|ceist)\s*\d\s?\d?(\s*\(continued\))?$/i.test(line.text)))return [];
   // PDF text sometimes splits "12" into two runs.
   // "Question 1 6 marks" is Question 1 worth 6 marks, so only a bare pair or
   // one followed by a title or a mark total is joined.
   const joined=tableHeading(line.text,paper).replace(/^([Qq]uestion\s*|QUESTION\s*)(\d) (\d)(?=$|\s*\((?:\d{1,3}\s*marks?|continued)|\s+[A-Z])/,'$1$2$3');
   match=/^(?:[Qq]uestion|QUESTION|[Cc]eist|CEIST|Qu?\.?|C(?=\s?\d{1,2}\s+Réiteach))\s*(\d{1,2})(?!\d|\.\d)(.*)$/.exec(joined);
   // A sentence that merely mentions a question is not a heading.
   // "Question 1b" heads one part of Question 1.
   if(match&&!/^\s*($|[.:(\-–—]|[A-ZÁÉÍÓÚ\d])|^[a-h](?![A-Za-z])/.test(match[2]!))return [];
  }else if(style==='dot'){
   if(line.x>.2)return [];
   match=/^(\d{1,2})\s?\.(?!\d)/.exec(line.text);
  }else{
   if(line.x>.12)return [];
   match=/^(\d{1,2})(?:$|\s+(?=[(A-Z])|\s*(?=\((?:[a-h]|i)\)))/.exec(line.text);
  }
  const number=match?Number(match[1]):0;
  return number>=1&&number<=40?[{index,number,x:line.x}]:[];
 });
 if(style==='word'){
  // Table headings repeat on every page of a question, so the first is its start.
  // Where a scheme has them, "Q1:" for a quartile and the like are not headings.
  const headed=found.filter(c=>/^(?:Q\s?\d{1,2}\s+Model Solution|C\s?\d{1,2}\s+Réiteach)/.test(tableHeading(lines[c.index]!.text,paper)));
  return headed.length<2?starts(found,lines):headed.filter((c,i)=>headed[i-1]?.number!==c.number);
 }
 if(!found.length)return found;
 // Numbered lists inside a question are indented further than question numbers.
 const sorted=found.map(c=>c.x).sort((a,b)=>a-b);
 const left=sorted.find(x=>found.filter(c=>Math.abs(c.x-x)<=.02).length>=3)??sorted[0]!;
 // Numbered answer lines in a paper repeat question numbers with nothing after.
 const inset=found.filter(c=>c.x<=left+.035),blank=(c:Candidate)=>/^\d{1,2}\s?\.$/.test(lines[c.index]!.text);
 return starts(answerLines?inset.filter(c=>!blank(c)||!inset.some(o=>o.number===c.number&&!blank(o))):inset,lines);
}

/** Follow consecutive numbers from one starting point, allowing a heading or
 * two to be unreadable. */
function follow(list:readonly Candidate[],start:Candidate):Candidate[]{
 const chain=[start];
 let last=start;
 for(;;){
  let next:Candidate|undefined;
  for(let step=1;step<=3&&!next;step++)next=list.find(c=>c.index>last.index&&c.number===last.number+step);
  if(!next)return chain;
  chain.push(next);last=next;
 }
}
/** The longest run wins; of equal runs the later one, because instruction
 * lists and contents pages come first. */
function bestChain(list:readonly Candidate[],starts:(c:Candidate)=>boolean,score:(chain:Candidate[])=>number=chain=>chain.length):Candidate[]{
 let best:Candidate[]=[],bestScore=0;
 for(const start of list.filter(starts)){
  const chain=follow(list,start),value=score(chain);
  if(value>=bestScore&&value>0){best=chain;bestScore=value;}
 }
 return best;
}

const sectionPattern=/^(?:section|roinn)\s+([A-E]|[1-9]|IV|III|II|I)(?![A-Za-z0-9])/i;
const sectionOf=(line:TextLine)=>line.text.length<=90?sectionPattern.exec(line.text)?.[1]?.toUpperCase()??'':'';
const words:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};
const before=(a:Position,b:Position)=>a.page<b.page||a.page===b.page&&a.y<b.y;
// Running footers are not part of a question or its scheme.
const textBetween=(lines:readonly TextLine[],region:Region)=>lines.filter(line=>line.y<=.915&&!before(line,region.start)&&before(line,region.end)).map(line=>line.text).join('\n');

export type PaperPart={word:'paper'|'part';number:1|2}|{word:'section';name:string};
/** "Paper Two", "Part 1" or a later "Section 2" or "Section B & C" from a
 * catalogue label. */
export function paperPart(label:string):PaperPart|null{
 const match=/\b(paper|part)[\s-]*(one|two|1|2)\b/i.exec(label);
 if(match)return {word:match[1]!.toLowerCase() as 'paper'|'part',number:/^(one|1)$/i.test(match[2]!)?1:2};
 const section=/\bsection\s*([b-e2-9])(?![a-z0-9])/i.exec(label)?.[1];
 return section?{word:'section',name:section.toUpperCase()}:null;
}

export function segmentPaper(input:readonly TextLine[],pageCount:number):PaperStructure{
 const lines=[...input].sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x);
 const styles=(['word','dot','bare'] as const).map(style=>candidates(lines,style,null,true));
 // Explicit "Question N" headings are trusted when there are at least two.
 let chain=bestChain(styles[0]!,()=>true);
 // The numbers down the side of a program listing are not questions, so a lone
 // "Question 16" keeps everything printed under it.
 const only=chain.length===1&&chain[0]!.number>=10&&/^question\s*\d\d$/i.test(lines[chain[0]!.index]!.text)?chain[0]!.index:Infinity;
 if(chain.length<2){
  const other=[bestChain(styles[1]!,()=>true),bestChain(styles[2]!,()=>true)].sort((a,b)=>b.length-a.length)[0]!;
  if(other.length>chain.length&&other[0]!.index<only)chain=other;
 }
 // Some papers restart at 1 in a later section.
 const pool=styles.find(list=>chain.length&&list.includes(chain[0]!))??[];
 for(let guard=0;guard<6&&chain.length;guard++){
  const last=chain[chain.length-1]!;
  const restart=bestChain(pool.filter(c=>c.index>last.index),c=>c.number===1&&lines.slice(last.index+1,c.index+1).some(line=>!!sectionOf(line)));
  if(!restart.length)break;
  chain=[...chain,...restart];
 }
 const sectionLines=lines.flatMap((line,index)=>sectionOf(line)?[{index,section:sectionOf(line)}]:[]);
 // Where each section numbers from 1 again, the longest run may be a middle
 // section. Runs found section by section are used when they only add to it.
 const bySection=sectionLines.flatMap((heading,i)=>{
  if(sectionLines[i-1]?.section===heading.section)return [];
  const next=sectionLines.find(s=>s.index>heading.index&&s.section!==heading.section)?.index??lines.length;
  const run=bestChain(pool.filter(c=>c.index>heading.index&&c.index<next),c=>c.number===1);
  return run.length>1?run:[];
 });
 if(bySection.length>chain.length&&chain.every(c=>bySection.includes(c))&&bySection.filter(c=>c.number===1).length>1)chain=bySection;
 const rules:Record<string,number>={},totals:Record<string,number>={};
 let section='';
 for(const line of lines){
  if(sectionOf(line)){section=sectionOf(line);const total=/\((\d{2,3})\s*marks?\)/i.exec(line.text);if(total)totals[section]=Number(total[1]);}
  const rule=/\banswer\s+(?:any\s+)?(one|two|three|four|five|six|seven|eight|nine|ten|\d)\s+(?:of the\s+)?questions?\b(.*)/i.exec(line.text);
  // "three questions from Section A and five from Section B" is repeated
  // under each section heading, where it is unambiguous.
  if(rule&&section&&!/\bsection\s+[a-e1-9]\b/i.test(rule[2]!))rules[section]=words[rule[1]!.toLowerCase()]??Number(rule[1]);
 }
 const end:Position={page:pageCount+1,y:0};
 const numbers=chain.map(c=>c.number);
 const questions=chain.map((candidate,order):QuestionBlock=>{
  const line=lines[candidate.index]!;
  const own=[...sectionLines].reverse().find(s=>s.index<=candidate.index)?.section??'';
  const nextQuestion=chain[order+1];
  const limit=nextQuestion?nextQuestion.index:lines.length;
  const heading=sectionLines.find(s=>s.index>candidate.index&&s.index<limit&&s.section!==own);
  const stop=heading?lines[heading.index]!:nextQuestion?lines[nextQuestion.index]!:null;
  const region={start:{page:line.page,y:Math.max(0,line.y-.008)},end:stop?{page:stop.page,y:Math.max(0,stop.y-.008)}:end};
  const text=textBetween(lines,region);
  const printed=/\((\d{1,3})\s*marks?\)/i.exec(text.split('\n').slice(0,3).join(' '));
  const repeated=numbers.filter(n=>n===candidate.number).length>1;
  return {...region,id:(repeated&&own?own+'-':'')+candidate.number+(repeated&&!own?'-'+order:''),number:candidate.number,section:own,
   label:'Question '+candidate.number,max:printed?Number(printed[1]):null,text};
 });
 for(const question of questions){
  const total=totals[question.section],choose=rules[question.section];
  if(question.max===null&&total&&choose&&Number.isInteger(total/choose))question.max=total/choose;
 }
 return {questions,rules};
}

const common=new Set('about above answer answers award awarded before below between candidate candidates correct describe either example examination explain following information marking marks outline question questions section should state study their there these those using which would write written your'.split(' '));
const terms=(text:string)=>new Set(text.toLowerCase().match(/\p{L}{5,}/gu)?.filter(word=>!common.has(word))??[]);
/** How much of a question's own wording its scheme block repeats. */
export function sharedWording(question:string,block:string):number{
 const wanted=terms(question.slice(0,1500)),found=terms(block);
 if(wanted.size<3)return 0;
 let shared=0;for(const word of wanted)if(found.has(word))shared++;
 return shared/wanted.size;
}
const largestBlock=30_000,expectedWording=.45;
/** The mark total a scheme heading states, as in "Question 2 (10 marks)". */
const statedMarks=(text:string)=>{
 const found=/^(?:P\s?[12]\s+)?(?:question|ceist|Q\.?)\s*\d{1,2}(?!\d)\s*(?:model solution)?\s*[–—:-]?\s*\(?\s*(\d{1,3})\s*marks?\b/i.exec(text);
 return found?Number(found[1]):null;
};

/** The letter or number a scheme section heading opens, or ''. */
const schemeSection=(text:string)=>
 /^(?:SECTION|Section|ROINN|Roinn)\s+([A-E])(?![A-Za-z0-9])\s*(?:$|[:–—-]|\(?\d{2,3}\s*(?:marks|Marks|MARKS|marc|Marc|MARC)|[A-ZÁÉÍÓÚ]{4}|.{0,60}\s\(?\d{2,3}\s*(?:marks|marc)\)?$)/.exec(text)?.[1]
 ??/^(?:Cuid|Part)\s+([B-E])\s*\(\s*\d{1,3}\s*(?:mharc|marc|marks)/.exec(text)?.[1]
 ??/^(?:SECTION|ROINN)\s+([1-9])\s*(?:$|[:–—-])/.exec(text)?.[1]??'';
/** The words of a listening test, printed after the answers. */
const transcript=(text:string)=>/^(?:(?:cd|tape|listening)\s*)?(?:transcript|script cd|cd script)\b/i.test(text);

/** A later section, an appendix or the Irish bonus tables: nothing from there
 * on belongs to the question above, which sits in section `own`. */
const closes=(text:string,own:string,last:boolean)=>{
 if(/^(appendix\b|aguisín\b|marcanna breise|(?:section\s+[a-e]\s+)?(?:reading|listening|aural) comprehension\s*[-–—(]\s*\d{2,3}\s*marks?\b|schriftliche produktion|triail chluastuisceana|léamhthuiscint\b.*\d marc)/i.test(text)||transcript(text))return true;
 // "Cuid II ... 100 marc" after the last question heads the next part.
 if(last&&/^(?:cuid|part)\s+(?:II|III|IV)\b.*\d{2,3}\s*(?:marc|marks)/i.test(text))return true;
 const next=schemeSection(text);
 if(!next)return false;
 // After the last question, an earlier letter starts something else too.
 if(last&&/[B-E]/.test(own)&&/[A-E]/.test(next)&&next<own)return true;
 return /\d/.test(next)?!own||/\d/.test(own)&&next>own:next>(/\d/.test(own)?'A':own||'A');
};

/** Find each paper question inside its scheme, in the paper's order. A block is
 * returned only when the heading is explicit or the wording agrees; a wrong
 * scheme is worse than none. `whole` is all of the scheme that belongs to this
 * paper, for short schemes that cannot be divided. */
export function segmentScheme(input:readonly TextLine[],pageCount:number,questions:readonly {number:number;text:string;max?:number|null;section?:string}[],part:PaperPart|null):{blocks:(SchemeBlock|null)[];whole:string}{
 const numbers=questions.map(q=>q.number);
 let lines=[...input].sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x);
 let end:Position={page:pageCount+1,y:0};
 const spoken=lines.findIndex(line=>line.page>3&&transcript(line.text));
 if(spoken>0){end={page:lines[spoken]!.page,y:lines[spoken]!.y};lines=lines.slice(0,spoken);}
 if(part&&part.word!=='section'){
  // Combined schemes print divider pages or headers for each paper.
  const divider=(line:TextLine)=>{
   const m=(part.word==='paper'?/^(?:.*[–—-]\s*)?(?:paper|páipéar)\s+(one|two|1|2|a haon|a dó)(?:\s*:\s*marking scheme)?$/i
    :/^(?:part|cuid)\s+(one|two|1|2|a haon|a dó)(?:\s*[–—:-].*)?$/i).exec(line.text);
   return m&&line.y<.89?/^(one|1|a haon)$/i.test(m[1]!)?1:2:null;
  };
  let from=lines.findIndex(line=>divider(line)===part.number);
  let to=lines.findIndex((line,i)=>i>from&&divider(line)!==null&&divider(line)!==part.number);
  if(part.word==='part'){
   // Some schemes head Part One only; Part Two then starts at Section 1.
   const one=lines.findIndex(line=>divider(line)===1);
   const next=one<0?-1:lines.findIndex((line,i)=>i>one&&(divider(line)===2||/^(?:section|roinn)\s+(1|a)\b/i.test(line.text)));
   if(one>=0&&next>=0){
    if(part.number===1){from=one;to=next;}else if(from<0){from=next;to=-1;}
   }
  }
  if(from>=0){
   if(to>from)end={page:lines[to]!.page,y:lines[to]!.y};
   lines=lines.slice(from,to>from?to:undefined);
  }
 }
 const whole=lines.map(line=>line.text).join('\n');
 const word=candidates(lines,'word',part?.word==='paper'?part.number:null),dot=candidates(lines,'dot'),bare=candidates(lines,'bare');
 const combined=[...word,...dot,...bare].sort((a,b)=>a.index-b.index);
 const wanted=new Set(numbers),first=numbers[0];
 // The text a chain would give each paper question it names.
 const blockText=(chain:readonly Candidate[],i:number)=>lines.slice(chain[i]!.index,Math.min(chain[i+1]?.index??lines.length,chain[i]!.index+400)).map(line=>line.text).join(' ');
 const agreement=(chain:readonly Candidate[])=>{
  const scores=chain.flatMap((c,i)=>{const question=questions.find(q=>q.number===c.number);return question&&terms(question.text).size>=3?[sharedWording(question.text,blockText(chain,i))]:[];});
  return scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:0;
 };
 const matched=(chain:readonly Candidate[])=>new Set(chain.filter(c=>wanted.has(c.number)).map(c=>c.number)).size;
 const value=(chain:readonly Candidate[])=>matched(chain)&&matched(chain)+numbers.length*agreement(chain);
 // A later section that numbers from 1 again must be looked for after its own
 // heading; before it are another section's answers. Summaries repeat the
 // heading, so each occurrence is tried.
 // Each run ends where the scheme goes back to an earlier section.
 const headed=(line:TextLine)=>/^(?:(?:section|roinn)\s+([A-E1-9]|IV|III|II|I)|cuid\s+(IV|III|II|I))(?![a-z0-9])/i.exec(line.text)?.slice(1).find(Boolean)?.toUpperCase();
 const spans:[number,number][]=part?.word==='section'&&first===1
  ?lines.flatMap((line,index):[number,number][]=>{
    if(headed(line)!==part.name)return [];
    const back=lines.findIndex((other,i)=>i>index&&(headed(other)??part.name)<part.name);
    return [[index,back<0?lines.length:back]];
   }):[[-1,lines.length]];
 const sectionLetters=[...new Set(questions.map(q=>q.section??''))];
 let chain:Candidate[]=[],score=0,explicit=false;
 // Summaries come first, so the last run holding most of the paper is used.
 for(const [start,stop] of [...spans].reverse()){
  for(const list of [word,dot,bare,combined]){
   const found=bestChain(list.filter(c=>c.index>start&&c.index<stop),c=>c.number===first,value),next=value(found);
   if(next>score){chain=found;score=next;explicit=list===word;}
  }
  if(matched(chain)*2>numbers.length)break;
 }
 // Without "Question N" headings, numbered notes look like questions. Notes are
 // not headed "1 (a)", so a long opening run mostly headed that way is accepted
 // when the scheme numbers from 1 only once. Language schemes, which restart for
 // each section, stay with the wording check.
 const section=questions[0]?.section??'',opening=new Set(questions.filter(q=>(q.section??'')===section).map(q=>q.number));
 const lettered=chain.filter(c=>partHeading(lines[c.index]!.text));
 const runs=combined.filter(c=>partHeading(lines[c.index]!.text));
 const everyPart=(section===''||section==='A')&&opening.size>=8&&[...opening].every(n=>chain.some(c=>c.number===n))&&lettered.length*2>=chain.length
  &&runs.filter((c,i)=>c.number===first&&(!i||runs[i-1]!.number!==first&&runs[i-1]!.index!==c.index)).length===1;
 if(!explicit&&!everyPart&&agreement(chain)<expectedWording)chain=[];
 // Sections that restart at 1 continue after the first run.
 for(let guard=0;guard<6&&chain.length;guard++){
  if(numbers.filter(n=>n===1).length<=chain.filter(c=>c.number===1).length)break;
  const last=chain[chain.length-1]!;
  const restart=bestChain(combined.filter(c=>c.index>last.index),c=>c.number===1,value);
  if(!restart.length)break;
  chain=[...chain,...restart];
 }
 // Another section of the same scheme also has a Question 1. When most of the
 // stated totals disagree with the paper, this is the wrong run of headings.
 // One or two misprinted totals are left alone.
 const totals=chain.flatMap(c=>{
  const max=questions.find(q=>q.number===c.number)?.max,stated=statedMarks(lines[c.index]!.text);
  return max&&stated?[max===stated]:[];
 });
 if(totals.filter(same=>!same).length*2>totals.length)chain=[];
 // Where the paper numbers each section from 1 and the scheme heads the same
 // sections, each section's answers are looked for under its own heading.
 let bySection:(Candidate|undefined)[]|null=null;
 if(sectionLetters.length>1&&sectionLetters.every(Boolean)&&wanted.size<numbers.length){
  const found=new Map<string,Candidate[]>();
  for(const section of sectionLetters){
   const own=questions.filter(q=>(q.section??'')===section);
   let most=0;
   lines.forEach((line,from)=>{
    if(headed(line)!==section)return;
    let to=lines.findIndex((other,i)=>i>from&&(headed(other)??section)!==section);
    if(to<0)to=lines.length;
    for(const list of [word,dot,bare,combined]){
     const run=bestChain(list.filter(c=>c.index>from&&c.index<to),c=>c.number===own[0]!.number).filter(c=>own.some(q=>q.number===c.number));
     const wording=run.reduce((sum,c,i)=>sum+sharedWording(own.find(q=>q.number===c.number)!.text,
      lines.slice(c.index,Math.min(run[i+1]?.index??to,c.index+40)).map(l=>l.text).join(' ')),0);
     const worth=run.length&&run.length+wording/run.length;
     if(worth>=most&&worth>0){most=worth;found.set(section,run);}
    }
   });
  }
  const assigned=questions.map(q=>found.get(q.section??'')?.find(c=>c.number===q.number));
  const count=assigned.filter(Boolean).length;
  if(count*10>=numbers.length*7&&count>=matched(chain)){bySection=assigned;chain=assigned.filter((c):c is Candidate=>!!c).sort((a,b)=>a.index-b.index);}
 }
 const used=new Set<Candidate>();
 const blocks=numbers.map((number,order)=>{
  const candidate=bySection?bySection[order]:chain.find(c=>c.number===number&&!used.has(c));
  if(!candidate)return null;
  used.add(candidate);
  const line=lines[candidate.index]!,next=chain[chain.indexOf(candidate)+1];
  let section='';
  for(let i=candidate.index;i>=0&&!section;i--)section=schemeSection(lines[i]!.text);
  // Nothing follows the last question in the run, so numbering that starts
  // again (another paper section, or notes per question) also ends it.
  const restart=next?undefined:word.find(c=>c.index>candidate.index&&c.number<number&&Math.abs(c.x-candidate.x)<=.03&&word.some(o=>o.index===candidate.index));
  const closing=lines.findIndex((other,i)=>i>candidate.index&&i<(next?.index??lines.length)&&closes(other.text,section,!next||!wanted.has(next.number)));
  const until=restart&&(closing<0||restart.index<closing)?restart.index:closing;
  const stop=until>=0?lines[until]:next&&lines[next.index];
  const region={start:{page:line.page,y:Math.max(0,line.y-.008)},end:stop?{page:stop.page,y:Math.max(0,stop.y-.008)}:end};
  const text=textBetween(lines,region);
  // Some writing schemes only print each title again: there is nothing to mark by.
  const plain=(value:string)=>value.toLowerCase().replace(/\s+/g,' ').trim(),asked=plain(questions[order]!.text);
  // Longer blocks stay: a chosen option may be marked in bold on the page.
  const printed=text.split('\n');
  if(printed.length<=2&&printed.every(line=>asked.includes(plain(line))))return null;
  return text.length>largestBlock?null:{...region,number,text};
 });
 return {blocks,whole};
}

const flat=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
/** Some archive files are filed under the wrong subject, year or level. Read
 * the scheme's cover and say so; a scanned cover with no text cannot be told. */
export function schemeMismatch(lines:readonly TextLine[],paper:{subjectName:string;year:number;level:string;language:string}):string|null{
 const cover=lines.filter(line=>line.page<=2).map(line=>line.text).join(' ');
 const first=flat(lines.filter(line=>line.page===1).map(line=>line.text).join(' ')).replace(/(\d) (?=\d)/g,'$1');
 const years:string[]=first.match(/\b20\d\d\b/g)??[];
 if(years.length&&!years.includes(String(paper.year)))return 'its cover says '+years[0]+', not '+paper.year;
 const has=(level:string)=>first.includes(level+' level');
 const other=paper.level==='higher'?'ordinary':paper.level==='ordinary'?'higher':null;
 if(other&&has(other)&&!has(paper.level))return 'its cover says '+(other==='higher'?'Higher':'Ordinary')+' Level';
 const words=flat(paper.subjectName).split(' ').filter(word=>word.length>3&&word!=='studies');
 if(paper.language==='english-version'&&words.length&&first.includes('marking scheme')&&!first.includes('marcala')&&!words.some(word=>flat(cover).replace(/ /g,'').includes(word)))return 'its cover does not mention '+paper.subjectName;
 return null;
}

/** Page slices covered by a region, skipping slivers. */
export function regionSlices(region:Region,pageCount:number){
 const slices:{page:number;top:number;bottom:number}[]=[];
 for(let page=Math.max(1,region.start.page);page<=Math.min(pageCount,region.end.page);page++){
  const top=page===region.start.page?region.start.y:0,bottom=page===region.end.page?region.end.y:1;
  if(bottom-top>.06)slices.push({page,top,bottom});
 }
 return slices;
}

export type AnswerSet={boxes:{page:string;x:number;y:number;value:string|boolean}[];strokes:{id:string;page:string;color:string;width:number;points:[number,number][]}[];
 /** Writing that could not be tied to any question. */
 unassigned:number};
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:0;

/** Divide a saved draft between question regions. Added pages belong to the
 * question at the foot of the page before them, unless their text names one. */
export function assignAnswers(draft:PaperDraft,regions:readonly (Region&{number:number})[]):{byQuestion:AnswerSet[];unassigned:number}{
 const byQuestion=regions.map(():AnswerSet=>({boxes:[],strokes:[],unassigned:0}));
 let unassigned=0;
 const at=(position:Position)=>regions.findIndex(r=>!before(position,{page:r.start.page,y:r.start.y})&&before(position,r.end));
 const previous=new Map<string,number>();let last=0;
 for(const id of draft.data.pageOrder){if(id.startsWith('pdf-'))last=Number(id.slice(4));else previous.set(id,last);}
 function place(pageId:string,y:number,text:string):number{
  if(pageId.startsWith('pdf-'))return at({page:Number(pageId.slice(4)),y:y/100+.012});
  const named=/^\s*(?:q(?:uestion)?\.?\s*)(\d{1,2})\b/i.exec(text);
  if(named){const index=regions.findIndex(r=>r.number===Number(named[1]));if(index>=0)return index;}
  const page=previous.get(pageId);
  return page?at({page,y:.985}):-1;
 }
 // A heading typed on an added page claims the other writing on that page.
 const claimed=new Map<string,number>();
 for(const box of draft.data.boxes){
  if(typeof box.page!=='string'||box.page.startsWith('pdf-')||typeof box.value!=='string'||!/^\s*q/i.test(box.value))continue;
  const index=place(box.page,0,box.value);if(index>=0&&!claimed.has(box.page))claimed.set(box.page,index);
 }
 for(const box of draft.data.boxes){
  if(typeof box.page!=='string'||!(box.value===true||typeof box.value==='string'&&box.value.trim()))continue;
  const value=box.value as string|true;
  const index=claimed.get(box.page)??place(box.page,num(box.y),typeof value==='string'?value:'');
  if(index<0)unassigned++;else byQuestion[index]!.boxes.push({page:box.page,x:num(box.x),y:num(box.y),value});
 }
 for(const raw of draft.data.strokes){
  const stroke=raw as {id?:unknown;page?:unknown;color?:unknown;width?:unknown;points?:unknown};
  if(!stroke||typeof stroke.page!=='string'||!Array.isArray(stroke.points)||!stroke.points.length)continue;
  const points=stroke.points.filter((p):p is [number,number]=>Array.isArray(p)&&typeof p[0]==='number'&&typeof p[1]==='number'&&Number.isFinite(p[0])&&Number.isFinite(p[1]));
  if(!points.length)continue;
  const index=claimed.get(stroke.page)??place(stroke.page,points.reduce((sum,p)=>sum+p[1],0)/points.length,'');
  if(index<0)unassigned++;else byQuestion[index]!.strokes.push({id:String(stroke.id??''),page:stroke.page,color:String(stroke.color??'#20202b'),width:num(stroke.width)||2,points});
 }
 return {byQuestion,unassigned};
}
