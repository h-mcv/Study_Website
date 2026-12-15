import type {UniversityCourse} from './university-model.ts';

export const subjectOptions=[
 {id:'maths',label:'Mathematics'},{id:'irish',label:'Irish'},{id:'english',label:'English'},
 {id:'third-language',label:'Any third language'},{id:'lab-science',label:'Any laboratory science'},
 {id:'biology',label:'Biology'},{id:'chemistry',label:'Chemistry'},{id:'physics',label:'Physics'},{id:'joint-science',label:'Physics and Chemistry'},{id:'agricultural-science',label:'Agricultural Science'},
 {id:'applied-maths',label:'Applied Mathematics'},{id:'computer-science',label:'Computer Science'},{id:'geography',label:'Geography'},
 {id:'french',label:'French'},{id:'german',label:'German'},{id:'spanish',label:'Spanish'},{id:'italian',label:'Italian'},
 {id:'art',label:'Art'},{id:'dcg',label:'Design and Communication Graphics'},{id:'engineering',label:'Engineering'},{id:'technology',label:'Technology'},{id:'construction',label:'Construction Studies'},{id:'pe',label:'Physical Education'},{id:'drama',label:'Drama, Film and Theatre Studies'}
] as const;
export type SubjectId=typeof subjectOptions[number]['id'];
export type SubjectImpact='required'|'alternative'|'unknown'|'not-listed';
export type SubjectAssessment={status:SubjectImpact;reasons:string[]};
export const impactLabels:Record<SubjectImpact,string>={required:'Listed requirement affected',alternative:'Alternative or exemption may apply',unknown:'Requirements need checking','not-listed':'No requirement identified'};
export const impactOrder:Record<SubjectImpact,number>={required:0,alternative:1,unknown:2,'not-listed':3};
const lab=['biology','chemistry','physics','joint-science','agricultural-science'];
const languages=['french','german','spanish','italian','other-language'];
const names:Record<string,string>={...Object.fromEntries(subjectOptions.map(s=>[s.id,s.label])),'other-language':'Another accepted language','other-option':'Another approved subject'};
const patterns:Record<string,RegExp>={
 'joint-science':/\bjointscience\b/i,'applied-maths':/\bapplied math(?:s|ematics)\b/i,'maths':/\bmath(?:s|ematics)\b/i,
 'biology':/\bbiology\b/i,'chemistry':/\bchemistry\b/i,'physics':/\bphysics\b/i,'agricultural-science':/\bagricultural science\b/i,
 'computer-science':/\bcomputer science\b/i,'geography':/\bgeography\b/i,'technology':/\btechnology\b/i,'construction':/\bconstruction (?:studies|technology)\b/i,
 'dcg':/\b(?:dcg|design and communication graphics|technical drawing)\b/i,'engineering':/\bengineering\b/i,'art':/\bart\b/i,'pe':/\bphysical education\b/i,'drama':/\bdrama(?:,? film and theatre studies)?\b/i,
 'english':/\benglish\b/i,'irish':/\birish\b/i,'french':/\bfrench\b/i,'german':/\bgerman\b/i,'spanish':/\bspanish\b/i,'italian':/\bitalian\b/i
};
const grade=/\b[HOF][1-8]\b/i;
function clean(v:unknown){return typeof v==='string'?v.trim():'';}
function normalize(t:string){return t.toLowerCase().replace(/(?:joint )?physics\s*(?:with|and|\/|&)\s*chemistry/g,'jointscience').replace(/applied math(?:s|ematics)/g,'applied maths');}
function subjects(t:string){
 let v=normalize(t);const list:string[]=[];
 if(/\blab(?:oratory)? science\b/.test(v)){list.push(...lab);v=v.replace(/\blab(?:oratory)? science\b/g,'');}
 if(/\b(?:third|other|foreign|another|chosen|relevant foreign) language\b|\blanguage other than english/.test(v))list.push(...languages);
 if(patterns['applied-maths']!.test(v)){list.push('applied-maths');v=v.replace(/applied maths/g,'');}
 for(const [id,re] of Object.entries(patterns))if(id!=='applied-maths'&&re.test(v))list.push(id);
 return [...new Set(list)];
}
type Clause={options:string[];evidence:string;conditional:boolean};
type Rules={clauses:Clause[];unresolved:{subjects:string[];evidence:string}[]};
const memo=new WeakMap<UniversityCourse,Rules>();
function rules(c:UniversityCourse):Rules{
 const cached=memo.get(c);if(cached)return cached;
 const r=c.requirements,clauses:Clause[]=[],unresolved:Rules['unresolved']=[];
 const add=(options:string[],evidence:string,conditional=false)=>{const unique=[...new Set(options)];if(unique.length&&evidence&&!clauses.some(x=>x.evidence===evidence&&x.options.join()===unique.join()))clauses.push({options:unique,evidence,conditional});};
 const uncertain=(s:string[],evidence:string)=>{if(s.length&&evidence)unresolved.push({subjects:s,evidence});};
 const text=(k:string)=>clean(r[k]);
 const maths=text('maths_requirement'),english=text('english_requirement'),irish=text('irish_requirement'),either=text('english_or_irish_requirement'),lang=text('third_language_requirement'),science=text('science_requirement'),other=text('other_subjects_required'),specific=text('entry_requirements_specific'),general=text('entry_requirements_general');
 if(grade.test(maths)){
  if(/approved alternative/i.test(maths))add(['maths','other-option'],'Mathematics: '+maths);
  else add(['maths'],'Mathematics: '+maths);
 }else if(maths&&maths!=='-')uncertain(['maths'],'Mathematics: '+maths);
 for(const [id,val] of [['english',english],['irish',irish]] as const){if(grade.test(val)||val==='P')add([id],names[id]+': '+val,id==='irish'&&/exempt/i.test(val+' '+general+' '+text('requirements_notes')));else if(val&&val!=='-')uncertain([id],names[id]+': '+val);}
 if(grade.test(either)){
  const englishOnly=/english specifically required|english only|^english\s+[HOF]\d|^F3\/O6\/H7 English/i.test(either)&&!/\bor Irish\b/i.test(either);
  add(englishOnly?['english']:['english','irish'],'English / Irish: '+either);
 }
 if(grade.test(lang)||lang==='P'){
  if(/third language OR Art OR DCG/i.test(lang))add([...languages,'art','dcg'],'Third language: '+lang);
  else if(/irish acceptable/i.test(lang))add([...languages,'irish'],'Language: '+lang);
  else if(/\bfrench\b/i.test(lang))add(['french'],'Language: '+lang);
  else if(/\(\d+\)/.test(lang))add(languages,'Language: '+lang,true);
  else add(languages,'Third language: '+lang);
 }else if(lang&&lang!=='-')uncertain(languages,'Language: '+lang);
 // Recognise the actual structured science alternatives. A vague footnote or
 // path-dependent rule is not treated as an unconditional barrier.
 function scienceRule(v:string){
  const ev='Science: '+v, s=normalize(v);
  if(!grade.test(v)){uncertain([...lab,'applied-maths','computer-science'],ev);return;}
  if(/six-year|five-year|subject combination restrictions|where permitted|specified|accepted science\/geography/i.test(v)){uncertain([...lab,...subjects(v),'applied-maths','computer-science','geography'],ev);return;}
  if(/\(\d+\)/.test(v)){uncertain(lab,ev);return;}
  if(/chemistry and (?:h4|o6\/h7) (?:in )?physics/i.test(v)){add(['chemistry'],ev);add(subjects(v.replace(/^.*?\bchemistry and\b/i,'')),ev);return;}
  const options=subjects(s);
  if(options.length){add(options,ev);return;}
  if(/^(?:[HOF]\d(?:\/[HOF]\d)*)(?: minimum)?$/i.test(v))uncertain(lab,ev);
  else uncertain([...lab,'applied-maths','computer-science'],ev);
 }
 if(science)scienceRule(science);
 if(grade.test(other)&&subjects(other).length)add(subjects(other),'Other subjects: '+other);
 // Some providers publish compact course-specific rows without populated
 // structured fields (notably DCU). Interpret only explicit clauses.
 for(const raw of specific.split(';')){
  const s=raw.trim();if(!grade.test(s))continue;
  const ids=subjects(s);if(!ids.length)continue;
  if(/if choosing|if taking|for .*option|stream requires|pathway|subject combination restrictions|see notes|normally|depending|either of|mature|graduate.entry|physics\/chemistry plus/i.test(s)){uncertain(ids,'Course-specific: '+s);continue;}
  if(!maths&&/^(?:math(?:s|ematics)\s*:?\s*[HOF]\d|[HOF]\d\s+math(?:s|ematics)\b)/i.test(s)){
   if(/\bor\b/i.test(s)&&!/applied math(?:s|ematics).*math(?:s|ematics)\b/i.test(s))uncertain(ids,'Course-specific: '+s);
   else add(['maths'],'Course-specific: '+s);
   continue;
  }
  if(!science&&/\bin one of\b/i.test(s)&&ids.some(id=>lab.includes(id))){add(ids,'Course-specific: '+s);continue;}
  if(!lang&&/^(?:other:\s*)?(?:[HOF]\d\s+in\s+(?:a |the )?(?:chosen |relevant |foreign )?language|[HOF]\d\s+in\s+relevant foreign language)/i.test(s)){const named=ids.filter(id=>languages.includes(id));add(named.length?named:languages,'Course-specific: '+s);continue;}
  // Exact single-subject grade clauses (including named foreign languages).
  const single=ids.filter(id=>id!=='other-language');
  if(single.length===1&&!/\bor\b|\band\b|option|exempt|unless|alternative/i.test(s)&&/^(?:other:\s*)?(?:[HOF]\d(?:\/[HOF]\d)*\s+(?:in\s+)?[a-z ]+|[a-z ]+\s*:?\s*[HOF]\d(?:\/[HOF]\d)*\.?)$/i.test(s)){
   if(!clauses.some(cl=>cl.options.includes(single[0]!)&&cl.options.length===1))add(single,'Course-specific: '+s);
  }else if(!ids.every(id=>clauses.some(cl=>cl.options.includes(id))))uncertain(ids,'Course-specific: '+s);
 }
 if(!maths&&/mathematics is normally required|typically six subjects including maths|some programmes require maths/i.test(general))uncertain(['maths'],general);
 if(!maths&&!clauses.some(x=>x.options.includes('maths'))&&/\bincluding maths and\b/i.test(general)&&!/typically|exceptions|normally/i.test(general))add(['maths'],general);
 if(!english&&!irish&&!either&&/english or irish/i.test(general)){
  if(/typically|exceptions/i.test(general))uncertain(['english','irish'],general);else add(['english','irish'],general);
 }
 if(!english&&!either&&/\bincluding (?:irish and english|english and irish)\b/i.test(general))add(['english'],general);
 if(!irish&&!either&&/\bincluding (?:irish and english|english and irish)\b/i.test(general))add(['irish'],general,true);
 const result={clauses,unresolved};memo.set(c,result);return result;
}
export function assessMissingSubjects(course:UniversityCourse,missing:readonly string[]):SubjectAssessment{
 const absent=new Set(missing);if(absent.has('lab-science'))for(const s of lab)absent.add(s);if(absent.has('third-language'))for(const s of languages)absent.add(s);
 const {clauses,unresolved}=rules(course);
 const blocked:string[]=[],alternatives:string[]=[],unknown:string[]=[];
 for(const cl of clauses){
  if(!cl.options.some(s=>absent.has(s)))continue;
  const all=cl.options.every(s=>absent.has(s));
  if(all&&!cl.conditional)blocked.push(cl.evidence);
  else alternatives.push(cl.evidence);
 }
 for(const item of unresolved)if(item.subjects.some(s=>absent.has(s)))unknown.push(item.evidence);
 const dedupe=(arr:string[])=>[...new Set(arr)];
 if(blocked.length)return {status:'required',reasons:dedupe([...blocked,...alternatives,...unknown])};
 if(alternatives.length)return {status:'alternative',reasons:dedupe([...alternatives,...unknown])};
 if(unknown.length)return {status:'unknown',reasons:dedupe(unknown)};
 if(course.requirements.entry_requirements_status!=='course_summary'||/^(?:see|refer to)\s+(?:notes?|programme|course|table)/i.test(clean(course.requirements.entry_requirements_specific)))return {status:'unknown',reasons:['Course-specific requirements are incomplete.']};
 return {status:'not-listed',reasons:['No matching requirement identified in the available course summary; verify the full entry rules.']};
}
