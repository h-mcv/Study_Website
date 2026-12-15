export type Section={title:string;text:string;source:string|null;url:string|null;page:number|string|null;scope:string|null};
export type UniversityCourse={type:'course';code:string;title:string;college:string;institution:string;location:string;level:number;category:string[];categoryIds:string[];secondary:string[][];points:number|null;round2:number|null;score:string|null;scoreType:string;score2:string|null;scoreType2:string;tie:boolean|null;restricted:boolean|null;new:boolean;duration:number|string|null;places:number|string|null;placesYear:number|null;placesSource:string|null;durationSource:string|null;summary:string;sections:Section[];requirements:Record<string,unknown>;requirementsUrl:string|null;link:string;linkKind:string;comparisons:string[]};
export type UniversityCollege={type:'college';institution:string;name:string;location:string;locations:string[];summary:string|null;source:string|null;sourceLabel:string|null;sourcePages:unknown;directory:string|null;worldRank:string|number|null;irishRank:number|null;rankEdition:number|null;rankSource:string|null;rankScope:string|null};
export type ComparisonGroup={type:'group';id:string;codes:string[]};
export type UniversityRow=UniversityCourse|UniversityCollege|ComparisonGroup;
export type UniversityCatalogue={courses:UniversityCourse[];colleges:UniversityCollege[];groups:ComparisonGroup[]};
export type CourseFilters={query:string;college:string;location:string;category:string;subcategory:string;level:string;min:string;max:string;restricted:string;duration:string;sort:string};
export const initialFilters:CourseFilters={query:'',college:'',location:'',category:'',subcategory:'',level:'',min:'',max:'',restricted:'',duration:'',sort:'relevance'};
const aliases:Record<string,string>={AC:'American College Dublin',AD:'NCAD',AU:'ATU',BY:'IBAT',CK:'UCC',CM:'Marino MIE',CT:'CCT',DB:'DBS',DC:'DCU',DK:'DkIT',DL:'IADT Dun Laoghaire',DN:'UCD',DS:'Dorset',GB:'Galway Business School',GC:'Griffith',GY:'NUIG NUI Galway U Galway UG',ID:'ICD',LM:'UL',MH:'MU Maynooth',MI:'MIC',MT:'MTU',MU:'SPPU',NC:'NCI',RC:'RCSI',SC:'Setanta',SE:'SETU',TR:'TCD Trinity',TU:'TUD TU Dublin',US:'TUS'};
export const institutionAlias=(id:string)=>aliases[id]??id;
export function normal(value:string){return value.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim();}
const stop=new Set(['a','an','the','and','or','in','at','of','to','for','with','what','which','is','are','can','i','me','show','find','courses','course','degrees','degree','study','want','looking','points','point','compare','tell','about','under','below','above','over','between','from','up','maximum','minimum','max','min','less','more','than','level','nfq','please','my','like','could','would','you','near','around']);
export function searchTerms(value:string){return normal(value.replace(/\bec\s*(?:&|and)\s*fi\b/gi,'economics finance').replace(/\bcomputer science\b/gi,'computing computer science')).split(' ').filter(t=>t&&!stop.has(t));}
function words(value:string){return new Set(normal(value).split(' ').filter(t=>t.length>1&&!stop.has(t)));}
const textCache=new WeakMap<UniversityCourse,{title:string;identity:string;category:string;content:string}>();
function fields(course:UniversityCourse){
 let cached=textCache.get(course);
 if(!cached){cached={title:normal(course.title),identity:normal([course.code,course.college,course.location,institutionAlias(course.institution)].join(' ')),category:normal([...course.category,...course.secondary.flat()].join(' ')),content:normal([course.summary,...course.sections.map(s=>s.text)].join(' '))};textCache.set(course,cached);}
 return cached;
}
function hasWord(text:string,term:string){return (' '+text+' ').includes(' '+term+' ')||term.length>=4&&text.includes(term);}
export function searchRank(course:UniversityCourse,query:string,loose=false){
 if(!query.trim())return 0;
 const clean=normal(query), terms=searchTerms(query), f=fields(course);
 if(clean===normal(course.code))return 1000;
 if(!terms.length)return 0;
 let score=0, matched=0;
 for(const t of terms){const weight=hasWord(f.title,t)?10:hasWord(f.identity,t)?8:hasWord(f.category,t)?6:hasWord(f.content,t)?2:0;if(weight){matched++;score+=weight;}}
 if(!matched||!loose&&matched<terms.length)return -1;
 return score+(f.title.includes(clean)?12:0)+matched*2;
}
export function searchCourses(courses:readonly UniversityCourse[],filters:CourseFilters){
 const lo=filters.min.trim()===''?null:Number(filters.min),hi=filters.max.trim()===''?null:Number(filters.max);
 if(lo!==null&&(!Number.isFinite(lo)||lo<0||lo>625)||hi!==null&&(!Number.isFinite(hi)||hi<0||hi>625)||lo!==null&&hi!==null&&lo>hi)return [];
 return courses.flatMap(course=>{
  if(filters.college&&course.institution!==filters.college||filters.location&&course.location!==filters.location||filters.level&&String(course.level)!==filters.level)return [];
  const paths=[course.category,...course.secondary];
  if(filters.category&&!paths.some(p=>p[0]===filters.category)||filters.subcategory&&!paths.some(p=>p.join(' > ').startsWith(filters.subcategory)))return [];
  if((lo!==null||hi!==null)&&(course.points===null||lo!==null&&course.points<lo||hi!==null&&course.points>hi))return [];
  if(filters.restricted==='yes'&&course.restricted!==true||filters.restricted==='no'&&course.restricted!==false)return [];
  if(filters.duration&&String(course.duration)!==filters.duration)return [];
  const rank=searchRank(course,filters.query);return rank<0?[]:[{course,rank}];
 }).sort((a,b)=>{
  const c=a.course,d=b.course;
  if(filters.sort==='points-high'||filters.sort==='points-low'){if(c.points===null&&d.points!==null)return 1;if(c.points!==null&&d.points===null)return -1;if(c.points!==null&&d.points!==null&&c.points!==d.points)return filters.sort==='points-high'?d.points-c.points:c.points-d.points;}
  if(filters.sort==='name')return c.title.localeCompare(d.title)||c.code.localeCompare(d.code);
  return b.rank-a.rank||c.title.localeCompare(d.title)||c.code.localeCompare(d.code);
 }).map(r=>r.course);
}
const families=[['business','commerce','economics','finance','financial','accounting','management','marketing','bess'],['computer','computing','software','cybersecurity','informatics','data','artificial intelligence'],['engineering','mechatronics','robotics'],['psychology','psychological'],['medicine','medical','physician','health','nursing'],['law','legal','llb'],['architecture','architectural','built environment'],['education','teaching','teacher'],['music','musical'],['physics','physical science'],['mathematics','mathematical','statistics','actuarial']];
function familyMatch(a:UniversityCourse,b:UniversityCourse){const at=normal(a.title+' '+a.category.slice(1).join(' ')),bt=normal(b.title+' '+b.category.slice(1).join(' '));return families.some(group=>group.some(w=>hasWord(at,w))&&group.some(w=>hasWord(bt,w)));}
function commonPath(a:string[],b:string[]){let count=0;while(count<a.length&&count<b.length&&a[count]===b[count])count++;return count;}
export function similarity(a:UniversityCourse,b:UniversityCourse,groups:readonly ComparisonGroup[]){
 if(a.code===b.code)return {score:0,reason:''};
 const depth=Math.max(0,...[a.category,...a.secondary].flatMap(p=>[b.category,...b.secondary].map(q=>commonPath(p,q))));
 const tokens=words(a.title),other=words(b.title),overlap=[...tokens].filter(t=>other.has(t)).length;
 const exact=normal(a.title)===normal(b.title);
 const curated=groups.some(g=>g.codes.includes(a.code)&&g.codes.includes(b.code));
 const family=familyMatch(a,b);
 if(!curated&&!exact&&depth<2&&!family&&overlap===0)return {score:0,reason:''};
 const score=(curated?45:0)+(exact?60:0)+depth*22+Math.min(overlap,4)*10+(family?15:0)+(a.level===b.level?8:0);
 return {score,reason:exact?'Same course title':curated?'Researched comparison':depth>=3?'Closely related subject':depth>=2?'Related subject area':'Related degree or career interest'};
}
export function relatedCourses(course:UniversityCourse,courses:readonly UniversityCourse[],groups:readonly ComparisonGroup[],direction:'higher'|'lower'|'similar',limit=10){
 return courses.flatMap(c=>{
  if(c.code===course.code||c.level!==course.level)return [];
  if(direction!=='similar'&&(course.points===null||c.points===null||(direction==='higher'?c.points<=course.points:c.points>=course.points)))return [];
  const {score,reason}=similarity(course,c,groups);if(!score)return [];
  const gap=c.points===null||course.points===null?null:c.points-course.points;
  return [{course:c,reason,gap,rank:score-(gap===null?15:Math.min(40,Math.abs(gap)/4))}];
 }).sort((a,b)=>b.rank-a.rank||Math.abs(a.gap??1000)-Math.abs(b.gap??1000)||a.course.code.localeCompare(b.course.code)).slice(0,limit);
}
const specialLabels:Record<string,string>={assessment_marked_score:'Assessment score',hpat_combined:'CAO + HPAT',gamsat:'GAMSAT',all_qualified_applicants:'All qualified applicants',assessment_required_no_numeric_score:'Additional assessment required',gamsat_required_score_unspecified:'GAMSAT required',unknown:'Not published'};
export function scoreLabel(c:UniversityCourse,round:1|2=1){
 const points=round===1?c.points:c.round2,type=round===1?c.scoreType:c.scoreType2,raw=round===1?c.score:c.score2;
 if(type==='cao_points'&&points!==null)return String(points)+(round===1&&c.tie?'*':'');
 const label=specialLabels[type]??'Not published';
 return raw&&type!=='all_qualified_applicants'&&type!=='unknown'?raw+' · '+label:label;
}
export function formatValue(v:unknown):string{
 if(v===null||v===undefined||v==='')return 'Not available';
 if(typeof v==='boolean')return v?'Yes':'No';
 if(Array.isArray(v))return v.length?v.map(formatValue).join('; '):'Not available';
 if(typeof v==='object')return Object.entries(v).map(([k,val])=>k.replaceAll('_',' ')+': '+formatValue(val)).join('; ');
 return String(v);
}
export function requirementRows(c:UniversityCourse){const labels:Record<string,string>={entry_requirements_general:'General entry requirements',entry_requirements_specific:'Course-specific requirements',maths_requirement:'Mathematics',english_requirement:'English',irish_requirement:'Irish',english_or_irish_requirement:'English or Irish',third_language_requirement:'Third language',science_requirement:'Science',other_subjects_required:'Other subjects',minimum_subjects:'Minimum subjects',minimum_h5:'Minimum H5 grades',portfolio_requirement:'Portfolio or assessment',qqi_route:'QQI route',qqi_requirements_code:'QQI requirements',requirements_notes:'Notes'};return Object.entries(labels).flatMap(([key,label])=>Object.hasOwn(c.requirements,key)?[{label,value:formatValue(c.requirements[key])}]:[]);}
export function courseFacts(c:UniversityCourse){return [{label:'CAO code',value:c.code},{label:'College',value:c.college},{label:'Campus / location',value:c.location},{label:'NFQ level',value:String(c.level)},{label:'2026 Round 1',value:scoreLabel(c)},{label:'2026 Round 2',value:scoreLabel(c,2)},{label:'Duration',value:c.duration===null?'Not available':typeof c.duration==='number'?c.duration+' years':c.duration},{label:'Indicative places',value:c.places===null?'Not available':String(c.places)+(c.placesYear?' ('+c.placesYear+')':' (year not supplied)')},{label:'Restricted course',value:c.restricted===null?'Not available':c.restricted?'Yes':'No'}];}
export function queryFilters(query:string):Partial<CourseFilters>{
 const q=normal(query);const result:Partial<CourseFilters>={};
 const between=/\bbetween\s+(\d{2,3})\s+and\s+(\d{2,3})\b/.exec(q);
 if(between){result.min=between[1]!;result.max=between[2]!;}
 else{const max=/\b(?:under|below|up to|less than|at most|maximum|max)\s+(\d{2,3})\b/.exec(q),min=/\b(?:above|over|more than|at least|minimum|min)\s+(\d{2,3})\b/.exec(q);if(max)result.max=max[1]!;if(min)result.min=min[1]!;}
 const level=/\b(?:level|nfq)\s+([678])\b/.exec(q);if(level)result.level=level[1]!;
 return result;
}
export function retrieveCourses(catalogue:UniversityCatalogue,question:string,contextCodes:readonly string[],previousCodes:readonly string[]=[]){
 const parsed=queryFilters(question),terms=searchTerms(question).filter(t=>!/^\d+$/.test(t)).join(' ');
 const pool=searchCourses(catalogue.courses,{...initialFilters,...parsed});
 const explicit=catalogue.courses.filter(c=>normal(question).split(' ').includes(normal(c.code)));
 const contextual=catalogue.courses.filter(c=>contextCodes.includes(c.code)||previousCodes.includes(c.code));
 const ranked=pool.map(c=>({course:c,score:searchRank(c,terms,true)})).filter(r=>r.score>=0).sort((a,b)=>b.score-a.score||a.course.code.localeCompare(b.course.code)).map(r=>r.course);
 const related=contextual.flatMap(c=>relatedCourses(c,pool,catalogue.groups,'similar',5).map(r=>r.course));
 const unique=new Map<string,UniversityCourse>();for(const c of [...explicit,...contextual,...ranked,...related])if(!unique.has(c.code))unique.set(c.code,c);
 return [...unique.values()].slice(0,16);
}
export function aiEvidence(courses:readonly UniversityCourse[]){
 const evidence:unknown[]=[];for(const c of courses){const row={code:c.code,title:c.title,college:c.college,location:c.location,level:c.level,points2026Round1:scoreLabel(c),points2026Round2:scoreLabel(c,2),ordinaryPoints:c.points,duration:c.duration,category:c.category,restricted:c.restricted,requirements:c.requirements,summary:c.summary,sections:c.sections.slice(0,5).map(s=>({title:s.title,text:s.text.slice(0,500),source:s.url??s.source})),officialLink:c.link,linkKind:c.linkKind};if(JSON.stringify([...evidence,row]).length>15000)break;evidence.push(row);}return evidence;
}
