import type {PaperDocument} from './paper-catalogue.ts';

// 2026 SEC HL written papers, covers and instructions. Each group records
// available prompts, assessed marks (after choice), and the candidate rule.
// Keep editions separate. Never transfer an HL allocation to another level.
type Group=[heading:string,count:number,credit:number,rule:string];
type Plan={minutes:number;groups:Group[]};
const plan=(minutes:number,...groups:Group[]):Plan=>({minutes,groups});
const choose=(heading:string,count:number,take:number,marks:number):Group=>
 [heading,count,take*marks,(take===count?'Answer all '+count:'Answer '+take+' of '+count)+' ('+marks+' marks each).'];
const all=(heading:string,marks:number):Group=>[heading,1,marks,'Answer all parts.'];
const maths=plan(150,choose('A · Concepts and skills',6,5,30),choose('B · Contexts and applications',4,3,50));
const plans:Record<string,Plan>={
 'ancient-greek':plan(180,['Composition or comprehension',1,50,'Answer A or B.'],['Translation',1,180,'Choose one passage from A and one from B.'],['Prescribed text',1,80,'Answer A or B.'],['Civilisation',1,90,'Answer three parts for 30 marks each.']),
 'irish-1':plan(140,['I · An Chluastuiscint',1,60,'Freagair A, B agus C. Léifidh an múinteoir an script ón scéim mharcála.'],['II · An Cheapadóireacht',1,100,'Roghnaigh ábhar amháin as A, B nó C.']),
 'irish-2':plan(185,['Léamhthuiscint',1,100,'Freagair A agus B.'],['Prós',1,30,'Freagair 2A nó 2B.'],['Filíocht',1,30,'Freagair 3A nó 3B.'],['An Litríocht Bhreise',1,40,'Freagair ceann amháin as A–F.']),
 accounting:plan(180,['1 · Financial accounting',4,120,'Answer 1A or 1B for 120 marks, or two of 2–4 for 60 each.'],choose('2 · Financial accounting',3,2,100),choose('3 · Management accounting',2,1,80)),
 'agricultural-science':plan(150,['A · Short questions',12,100,'Answer ten for 10 marks each. Four questions offer internal choice.'],['B · Extended questions',6,200,'Answer four for 50 marks each. Two questions offer internal choice.']),
 'applied-maths':plan(150,choose('Applied mathematics',10,8,50)),
 art:plan(150,choose('A · Today’s world',7,5,10),choose('B · Europe and the wider world',6,1,50),choose('C · Ireland and its place in the wider world',6,1,50)),
 biology:plan(180,choose('A · Short questions',7,5,20),choose('B · Experiments',3,2,30),choose('C · Extended questions',7,4,60)),
 business:plan(180,choose('1 · Short questions',12,8,10),all('2 · Applied business question on Units 3, 4 and 5',80),['3 · Extended questions',8,240,'Answer four for 60 marks each, including at least one from each part.']),
 chemistry:plan(180,['Experiments and theory',11,400,'Questions 1–3 are experiments, 4–11 theory and calculations. Choose any eight at 50 marks each.']),
 'classical-studies':plan(150,choose('A · Stimulus questions',10,10,20),all('B · Extended answer',120),choose('B · Further extended answer',5,1,80)),
 'computer-science':plan(150,choose('A · Short questions',12,9,6),choose('B · Long questions',3,2,38),['C · Programming',1,80,'Use 90 minutes for A and B and 60 for C. Answer every part using the supplied code.']),
 'construction-studies':plan(180,choose('Construction theory',10,5,60)),
 dcg:plan(180,choose('A · Core short questions',4,3,20),choose('B · Core long questions',3,2,60),choose('C · Applied graphics',5,1,60)),
 engineering:plan(180,choose('Materials and technology',9,6,50)),
 'english-1':plan(170,['I · Comprehending',3,100,'Read the three texts. Answer A on one text and B on another for 50 marks each.'],choose('II · Composing',7,1,100)),
 'english-2':plan(200,['I · Single text',1,60,'Select one question from the prescribed options. Answer on Shakespeare in I or II.'],['II · Comparative study',1,70,'Choose one comparative question from the available modes.'],all('III · Unseen poem',20),['III · Prescribed poetry',1,50,'Choose one of the prescribed poets.']),
 french:plan(150,choose('A · Compréhension écrite',2,2,60),all('B · Production écrite obligatoire',60),choose('B · Production écrite au choix',5,1,40)),
 geography:plan(170,choose('Part one · Short answers',12,10,8),['Part two · Structured and essay questions',24,320,'Answer four for 80 marks each across at least three sections. Physical 1–3, regional 4–6, electives 7–12 and options 13–24.']),
 german:plan(150,all('Text I · Reading',60),choose('Angewandte Grammatik',2,1,25),all('Text II · Reading',60),choose('Äußerung zum Thema',2,1,25),choose('Written production',2,1,50)),
 'home-economics':plan(150,choose('A · Short answers',14,10,6),all('B · Compulsory question',80),choose('B · Further questions',4,2,50),['C · Electives and core',4,80,'Answer one. The textile elective carries 40 instead of 80, giving 280 overall. Follow the coursework eligibility rule.']),
 history:plan(170,all('Documents-based question',100),['Ireland and Europe and the wider world',11,300,'Answer one Irish topic and two different European topics, or three essays from any two topics. Offer all questions per topic.']),
 italian:plan(150,all('A · Journalistic passage',60),['B · Reading',1,60,'Choose one complete option.'],all('C · Short writing',25),all('C · Guided composition',25),choose('C · Composition',2,1,50)),
 japanese:plan(150,...[33,42,45,40,60].map((n,i)=>all('問題 '+(i+1),n))),
 latin:plan(180,['Composition or comprehension',1,75,'Answer A or B.'],['Translation',1,130,'Choose one passage from A and one from B.'],['Prescribed text',1,90,'Answer A or B.'],all('Language',30),['Civilisation',1,75,'Answer three of six parts for 25 marks each.']),
 mandarin:plan(150,['A · Reading',4,80,'Answer all four.'],['B · Writing',2,80,'Choose one option each in questions 5 and 6.']),
 music:plan(90,choose('A · Melody composition',3,1,40),choose('B · Harmony',3,1,60)),
 pe:plan(150,choose('A · Short questions',12,10,8),all('B · Case study',50),choose('C · Long questions',5,3,40)),
 physics:plan(180,choose('A · Experiments',5,3,40),choose('B · Theory and applications',9,5,56)),
 'physics-chemistry':plan(180,['Physics 1–6 and chemistry 7–12',12,400,'Answer six, at least two per subject. Each carries 66 marks. Add one mark to each of the best two in each subject.']),
 'politics-society':plan(150,['A · Short answers',1,50,'Answer ten of fifteen parts for 5 marks each.'],all('B · Data-based questions',150),['C · Discursive essays',5,200,'Answer two for 100 marks each. Question 3 offers two alternatives.']),
 'religious-education':plan(150,choose('Unit one · Section A',2,1,80),choose('Unit two · Sections B–D',3,2,80),choose('Unit three · Sections E–H',4,1,80)),
 spanish:plan(150,['A · Reading comprehension',2,70,'Choose one alternative in 1. Answer both parts of 2.'],all('B · Reading comprehension and writing',100),all('C · Written production',50)),
 technology:plan(150,choose('A · Core short answers',15,12,6),choose('B · Core long answers',2,2,24),choose('C · Options',5,1,40)),
};
export function lcBooklet(p:PaperDocument){
 if(p.kind==="scheme")return languagePlan(p);
 if(p.cycle!=='lc'||p.kind!=='paper'||p.generated)return;
 if(p.level==='foundation'){
  if(p.subjectId==='maths'&&p.year===2026&&p.language==='english-version')return plan(150,choose('A',8,7,30),choose('B',3,2,45));
  if(p.subjectId==='irish'&&(p.year===2025||p.year===2026)&&p.language==='irish-version')return plan(140,all('An Chluastuiscint · Include teacher scripts in the scheme',120),['An Léamhthuiscint',3,150,'Freagair na trí cheist.'],choose('An Scríbhneoireacht',4,2,45));
  return;
 }
 if(p.level==='ordinary'){
  if(p.subjectId==='accounting'&&p.year===2024&&p.language==='english-version')return plans.accounting;
  if(p.year!==2026)return;
  if(p.subjectId==='irish'&&p.language==='irish-version'&&/paper one/i.test(p.label))return plan(110,all('An Chluastuiscint',60),['An Cheapadóireacht',4,100,'Freagair dhá cheist as A–D. 50 marc an ceann.']);
  if(p.subjectId==='french'&&p.language==='bilingual-version')return plan(150,['A · Reading',4,160,'Answer all four.'],['B · Writing',6,60,'Choose any two of 1a, 1b, 2a, 2b, 3a, 3b for 30 marks each.']);
  if(p.language!=='english-version')return;
  if(p.subjectId==='agricultural-science')return plans['agricultural-science'];
  if(p.subjectId==='religious-education')return plan(120,choose('Unit one · Section A',3,1,80),choose('Unit two · Sections B–D',3,2,80),choose('Unit three · Sections E–H',4,1,80));
  if(p.subjectId==='economics')return plan(150,choose('A',10,8,12.5),choose('B',6,4,75));
  if(p.subjectId==='english'&&/paper one/i.test(p.label))return plans['english-1'];
  if(p.subjectId==='english'&&/paper two/i.test(p.label))return plan(200,['Single text',9,60,'Select one text A–I and answer two of four parts for 30 marks each.'],['Comparative study',1,70,'Choose one option.'],all('Unseen poetry',20),['Prescribed poetry',1,50,'Choose one option.']);
  return;
 }
 if(p.level!=='higher')return;
 if(p.subjectId==='irish'&&p.language==='irish-version'){
  if(p.year===2026&&/paper one/i.test(p.label))return plans['irish-1'];
  if(p.year===2025&&/paper two/i.test(p.label))return plans['irish-2'];
  return;
 }
 if(!/^(english|bilingual)(-version)?$/i.test(p.language))return;
 if(p.subjectId==='ancient-greek')return p.year===2024?plans['ancient-greek']:undefined;
 if(p.year!==2026)return;
 let id=p.subjectId;
 if(id==='maths')return /paper (one|two|1|2)\b/i.test(p.label)?maths:undefined;
 if(id==='english')id=/paper (one|1)\b/i.test(p.label)?'english-1':/paper (two|2)\b/i.test(p.label)?'english-2':'';
 if(!Object.hasOwn(plans,id))return;
 return plans[id];
}
export function bookletTotal(p:Plan){return p.groups.reduce((n,g)=>n+g[2],0);}

