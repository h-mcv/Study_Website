import assert from 'node:assert/strict';
import test from 'node:test';
import {archiveSelection,readExamMarkEvidence,readExamEvidence} from '../preview/src/features/learning/exam-evidence.ts';
import {applyExamPrepCommand} from '../preview/src/features/exam-prep/exam-prep-history.ts';
import {generationFocus} from '../preview/src/features/learning/generation-policy.ts';
import {prepareAdaptiveGeneration} from '../preview/src/features/flashcards/adaptive-generation.ts';
import {createReviewEvidence} from '../preview/src/features/learning/evidence-contract.ts';
import {DAY} from '../preview/src/features/learning/engine.ts';
const now=1_800_000_000_000;
const paper={id:'lc/physics/2025/paper.pdf',cycle:'lc',subjectId:'physics',subjectName:'Physics',year:2025,label:'Higher Level Paper 1',language:'English',kind:'paper',level:'higher',bytes:1000};
const scheme={...paper,id:'lc/physics/2025/marking_scheme.pdf',label:'Higher Level Paper 1 Marking Scheme',kind:'scheme'};
const feedback={points:[{criterion:'Formula',available:4,awarded:4,feedback:'Correct'},{criterion:'Calculation',available:6,awarded:2,feedback:'Partly correct'}],earned:6,max:10,workedAnswer:'Use the formula',next:'Practise calculations',mistakeType:'calculation'};
const base=()=>({settings:{},subjects:[{id:'p',name:'Physics',taxonomyId:'physics'}],examPrep:{year:2027,attempts:[],mistakes:[]}});
const command={kind:'record-mark',subjectId:'p',topic:'Motion',year:2027,question:'Question 1(a)',feedback,capture:{attemptId:'11111111-1111-4111-8111-111111111111',repeated:false,archive:archiveSelection(paper,scheme,5,3)}};
test('marking writer retains valid component scores, source context and distinct paper and target years',()=>{
 const s=base(),saved=applyExamPrepCommand(s,command,now);
 assert.ok(saved.snapshot,saved.error);
 const row=saved.snapshot.examPrep.attempts[0],mark=row.learningMark;
 assert.equal(row.year,2027);assert.equal(mark.archive.paperYear,2025);assert.equal(mark.archive.schemePage,5);
 assert.equal(mark.earned,6);assert.equal(mark.points[1].awarded,2);assert.equal(mark.independence,'unknown');
 assert.equal(readExamEvidence(saved.snapshot,now).groups[0].earned,6);
 assert.ok(applyExamPrepCommand(saved.snapshot,command,now+1).error);
 assert.equal(s.examPrep.attempts.length,0);
});
test('archive pairing and inconsistent, duplicate or wrong-subject records fail closed',()=>{
 assert.equal(archiveSelection(paper,{...scheme,level:'ordinary'},5),null);
 assert.equal(archiveSelection(paper,{...scheme,label:'Higher Level Paper 2 Marking Scheme'},5),null);
 assert.ok(applyExamPrepCommand(base(),{...command,capture:{...command.capture,archive:{...command.capture.archive,subjectKey:'maths'}}},now).error);
 const s=applyExamPrepCommand(base(),command,now).snapshot,row=s.examPrep.attempts[0];
 assert.equal(readExamMarkEvidence({...row.learningMark,earned:9},'physics'),null);
 s.examPrep.attempts.push(structuredClone(row));
 assert.equal(readExamEvidence(s,now).results.length,0);
});
function fixture(score){
 const q={id:'q',question:'State the speed formula',answer:'Distance / time',objective:'Speed formula',type:'definition',dimension:'recall',sourceRefs:[{deckId:'d',cardId:'c'}],dueAt:now-DAY};
 const history=Array.from({length:6},(_,i)=>{const id='s'+i;return {id,sessionId:id,questionId:q.id,at:now-(24-i*4)*DAY,score,type:q.type,dimension:q.dimension,sourceRefs:q.sourceRefs,learningEvidence:createReviewEvidence(q,'matching',true,id)};});
 return {settings:{},subjects:[{id:'p',name:'Physics'}],flashcardDecks:[{id:'d',subjectId:'p',topic:'Motion',cards:[{id:'c',front:'Speed formula',back:'Distance / time'}],aiQuiz:{questions:[q]}}],flashcardLearning:{reviewHistory:history}};
}
test('generation policy moves strong recall towards application and weak recall towards repair',()=>{
 const strong=fixture(1),weak=fixture(0),key=JSON.stringify(['d','c']);
 assert.equal(generationFocus(strong,['d'],'mixed',now).get(key).reason,'transfer-probe');
 assert.equal(generationFocus(weak,['d'],'short',now).get(key).reason,'repair');
 assert.equal(generationFocus(strong,['d'],'mcq',now).size,0);
 const plan=prepareAdaptiveGeneration(strong,['d'],'mixed',now);
 assert.equal(plan.learningGoals[0].sourceKey,plan.sources[0].key);
 assert.equal(plan.learningGoals[0].dimension,'application');
 assert.ok(plan.learningGoals[0].difficulty>=-2&&plan.learningGoals[0].difficulty<=2);
});
test('generation ignores old, self-marked or ambiguous multi-source evidence',()=>{
 const s=fixture(1);
 for(const row of s.flashcardLearning.reviewHistory)row.learningEvidence.marking='self';
 assert.equal(generationFocus(s,['d'],'mixed',now).size,0);
 assert.equal(prepareAdaptiveGeneration(s,['d'],'mixed',now).learningGoals,undefined);
});
