import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {searchCourses,initialFilters,relatedCourses,scoreLabel,retrieveCourses,aiEvidence,queryFilters} from '../preview/src/features/cao/university-model.ts';
const directory=new URL('../preview/src/features/cao/catalogue/',import.meta.url);
const rows=readdirSync(directory).filter(name=>/^part-.*\.json$/.test(name)).flatMap(name=>JSON.parse(readFileSync(new URL(name,directory),'utf8')));
const courses=rows.filter(r=>r.type==='course'),colleges=rows.filter(r=>r.type==='college'),groups=rows.filter(r=>r.type==='group');
const catalogue={courses,colleges,groups};
const commerce=courses.find(c=>c.code==='DN650');
test('complete public active-course catalogue links all courses to colleges',()=>{
 assert.equal(courses.length,1406);assert.equal(colleges.length,29);
 assert.equal(new Set(courses.map(c=>c.code)).size,courses.length);
 assert.ok(courses.every(c=>colleges.some(i=>i.institution===c.institution)));
 assert.ok(courses.every(c=>c.points===null||c.scoreType==='cao_points'));
 assert.ok(courses.every(c=>!Object.hasOwn(c,'course_content')&&!Object.hasOwn(c,'research_notes')));
});
test('exact CAO codes, aliases and ordinary points filters',()=>{
 assert.equal(searchCourses(courses,{...initialFilters,query:'DN650'})[0].code,'DN650');
 assert.ok(searchCourses(courses,{...initialFilters,query:'commerce UCD'}).some(c=>c.code==='DN650'));
 const filtered=searchCourses(courses,{...initialFilters,level:'8',min:'400',max:'550'});
 assert.ok(filtered.length>0);assert.ok(filtered.every(c=>c.level===8&&c.points!==null&&c.points>=400&&c.points<=550));
 assert.deepEqual(searchCourses(courses,{...initialFilters,min:'600',max:'500'}),[]);
});
test('alternatives respect level and direction, including other commerce degrees',()=>{
 const lower=relatedCourses(commerce,courses,groups,'lower');
 const higher=relatedCourses(commerce,courses,groups,'higher',100);
 assert.ok(lower.some(r=>r.course.code==='CK201'));
 assert.ok(higher.some(r=>r.course.code==='DN670'));
 assert.ok([...lower,...higher].every(r=>r.course.level===8&&r.course.points!==null&&r.course.code!==commerce.code));
 assert.ok(lower.every(r=>r.gap<0));assert.ok(higher.every(r=>r.gap>0));
 assert.equal(scoreLabel(commerce),'554*');
});
test('AI retrieval is bounded and retains explicit course context',()=>{
 assert.deepEqual(queryFilters('engineering under 550 points level 8'),{max:'550',level:'8'});
 const relevant=retrieveCourses(catalogue,'Compare DN650 and DN670',[]);
 assert.ok(relevant.some(c=>c.code==='DN650'));assert.ok(relevant.some(c=>c.code==='DN670'));
 assert.ok(JSON.stringify(aiEvidence(relevant)).length<=15000);
});

import {validateComparisons} from '../preview/src/features/cao/written-comparison-model.ts';
const comparisonDirectory=new URL('../preview/src/features/cao/comparisons/',import.meta.url);
test('all 29 written comparisons are linked only to their profiled course groups',()=>{
 const written=readdirSync(comparisonDirectory).filter(name=>/^part-.*\.json$/.test(name)).flatMap(name=>JSON.parse(readFileSync(new URL(name,comparisonDirectory),'utf8')));
 assert.equal(written.length,29);assert.doesNotThrow(()=>validateComparisons(written,groups));
 assert.ok(written.find(row=>row.id==='business-bess-vs-commerce').sections.some(s=>s.entries.some(e=>e.values.some(v=>v.label==='DN650')&&e.note)));
 assert.ok(written.every(row=>row.sources.every(s=>s.url.startsWith('https://'))));
});

