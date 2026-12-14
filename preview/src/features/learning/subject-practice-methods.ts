import {classifySubject,subjectTaxonomy,type SubjectProfile} from '../../data/subject-profile.ts';
import {learningTopicKey} from './book-catalogue.ts';

export type PracticeMethod={
 id:string;label:string;minutes:number;minimum:number;attempt:string;check:string;medium:'either'|'offline'; supported?:true;
};
const method=(id:string,label:string,minutes:number,minimum:number,attempt:string,check:string,medium:PracticeMethod['medium']='either'):PracticeMethod=>({id,label,minutes,minimum,attempt,check,medium});
const exercise=method('exercise','Apply knowledge in an exercise',20,10,'Choose an exercise from this confirmed section that does not require untaught material. Close the solution and work through the problem.','Open the worked solution or ask your teacher. Identify the first incorrect or missing step and redo it without looking.');
/** Supported recovery is selected only when there is a specific need.
 * The student supplies a trusted worked solution or teacher model. This
 * activity is instructional, not an independent scored observation. */
export const workedExample:PracticeMethod={...method('worked-example','Study a worked example and complete a missing step',15,10,'Find a correct worked example, teacher explanation or model response for this covered skill. Study why each step is needed. Cover the next step or part of the model, try to reconstruct it, then check. If you have no trustworthy example, choose another activity or ask your teacher.','Identify the step or reasoning that was difficult. Explain it in your own words, then close the model and attempt a similar task independently later.'),supported:true};
const recall=method('recall','Recall from memory (blurting)',15,10,'Close your notes. Write everything you can remember about this section: key ideas, definitions, relationships, and examples. Leave gaps rather than checking notes yet.','Open your notes. Identify missing or inaccurate ideas, then close the notes and retrieve those ideas again.');
const explain=method('explain','Explain a concept without notes',15,10,'Choose an idea in this section. Explain it in your own words, including why it works, an example and any limitations. Keep notes closed.','Compare with your notes or teacher explanation. Correct the missing reasoning and explain it again without notes.');
const problem=method('problem','Solve an unfamiliar problem',25,15,'Choose a problem from the covered section that you have not recently practised. Work out the approach yourself and show every step. Keep the solution closed.','Compare your method and final answer with the worked solution. Find the first divergence, correct it and attempt a different suitable problem later.');
const diagram=method('diagram','Draw and explain a diagram',15,10,'Choose a relevant diagram, graph or model from this covered section. Draw it from memory, label it and explain the relationships without looking at the original.','Compare the original with your drawing. Correct missing labels, axes, units, direction and relationships as applicable. Redraw it from memory.','offline');
const practical=method('practical','Recall an investigation or practical',20,10,'Choose a practical investigation already covered in class. Recall its purpose, equipment, method, measurements, safety and sources of uncertainty where relevant. Do not carry out an experiment unsupervised.','Check your class practical notes. Correct missing details, and explain how the procedure supports its conclusion.');
const essay=method('essay','Write an argument or analytical paragraph',25,15,'Choose a question on this covered text or topic from your class materials. Write a direct answer supported by relevant evidence and explanation. Keep model answers closed.','Compare with the question, teacher criteria or marking scheme. Check relevance, specific evidence, reasoning and clarity. Rewrite your weakest paragraph.');
const source=method('source','Interpret a source or document',20,10,'Use a suitable class source, map, extract or document from this section. Answer a question about it before viewing any interpretation. Support each inference with source evidence.','Check your response against the original source and teacher criteria. Distinguish what the source establishes from what you inferred.');
const timeline=method('timeline','Recall a sequence and causal links',15,10,'Reconstruct the covered events or process in order. Explain the causes and consequences rather than simply listing names and dates.','Check chronology and evidence using class materials. Correct inaccurate links and reconstruct the sequence again.');
const languageWriting=method('language-writing','Write in the target language',20,10,'Choose a familiar prompt using language from this covered section. Write your own response without a translator, wordbank or model answer.','Check meaning, agreement, tense, spelling and natural phrasing against your class materials or teacher feedback. Rewrite corrected sentences without looking.');
const speaking=method('speaking','Practise speaking aloud',15,10,'Use a familiar oral prompt from this covered section. Speak aloud without reading a prepared answer. Repeat once with a different example or detail. Use your own recorder if appropriate.','Listen to your own recording if available, or reflect on your attempt. Check vocabulary, grammar, pronunciation and fluency with an appropriate reference or teacher. This is not automated pronunciation assessment.','offline');
const listening=method('listening','Practise listening comprehension',20,10,'Use an authorised recording from the covered material or a teacher-provided exercise at an appropriate level. Listen before viewing the transcript or answer key. Answer the questions or note the main ideas and details.','Replay the difficult parts and compare with the available transcript or answers. Identify missed words or phrases and listen once more without the transcript.');
const musicListening=method('music-listening','Analyse a music extract',20,10,'Use an authorised recording of a piece or extract studied in this section. Listen before looking at analysis notes. Identify relevant musical features and support each observation with what you hear.','Replay the extract and compare with the score or class analysis where available. Check feature identification, terminology and musical evidence.');
const composition=method('composition','Complete a composition or theory exercise',25,15,'Select a composition or theory exercise on material covered in this section. Complete it without the model answer; check by playing or listening where possible.','Compare with teacher guidance or an available solution. Check notation, rhythm, harmony, voice-leading or structure as applicable. Correct the weakest passage.','offline');
const performance=method('performance','Practise a studied performance passage',20,10,'Choose a passage already assigned in this section. Play or sing it slowly, isolate a difficult passage, then repeat in context. Stop if uncomfortable.','Compare with your score and teacher guidance. Note the specific passage to practise again; do not infer an exam performance grade.','offline');
const accounting=method('accounting','Complete an accounting exercise',25,15,'Choose a covered accounting exercise. Complete entries, calculations and required presentation without viewing the worked answer.','Reconcile totals and compare entries and presentation with the solution. Trace the first error rather than copying the corrected total.');
const economics=method('economics','Apply an economic model',25,15,'Choose a covered economic question. Explain the mechanism, draw a relevant labelled graph if required, and apply the reasoning to the situation.','Check assumptions, graph labels and shifts, causal explanation and relevance using the original question and class materials.');
const code=method('code','Write or trace a program',25,15,'Choose a covered programming exercise. Predict output or write a solution without copying an example. Test it on appropriate inputs using your existing coding environment.','Compare with the specification and expected results. Explain and correct any failing case, then test again. Do not execute untrusted code.','offline');
const design=method('design','Complete a design or drawing exercise',25,15,'Choose a covered design, drawing or planning task. Produce your own annotated response using the relevant conventions. Do not use workshop equipment without appropriate supervision.','Compare with the brief and teacher criteria. Identify missing constraints, conventions and improvements.','offline');
const modern=new Set(['irish','french','german','spanish','italian','japanese','mandarin','lote']);
const sciences=new Set(['physics','chemistry','physics-chemistry','biology','science','agricultural-science']);
const essaySubjects=new Set(['english','history','geography','politics-society','classical-studies','religious-education','business','cspe','philosophy','ess','home-economics']);
export function subjectPracticeMethods(name:string,profile?:Pick<SubjectProfile,'taxonomyId'>):PracticeMethod[]{
 // An explicit unknown/custom identity stays generic. A missing identity in a
 // legacy subject may fall back to an exact alias, not a fuzzy match.
 const taxonomyId=profile?.taxonomyId;
 const id=taxonomyId===undefined?classifySubject(name)?.id:subjectTaxonomy.some(t=>t.id===taxonomyId)?taxonomyId:undefined;
 let specific:PracticeMethod[]=[];
 if(id==='maths'||id==='applied-maths')specific=[problem,diagram];
 else if(id&&sciences.has(id))specific=['physics','chemistry','physics-chemistry','science'].includes(id)?[problem,diagram,practical]:[diagram,practical];
 else if(id&&modern.has(id))specific=[languageWriting,speaking,listening];
 else if(id==='latin'||id==='ancient-greek')specific=[languageWriting,source];
 else if(id==='music')specific=[musicListening,composition,performance];
 else if(id==='accounting')specific=[accounting];
 else if(id==='economics')specific=[economics,diagram,essay];
 else if(id==='computer-science')specific=[code,problem];
 else if(id&&essaySubjects.has(id))specific=id==='history'?[essay,source,timeline]:id==='geography'?[source,diagram,essay]:[essay,source];
 else if(id&&['dcg','engineering','technology','construction-studies','art','materials-tech-wood','metalwork'].includes(id))specific=[design,diagram];
 return [...specific,exercise,recall,explain];
}
export function recommendPracticeMethod(methods:readonly PracticeMethod[],availableMinutes:number){
 return methods.find(m=>m.minimum<=availableMinutes)??methods.find(m=>m.id==='exercise')??exercise;
}