export function bookletIdentity(p:PaperDocument){
 const b=lcBooklet(p);
 if(!b)return;
 return {minutes:b.minutes,maximum:bookletTotal(b),groups:b.groups};
}

/** True when a heading in the reply names the section the booklet is about to
 * head, so the two are printed as one. */
export function repeatsSection(heading:string,title:string){
 const label=/^\s*(?:section|secci[oó]n|cuid)\s+([a-c]|[1-3]|i{1,3}|iv)(?![\p{L}\p{N}])/iu.exec(heading)?.[1];
 const own=/^\s*(?:text\s+)?([a-c]|[1-3]|i{1,3}|iv)(?:\s*·|\s*$)/i.exec(title)?.[1];
 if(label&&own)return label.toLowerCase()===own.toLowerCase();
 const plain=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\([^)]*\)/g,' ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 return !!plain(heading)&&plain(heading)===plain(title);
}

// Only numbered top-level questions occupy slots. Never silently renumber a
// missing question or shift an answer into another question's position.
export function checkBookletIds(b:Plan,ids:number[],scheme:boolean){
 const count=b.groups.reduce((n,g)=>n+g[1],0);
 if(ids.length!==count||ids.some((v,i)=>v!==i+1))throw Error((scheme?'Marking scheme':'Question paper')+' requires Questions 1–'+count+' in order. Received '+ids.length+' numbered headings.');
}