const researchDirectory=new URL('../preview/src/features/cao/research/',import.meta.url);
test('original deep-research profiles remain intact and new profiles are validated',()=>{
 const profiles=readdirSync(researchDirectory).filter(name=>/^[A-Z].*\.json$/.test(name)).map(name=>JSON.parse(readFileSync(new URL(name,researchDirectory),'utf8')));
 const originalCodes=['CK407','CK408','CK703','DC126','DN150','DN440','GY505','LM100','RC005','TR004','TR006','TR015','TR018','TR032','TR035','TR072'];
 const originals=profiles.filter(p=>originalCodes.includes(p.code));
 assert.equal(originals.length,originalCodes.length);
 assert.equal(new Set(profiles.map(p=>p.code)).size,profiles.length);
 assert.ok(originals.reduce((sum,p)=>sum+p.modules.length,0)>=1373);
 assert.ok(originals.reduce((sum,p)=>sum+p.sections.length,0)>=345);
 assert.ok(profiles.every(p=>courses.some(c=>c.code===p.code)&&Array.isArray(p.modules)&&Array.isArray(p.sections)&&p.sections.length>0));
 for(const profile of profiles)for(const module of profile.modules){
  assert.ok(module.year,profile.code+' module must identify its year');
  assert.ok(module.title||(module.code&&typeof module.status==='string'&&module.status.includes('module title/current status unverified')),profile.code+' module '+(module.code??'unknown')+' must have a title or an explicitly unverified coded entry');
  assert.ok(!Object.hasOwn(module,'source_ids')&&!Object.hasOwn(module,'module_url'),profile.code+' module must not expose source links');
 }
 const extras=JSON.parse(readFileSync(new URL('extra-facts.json',researchDirectory),'utf8'));assert.equal(extras.length,632);assert.ok(extras.every(row=>courses.some(c=>c.code===row.code)&&row.facts.length));
});

const deepDirectory=new URL('../preview/src/features/cao/deep-research/',import.meta.url);
test('master deep_research is not lost: all 146 active records and DN670 detail are indexed',()=>{
 const index=JSON.parse(readFileSync(new URL('manifest.json',deepDirectory),'utf8'));
 const rows=readdirSync(deepDirectory).filter(n=>/^part-.*\.json$/.test(n)).flatMap(n=>JSON.parse(readFileSync(new URL(n,deepDirectory),'utf8')));
 assert.equal(rows.length,146);assert.equal(Object.keys(index).length,146);assert.equal(new Set(rows.map(r=>r.code)).size,146);
 assert.equal(rows.reduce((n,r)=>n+r.sections.length,0),968);assert.equal(rows.reduce((n,r)=>n+r.modules.length,0),553);
 for(const row of rows){assert.ok(courses.some(c=>c.code===row.code));assert.ok(JSON.parse(readFileSync(new URL(index[row.code],deepDirectory),'utf8')).some(r=>r.code===row.code));assert.ok(row.sections.every(s=>s.title&&s.text&&s.kind));assert.ok(!Object.hasOwn(row,'sources'));}
 const ef=rows.find(r=>r.code==='DN670');assert.equal(ef.sections.length,21);assert.equal(ef.modules.length,74);assert.ok(ef.modules.some(m=>m.code==='MATH10130'&&m.exam_coursework?.some(a=>a.components.some(c=>c.weight_percent===85))));assert.equal(ef.details.find(d=>d.title==='Assessments').value.length,3);
 const links=JSON.parse(readFileSync(new URL('comparison-links.json',deepDirectory),'utf8'));assert.deepEqual(links['ucd-economics-ems-economics-finance'],['DN670','DN700','DN710']);
 assert.ok(Object.entries(links).every(([id,codes])=>groups.some(g=>g.id===id&&g.codes.every(code=>codes.includes(code)))&&codes.every(code=>courses.some(c=>c.code===code))));
});

const supplementalDirectory=new URL('../preview/src/features/cao/supplemental/',import.meta.url);
test('master catalogue public section audit: all approved original course text is retained',()=>{
 const baseline=JSON.parse(readFileSync(new URL('./fixtures/university-master-public-coverage.json',import.meta.url),'utf8'));
 function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return h.toString(16).padStart(8,'0')}
 const map=new Map(courses.map(c=>[c.code,c]));
 assert.equal(baseline.length,1406);assert.equal(baseline.reduce((n,r)=>n+r.s.length,0),1933);
 for(const row of baseline){const c=map.get(row.c);assert.ok(c,row.c+' missing');assert.equal(hash(c.summary),row.summary,row.c+' original catalogue summary changed');const hs=new Set(c.sections.map(s=>hash(s.text)));for(const [index,h] of row.s)assert.ok(hs.has(h),row.c+' approved section '+index+' missing');}
});
test('supplemental source audit preserves admissions, comparisons and college details',()=>{
 const facts=readdirSync(supplementalDirectory).filter(n=>/^facts-.*\.json$/.test(n)).flatMap(n=>JSON.parse(readFileSync(new URL(n,supplementalDirectory),'utf8')));
 assert.equal(facts.length,710);assert.equal(facts.reduce((n,r)=>n+r.facts.length,0),1527);assert.equal(new Set(facts.map(r=>r.code)).size,710);assert.ok(facts.every(r=>courses.some(c=>c.code===r.code)));
 assert.ok(facts.find(r=>r.code==='DC001').facts.some(f=>f.label==='Historical QQI/FET allocation'));
 const details=JSON.parse(readFileSync(new URL('comparison-details.json',supplementalDirectory),'utf8'));assert.equal(details.length,28);assert.equal(details.reduce((n,r)=>n+r.sections.length,0),49);
 assert.ok(details.every(r=>groups.some(g=>g.id===r.id)));
 assert.equal(details.find(r=>r.id==='engineering-ireland').sections.find(s=>s.title==='Additional routes (catalogue inventory only)').value.length,52);
 assert.equal(details.find(r=>r.id==='engineering-ireland').sections.find(s=>s.title==='Engineering disciplines and pathways').value.length,8);
 const collegeDetails=JSON.parse(readFileSync(new URL('college-details.json',supplementalDirectory),'utf8'));assert.equal(collegeDetails.length,28);assert.ok(collegeDetails.every(r=>colleges.some(c=>c.institution===r.institution)));
});