/** In guided practice a short time allowance is not a reason to switch
 * to an unrelated subject-specific activity. Keep the preferred method
 * if it fits; otherwise fall back to a general short exercise/retrieval.
 * The manual method list and legacy picker remain unchanged. */
export function recommendGuidedPracticeMethod(methods:readonly PracticeMethod[],availableMinutes:number){
 const first=methods[0];
 if(first&&first.minimum<=availableMinutes)return first;
 return methods.find(m=>m.id==='exercise'&&m.minimum<=availableMinutes)??methods.find(m=>m.minimum<=availableMinutes)??exercise;
}

const knownMethods=new Set([workedExample,exercise,recall,explain,problem,diagram,practical,essay,source,timeline,languageWriting,speaking,listening,musicListening,composition,performance,accounting,economics,code,design].map(m=>m.id));
export function isPracticeMethodId(value:unknown):value is string{
 return typeof value==='string'&&knownMethods.has(value);
}
/** Rotate away from the latest self-checked method when it remains relevant.
 * Only one step of variety, not a mastery model or efficacy prediction. */
export function rotatePracticeMethods(methods:readonly PracticeMethod[],lastMethod:string|undefined){
 const index=methods.findIndex(m=>m.id===lastMethod);
 if(index<0)return [...methods];
 return [...methods.slice(index+1),...methods.slice(0,index+1)];
}


