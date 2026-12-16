import {readStudyDecks} from '../flashcards/backup-decks.ts';
import {recallQuestion} from '../flashcards/stored-study-commands.ts';
import {sourceContentIndex,questionSourceVersion} from '../learning/question-source-version.ts';
import type {LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';
import {addDays} from './planner-model.ts';
import {plannerClock} from './self-study-automation.ts';

/** Fictional, browser-only test data. Never used on the official hosts. */
export function createPagesDemoSnapshot():LegacyStudySnapshot{
 const today=plannerClock().date, tomorrow=addDays(today,1), nextWeek=addDays(today,7);
 const rows=[
  {id:'maths',name:'Mathematics',category:'Maths',taxonomyId:'maths',color:'#3763e4',topic:'Algebra',questions:[['Expand (x + 3)(x + 2).','x² + 5x + 6'],['Solve 2x + 5 = 13.','x = 4'],['Factorise x² − 9.','(x − 3)(x + 3)']]},
  {id:'physics',name:'Physics',category:'Science',taxonomyId:'physics',color:'#0d9488',topic:'Motion',questions:[['What is acceleration?','Rate of change of velocity.'],['What is the SI unit of force?','Newton (N).'],['State Newton’s second law.','Force equals mass times acceleration.']]},
  {id:'economics',name:'Economics',category:'Business',taxonomyId:'economics',color:'#ca8a04',topic:'Markets',questions:[['Define opportunity cost.','The next best alternative forgone.'],['What is the law of demand?','Quantity demanded generally falls as price rises, other things equal.'],['Define equilibrium price.','The price at which quantity demanded equals quantity supplied.']]},
  {id:'english',name:'English',category:'Language',taxonomyId:'english',color:'#be185d',topic:'Poetry',questions:[['What is a metaphor?','A comparison that describes one thing as another.'],['What is enjambment?','A sentence continues beyond the end of a poetic line.'],['What is alliteration?','Repetition of initial consonant sounds.']]},
  {id:'spanish',name:'Spanish',category:'Language',taxonomyId:'spanish',color:'#ea580c',topic:'Daily routine',questions:[['Desayunar','To have breakfast'],['Me levanto','I get up'],['La asignatura','The subject']]},
  {id:'music',name:'Music',category:'Music',taxonomyId:'music',color:'#7c3aed',topic:'Music theory',questions:[['How many semitones are in an octave?','12'],['What does crescendo mean?','Gradually getting louder.'],['What is a tonic?','The first degree of a scale.']]},
  {id:'applied-maths',name:'Applied Mathematics',category:'Maths',taxonomyId:'applied-maths',color:'#2563eb',topic:'Kinematics',questions:[['State the constant-acceleration formula for final velocity.','v = u + at'],['What is displacement?','Change in position, with direction.'],['What is the SI unit of acceleration?','m/s²']]}
 ];
 const subjects=rows.map(({topic:_topic,questions:_questions,...row})=>({...row,active:true,level:'higher',target:180}));
 const events=rows.map((row,i)=>({id:'demo-class-'+row.id,name:row.name,type:'class',subjectId:row.id,color:row.color,teacher:'Room '+(101+i),inSchool:true,slots:[{id:'demo-class-slot-'+i,start:['09:00','09:45','10:45','11:30','13:15','14:00','14:45'][i],end:['09:40','10:25','11:25','12:10','13:55','14:40','15:25'][i],days:[1,2,3,4,5]}]}));
 const snapshot={settings:{onboarded:true,flashcardTtsEnabled:false,studyPlanningMode:'topics',yearGroup:'5th',termStart:addDays(today,-30),termEnd:addDays(today,90)},subjects,
  tasks:rows.map((row,i)=>({id:'demo-task-'+row.id,subjectId:row.id,title:['Complete algebra exercises','Review motion worksheet','Revise demand and supply','Plan poetry essay','Practise vocabulary','Revise key signatures','Solve kinematics questions'][i],type:'homework',done:false,minutes:15+i*5,due:i===0?today:addDays(today,1+i),important:i===0})),
  events:[...events,{id:'demo-study',name:'Study session',type:'study',studyKind:'supervised',skippable:false,slots:[{id:'demo-study-slot',start:'16:15',end:'17:30',days:[1,2,3,4,5]}]}],
  classTopics:rows.map(row=>({id:'demo-topic-'+row.id,subjectId:row.id,label:row.topic,status:'in-progress'})),
  flashcardDecks:rows.map(row=>({id:'demo-deck-'+row.id,subjectId:row.id,topic:row.topic,keepOrder:true,createdAt:Date.now(),cards:row.questions.map(([front,back],i)=>({id:'demo-card-'+row.id+'-'+i,front,back,...((row.id==='maths'||row.id==='spanish'||row.id==='music'&&i===0)?{data:{exactRecallV1:{version:1,answers:[back]}}}:{})}))})),
  subjectNoteSections:rows.map(row=>({id:'demo-section-'+row.id,subjectId:row.id,name:'General'})),
  subjectNotes:[{id:'demo-note-physics',subjectId:'physics',sectionId:'demo-section-physics',title:'Motion diagram',type:'maths',board:{canvasWidth:1000,canvasHeight:640,shapes:[{id:'demo-shape',t:'rect',x:100,y:100,w:200,h:100,color:'#3763e4',sw:4}]},gridSize:28,updatedAt:Date.now()}],
  exams:[{id:'demo-exam',name:'Practice exams',kind:'mock',start:nextWeek,end:addDays(nextWeek,4),sittings:[{id:'demo-sitting-maths',subjectId:'maths',date:nextWeek,time:'09:00',end:'11:00',notes:'Algebra and functions'}]},{id:'demo-completed-exam',name:'Demo completed exam period',kind:'other',assessmentType:'exam',start:addDays(today,-14),end:addDays(today,-13),sittings:[{id:'demo-completed-maths',subjectId:'maths',date:addDays(today,-14),time:'09:00',end:'11:00',topicsUnknown:true,result:{markingType:'lc',level:'H',band:2,percent:82,notes:'Algebra went well.'}},{id:'demo-completed-physics',subjectId:'physics',date:addDays(today,-13),time:'09:00',end:'11:00',topicsUnknown:true,result:{markingType:'lc',level:'H',band:3,percent:74,notes:'Revise motion graphs.'}}]}],
  reminders:[{id:'demo-reminder',targetDate:tomorrow,text:'Bring physics notes',general:true,importance:true,time:'08:00'}],
  holidays:[{id:'demo-holiday',name:'Sample school break',kind:'holiday',start:addDays(today,14),end:addDays(today,18)}],
  pastPapers:[{id:'demo-result-maths',subjectId:'maths',year:2025,result:{markingType:'percent',percent:78,notes:'Sample practice paper'}}],
  coins:120,longestStudyStreak:4,gameSettings:{snake:{speed:'normal'}}
 };
 const library=readStudyDecks(snapshot),versions=sourceContentIndex(snapshot);
 if(library.status!=='ready')return snapshot;
 return {...snapshot,flashcardDecks:snapshot.flashcardDecks.map(deck=>({...deck,aiQuiz:{questions:(library.decks.find(d=>d.id===deck.id)?.cards??[]).flatMap(card=>{const question=recallQuestion(card,deck.id);const version=questionSourceVersion(question,versions);return version?[{...question,learningSourceVersion:version}]:[];})}}))};
}