// These archive entries contain schemes only. Keep them distinct from
// matched-paper templates so neither the prompt nor UI claims a past paper.
const nonCurricular=new Set('bulgarian croatian czech danish dutch estonian finnish hungarian latvian maltese modern-greek romanian slovakian slovenian swedish ukrainian'.split(' '));
export function languagePlan(p:PaperDocument){
 if(p.cycle!=='lc'||p.generated||p.level!=='higher'||p.language!=='english-version'||p.kind!=='scheme'||p.year<2023||p.year>2026)return;
 if(nonCurricular.has(p.subjectId))return plan(180,all('I · Original passage, comprehension and interpretation',30),all('II · Commentary (100–150 words)',30),choose('III · Composition (at least 300 words)',2,1,40));
 if(['polish','portuguese','lithuanian'].includes(p.subjectId))return plan(150,['Reading',2,100,'Answer both texts for 50 marks each.'],['Writing',3,80,'Answer 3, 4 and 5 for 30, 30 and 20 marks. Observe the internal choices.']);
 if(p.subjectId==='arabic')return plan(180,all('Reading',80),choose('Literature',9,4,35),all('Language and grammar',80),['Composition',1,100,'Choose one topic.']);
 if(p.subjectId==='russian')return plan(150,['I · Reading and language awareness',2,120,'Answer both texts for 50 marks each and extended discourse for 20 marks.'],['II · Writing',3,100,'Grammar 30, short cultural essay 30, guided writing 40.']);
}
export function languageReferences(docs:readonly PaperDocument[],subject:string){
 return docs.filter(d=>d.subjectId===subject&&languagePlan(d)&&/\/sec-marking-schemes\/LC\d{3}ALP000EV\.pdf$/i.test(d.id))
  .sort((a,b)=>b.year-a.year).filter((d,i,a)=>!i||d.year!==a[i-1]!.year).slice(0,2);
}
export function technologyBooklet(p:PaperDocument){
 return p.cycle==='lc'&&p.kind==='paper'&&p.level==='higher'&&p.subjectId==='technology'&&p.id==='lc/technology/2026/paper-official-lc065alp014ev.pdf';
}