// Exact topic labels that give a specific reason to choose a practice method.
// This is an instructional suggestion only, not a curriculum mapping or
// evidence of coverage. Unrecognised labels retain the subject's starting
// method instead of triggering an arbitrary change of format.
const sectionMethodLabels:Readonly<Record<string,readonly string[]>>={
 problem:['Equations of motion','Linear equations','Quadratic equations','Simultaneous equations','Polynomial division','Differential equations','Difference equations','Calculation','Numerical problems','Integration','Integration by parts','Chain rule','Shortest paths','Minimum spanning trees'],
 diagram:['Graph analysis','Graph interpretation','Graph transformations','Graphs','Ray diagrams','Circuit diagrams','Force diagrams','Free-body diagrams','Venn diagrams','Displacement-time graphs','Speed-time graphs','Diagram drawing'],
 practical:['Experiments','Experimental measurement','Experimental uncertainty','Practical investigation','Practical investigations','Experimental method'],
 source:['Source analysis','Document analysis','Map interpretation','Reading comprehension','Source interpretation'],
 timeline:['Chronology','Timeline','Sequence of events'],
 essay:['Essay writing','Essay practice','Analytical writing','Argument'],
 'language-writing':['Written production','Written expression','Letter writing','Writing practice'],
 speaking:['Oral','Oral examination','Speaking','Oral practice','Spoken production'],
 listening:['Listening comprehension','Listening practice','Aural comprehension'],
 'music-listening':['Music listening','Aural analysis','Listening analysis','Set work','Set works','Musical analysis'],
 composition:['Composition','Harmony','Music theory','Notation','Composition practice'],
 performance:['Performance','Performance practice','Instrumental performance'],
 accounting:['Accounting exercise','Final accounts','Ledger accounts','Bank reconciliation'],
 economics:['Economic model','Supply and demand','Market equilibrium','Price elasticity','Economic graphs'],
 code:['Programming','Algorithms','Code tracing'],
 design:['Technical drawing','Design brief','Design exercise']
};
export function sectionPracticeMethods(methods:readonly PracticeMethod[],labels:readonly string[],lastMethod?:string){
 const keys=new Set(labels.map(learningTopicKey));
 const relevant=methods.filter(m=>sectionMethodLabels[m.id]?.some(label=>keys.has(learningTopicKey(label))));
 if(!relevant.length)return {methods:[...methods],matched:false};
 // Only alternate when the section itself supplies another relevant purpose.
 const ordered=relevant.length>1&&relevant[0]?.id===lastMethod?[...relevant.slice(1),relevant[0]!]:relevant;
 const used=new Set(ordered.map(m=>m.id));
 return {methods:[...ordered,...methods.filter(m=>!used.has(m.id))],matched:true};
}
