import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type LegacyStudySnapshot } from '../../../preview/src/data/legacy-snapshot';
import { ClassesView } from '../../../preview/src/features/classes/ClassesView';
import { CaoView } from '../../../preview/src/features/cao/CaoView';
import { applyTopicCommand } from '../../../preview/src/features/classes/class-topic-commands';
import { applyWordbankCommand } from '../../../preview/src/features/classes/wordbank-commands';
import { applyCourseCommand } from '../../../preview/src/features/cao/cao-records';

let snapshot:LegacyStudySnapshot={settings:{},subjects:[{id:'spanish',name:'Spanish',category:'language',taxonomyId:'spanish'}],classTopics:[{id:'topic',subjectId:'spanish',label:'Grammar',status:'learning'},{id:'other',subjectId:'spanish',label:'Writing',status:'learning'}],wordbankVocab:[{id:'v',subjectId:'spanish',phrase:'hola',english:'hello'},{id:'v2',subjectId:'spanish',phrase:'adiós',english:'goodbye'}],wordbankVerbs:[{id:'verb',subjectId:'spanish',infinitive:'ser',english:'be',conjugations:{present:{forms:[{pronoun:'yo',form:'soy'}]}}}],wordbankSynonyms:[{id:'syn',subjectId:'spanish',word:'bonito',synonyms:['bello']}],caoCourses:[{id:'a',code:'AA001',name:'Example A',order:0},{id:'b',code:'BB002',name:'Example B',order:1}],studyPlans:{'2026-12-08':{blocks:[{items:[{id:'logged',logged:true},{id:'suggestion',logged:false}]}]}},unrelated:{keep:true}};
export function read(){return snapshot;}
function Fixture(){
 const [current,setCurrent]=useState(snapshot);
 async function apply(result:ReturnType<typeof applyTopicCommand>){if('error' in result)return false;snapshot=result.snapshot;setCurrent(snapshot);return true;}
 return <><ClassesView snapshot={current} saveTopic={command=>apply(applyTopicCommand(snapshot,command,'2026-12-08'))} saveWordbank={command=>apply(applyWordbankCommand(snapshot,command,'2026-12-08'))}/><CaoView snapshot={current} saveCourse={command=>apply(applyCourseCommand(snapshot,command))}/></>;
}
createRoot(document.getElementById('app')!).render(<Fixture/>);
