/** Checks for the mistakes real generated papers made. They read plain text
 * and counts only, so they can be tested without a browser. */
export type QuestionContent={text:string;drawing:boolean;table:boolean;marks:string[]};

const noun='(?:diagram|graph|figure|chart|map|photograph|photo|picture|image|illustration|drawing|cartoon|graphic|table)';
const patterns=[
 new RegExp(String.raw`\b(?:the|this|these|following)\s+(?:[\w:-]+\s+){0,3}?(${noun})s?\s+(?:(?:shown|provided|given|printed|supplied)\s+)?(?:below|above|opposite|overleaf)\b`,'gi'),
 new RegExp(String.raw`\b(?:shown|given)\s+(?:in|on)\s+the\s+(diagram|graph|figure|chart|map|photograph|picture|image)\b`,'gi'),
 new RegExp(String.raw`\baccompanying\s+(?:[\w:-]+\s+){0,2}?(${noun})`,'gi'),
 new RegExp(String.raw`(?:^|[.:]\s+)The\s+(diagram|graph|figure)\s+shows\b`,'g'),
 /\b(?:examine|study|refer to|using|on)\s+(?:the|this)\s+[^.]{0,60}?\b(ordnance survey|OS map|aerial photograph|satellite image)/gi,
 /\b(Fig(?:ure|\.))\s+[A-Z]?-?\d/g
];
/** The kind of stimulus a question mentions but does not contain, or null. */
export function missingReference(question:Pick<QuestionContent,'text'|'drawing'|'table'>){
 const text=question.text.replace(/\s+/g,' ');
 for(const pattern of patterns)for(const match of text.matchAll(pattern)){
  let kind=match[1]!.toLowerCase();
  // "Draw the diagram below" asks for one rather than supplying one.
  if(kind!=='table'&&/\b(?:draw|sketch|plot|construct)\b[^.]{0,30}$/i.test(text.slice(0,match.index+match[0].toLowerCase().indexOf(kind))))continue;
  if(kind.startsWith('fig'))kind='figure';
  const present=kind==='table'?question.table:['chart','graph','figure','graphic'].includes(kind)?question.drawing||question.table:question.drawing;
  if(!present)return kind==='ordnance survey'||kind==='os map'?'Ordnance Survey map':kind;
 }
 return null;
}
export const missingNotice=(kind:string)=>'StudyLC note: this practice paper does not include the '+kind+' mentioned in this question. Skip the parts that need it or choose another question.';
/** Parts that add up to less than the question is worth. Internal choice can
 * legitimately print more, so only a shortfall is reported. */
export function marksShortfall(rule:string,groupSize:number,marks:readonly string[]){
 const worth=groupSize>1?Number(/(\d+) marks each/.exec(rule)?.[1]):0;
 const printed=marks.reduce((n,m)=>n+Number(/^\W*(\d+)\s*(?:m|marks?|mharc)?\W*$/i.exec(m.trim())?.[1]??0),0);
 return worth&&printed&&printed<worth?{worth,printed}:null;
}
// Generated papers must never pass as State Examinations Commission documents.
export const officialBranding=/state examinations commission|coimisi[uú]n na scr[uú]duithe|leaving certificate examination,?\s*20\d\d|^\s*(?:centre stamp|examination number)\s*:?\s*$|^\s*(?:monday|tuesday|wednesday|thursday|friday),?\s+\d{1,2}\s+june\b/i;
