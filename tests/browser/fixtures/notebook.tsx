import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type LegacyStudySnapshot } from '../../../preview/src/data/legacy-snapshot';
import { readClassRecords } from '../../../preview/src/features/classes/class-records';
import { Notes } from '../../../preview/src/features/classes/Notes';
import { applyNoteCommand, type NoteCommand } from '../../../preview/src/features/classes/note-commands';

let snapshot:LegacyStudySnapshot={settings:{},subjects:[{id:'m',name:'Maths'}],subjectNoteSections:[{id:'s',subjectId:'m',name:'General'}],subjectNotes:[{id:'n',subjectId:'m',sectionId:'s',title:'Algebra',type:'document',html:'<p>Important <b>formula</b></p>',marginHtml:'<p>Margin note</p>',marginEnabled:false,pageStyle:'blank',board:{shapes:[]},custom:'preserve'},{id:'unsupported',subjectId:'m',sectionId:'s',title:'Original asset',type:'document',html:'<img src="https://invalid.example.test/private.png">'}]};
export function read(){return snapshot;}
function Fixture(){
 const [current,setCurrent]=useState(snapshot);
 async function save(command:NoteCommand){
  const result=applyNoteCommand(snapshot,command);
  if('error' in result)return false;
  snapshot=result.snapshot;setCurrent(snapshot);return true;
 }
 return <Notes subject={readClassRecords(current)[0]!} snapshot={current} save={save}/>;
}
createRoot(document.getElementById('app')!).render(<Fixture/>);
