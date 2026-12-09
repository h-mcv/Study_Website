import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AccountFlashcardEditor} from '../../../preview/src/features/flashcards/AccountFlashcardEditor';
import {type LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';
import {type StudyMutation} from '../../../preview/src/data/account-study-writer';
const initial:LegacyStudySnapshot={settings:{},subjects:[{id:'m',name:'Maths'}],flashcardDecks:[{id:'d',subjectId:'m',topic:'Algebra',isPrivate:true,sections:[{id:'s',name:'Equations',subs:[]}],cards:[{id:'a',front:'Original',back:'Answer',secId:'s'}]}],flashcardFolders:[]};
let current=initial,writes=0,revision='r0';
export const inspect=()=>({snapshot:structuredClone(current),writes});
function Fixture(){
 const [snapshot,setSnapshot]=useState(initial);
 async function save(expected:string,change:StudyMutation){
  if(expected!==revision)return false;
  const result=change(current);if('error' in result)return false;
  current=result.snapshot;revision='r'+(++writes);setSnapshot(current);return true;
 }
 return <AccountFlashcardEditor owner="fixture-a" snapshot={snapshot} revision={revision} save={save}/>;
}
export function mount(container:HTMLElement){createRoot(container).render(<Fixture/>);}
