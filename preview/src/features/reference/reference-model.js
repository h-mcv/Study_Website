import {topicPages} from '../../../../study-prep/pages.js';
import {officialExams,courseworkSource,examSources,topicExamples} from '../../../../study-prep/content.js';
import {sectionLink} from '../../../../study-prep/routes.js';
const archive='https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
export function referenceModels(cycle){
 if(cycle!=='lc'&&cycle!=='jc')return [];
 const name=cycle==='lc'?'Leaving Certificate':'Junior Cycle',prefix=cycle==='lc'?'leaving-cert':'junior-cycle';
 const models=[2026,2027].map(year=>{
  const rows=officialExams(cycle,year);
  return {kind:'timetable',path:'/'+prefix+'/exam-timetable/'+year+'/',title:name+' exam timetable '+year,
   description:year===2026?'View the historical SEC written timetable and export selected exams.':rows.length?'View selected provisional SEC dates and add dates from the final timetable when released.':'Open the SEC timetable and create a calendar from your confirmed exam dates.',
   rows,source:year===2026?examSources[cycle]:rows.length?courseworkSource:'https://www.examinations.ie/',
   action:sectionLink('exams','year='+year)};
 });
 if(cycle==='lc')for(const [subject,slug,title,description,tips] of topicPages){
  models.push({kind:'topic',path:'/leaving-cert/'+subject+'/'+slug+'/',title:'Leaving Cert '+title+' questions',description,tips,
   examples:(topicExamples[subject]||[]).map(([,label,page,paper,scheme])=>({label,paper:archive+paper+'#page='+page,scheme:archive+scheme})),
   action:sectionLink('questions','subject='+subject+'&topic='+encodeURIComponent(title))});
 }
 return models;
}