import {assessMissingSubjects} from '../preview/src/features/cao/subject-requirements.ts';
test('subject filters distinguish compulsory subjects, alternatives and unknown data',()=>{
 const course=code=>courses.find(c=>c.code===code);
 assert.equal(assessMissingSubjects(course('DN670'),['maths']).status,'required');
 assert.equal(assessMissingSubjects(course('DN670'),['third-language']).status,'required');
 assert.equal(assessMissingSubjects(course('DN670'),['physics']).status,'not-listed');
 assert.equal(assessMissingSubjects(course('DN670'),['irish']).status,'alternative');
 assert.equal(assessMissingSubjects(course('CK701'),['chemistry']).status,'required');
 assert.equal(assessMissingSubjects(course('CK701'),['physics']).status,'alternative');
 assert.equal(assessMissingSubjects(course('CK701'),['physics','biology']).status,'required');
 assert.equal(assessMissingSubjects(course('DC200'),['maths']).status,'required');
 assert.notEqual(assessMissingSubjects(course('DC200'),['applied-maths']).status,'required');
 assert.equal(assessMissingSubjects(course('DC112'),['french']).status,'required');
 assert.equal(assessMissingSubjects(course('DN150'),['lab-science']).status,'unknown');
 assert.equal(assessMissingSubjects({...course('DN670'),requirements:{entry_requirements_status:'unknown'}},['maths']).status,'unknown');
 for(const c of courses)for(const id of ['maths','third-language','lab-science','chemistry','irish'])assert.ok(['required','alternative','unknown','not-listed'].includes(assessMissingSubjects(c,[id]).status));
});

import {savedSubjectSelection,latestCoursePoints,pointsGap,shouldHideCourse} from '../preview/src/features/cao/personal-course-fit.ts';
test('personal course fit uses saved LC subjects, does not hide unknowns and highlights only ordinary points',()=>{
 const subjects=['maths','english','irish','spanish','physics','economics','music'].map(id=>({id,name:id,taxonomyId:id,active:true,examSubject:true}));
 const snapshot={settings:{},subjects};
 const selection=savedSubjectSelection(snapshot);
 assert.ok(selection.usable);assert.ok(selection.missing.includes('chemistry'));assert.ok(!selection.missing.includes('physics'));assert.ok(!selection.missing.includes('third-language'));assert.ok(selection.missing.includes('other-language'));
 assert.equal(savedSubjectSelection({...snapshot,subjects:subjects.slice(0,2)}).usable,false);
 const ef=courses.find(c=>c.code==='DN670'),medicine=courses.find(c=>c.code==='CK701');
 assert.equal(shouldHideCourse(medicine,selection.missing,true),true);
 assert.equal(shouldHideCourse(ef,selection.missing,true),false);
 assert.equal(shouldHideCourse(medicine,selection.missing,false),false);
 assert.equal(shouldHideCourse({...ef,requirements:{entry_requirements_status:'unknown'}},selection.missing,true),false);
 assert.equal(pointsGap(ef,550,50),75);assert.equal(pointsGap(ef,600,50),null);assert.equal(pointsGap(medicine,500,50),null);
 assert.equal(pointsGap(ef,null,50),null);
 const withoutLanguage=savedSubjectSelection({...snapshot,subjects:subjects.filter(s=>s.id!=='spanish')});
 assert.equal(shouldHideCourse(ef,withoutLanguage.missing,true),true);
 const sittings=subjects.map(s=>({subjectId:s.id,result:{markingType:'lc',level:'H',band:2}}));
 const exams=[{id:'earlier',kind:'summer',end:'2026-06-01',sittings},{id:'latest',kind:'christmas',end:'2026-12-10',sittings},{id:'pending',kind:'mock',end:'2027-02-01',sittings:sittings.slice(0,5)}];
 assert.deepEqual(latestCoursePoints({...snapshot,exams}),{total:553,label:'Christmas exams',date:'2026-12-10',count:7});
 assert.equal(latestCoursePoints({...snapshot,exams:[{...exams[0],sittings:sittings.slice(0,5)}]}),null);
});
