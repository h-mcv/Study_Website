import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';
import type {AccountStudyWriter} from '../../../preview/src/data/account-study-writer';
import type {StudySessionState} from '../../../preview/src/data/study-session';
import {createStudyAiJson} from '../../../preview/src/data/study-ai-json';
import {LegacySetupAssistant,type SetupTourPath} from '../../../preview/src/features/account/LegacySetupAssistant';
import {GuidedAccountSetup} from '../../../preview/src/features/account/GuidedAccountSetup';
import {ParityContext} from '../../../preview/src/parity/presentation';
import {StudyPreferencesDialog} from '../../../preview/src/features/account/SettingsProfile';
import {SparkyDock} from '../../../preview/src/features/assistant/SparkyDock';
import Sparky from '../../../preview/src/features/assistant/Sparky';
import {variant} from '../../../preview/src/site';
import '../../../preview/src/styles.css';
import '../../../preview/src/parity/legacy-layout.css';
import '../../../preview/src/features/account/settings-dialog.css';

const state:StudySessionState={status:'account',accountId:'fixture',local:{status:'absent'},cloud:{status:'absent'},guestReview:null};
const session={getSnapshot:()=>state,subscribe:()=>()=>{}};
const requests:unknown[]=[];
const writes:LegacyStudySnapshot[]=[];
export const requestBodies=()=>requests;
export const savedSnapshots=()=>writes;
const request=createStudyAiJson({async invoke(_name,{body}){
 requests.push(body);
 return {data:{candidates:[{content:{parts:[{text:JSON.stringify({reply:'Fixture answer',proposal:null})}]}}]},error:null};
}},session);

function Fixture(){
 const [snapshot,setSnapshot]=useState<LegacyStudySnapshot>({settings:{firstName:'Aoife',yearGroup:variant==='lc'?'6th':'3rd',onboarded:true},events:[]});
 const [onboarding,setOnboarding]=useState(false),[savedSchool,setSavedSchool]=useState('');
 const [revision,setRevision]=useState('fixture-v1');
 const [path,setPath]=useState<SetupTourPath>('/timetable');
 const [welcome,setWelcome]=useState(0),[photo,setPhoto]=useState(0),[preferences,setPreferences]=useState(false);
 const writer:Pick<AccountStudyWriter,'commit'>={commit:async(expected,change)=>{
  if(expected!==revision)return {status:'conflict'};
  const result=change(snapshot);
  if('error' in result)return {status:'rejected',message:result.error};
  writes.push(result.snapshot);setSnapshot(result.snapshot);setRevision(revision+'-next');
  return {status:'saved',revision:revision+'-next',snapshot:result.snapshot};
 }};
 function add(type:'class'|'sleep'){
  setSnapshot({...snapshot,events:[...(Array.isArray(snapshot.events)?snapshot.events:[]),{id:type,type}]});
 }
 return <div className="parity-surface preview-shell app-shell sl-ui">
  <main>
   <h1>Fixture page {path}</h1>
   <button type="button" onClick={()=>setWelcome(value=>value+1)}>Finish onboarding fixture</button>
   <button type="button" onClick={()=>{
    setSnapshot({...snapshot,settings:{...snapshot.settings,onboarded:false,termStart:'2026-09-01',termEnd:'2027-06-03'},subjects:[{id:'retained-maths',name:'Mathematics'}]});
    setOnboarding(true);
   }}>Begin onboarding form fixture</button>
   <output aria-label="Saved onboarding school">{savedSchool}</output>
   <button type="button" onClick={()=>add('class')}>Save a class fixture</button>
   <button type="button" onClick={()=>add('sleep')}>Save a sleep fixture</button>
   {path==='/timetable'&&<button type="button" className="button primary" aria-label="Add to timetable">＋</button>}
   <output aria-label="Saved intensity">{String((snapshot.settings.studyPreferences as Record<string,unknown>|undefined)?.intensity??'')}</output>
  </main>
  <LegacySetupAssistant snapshot={snapshot} welcomeRequest={welcome} openPhoto={()=>setPhoto(value=>value+1)} openPreferences={()=>setPreferences(true)} navigate={setPath}/>
  {onboarding&&<ParityContext.Provider value={{identity:{status:'account',firstName:'Aoife',yearGroup:''},reportIdentity:()=>{},authMode:null,authVisible:false}}>
   <GuidedAccountSetup snapshot={snapshot} revision={revision} writer={writer} onSaved={schoolId=>{setSavedSchool(schoolId);setOnboarding(false);}}/>
  </ParityContext.Provider>}
  {preferences&&<StudyPreferencesDialog snapshot={snapshot} revision={revision} writer={writer} disabled={false} onPendingChange={()=>{}} onClose={()=>setPreferences(false)}/>}
  <SparkyDock inline={false} blocked={false} pending={false} legacyStyle openRequest={photo}><Sparky originalUrl="/" request={request} source={{snapshot,revision,commit:async()=>({status:'rejected',message:'Fixture writes use the captured preferences test only.'})}}/></SparkyDock>
 </div>;
}
createRoot(document.getElementById('app')!).render(<Fixture/>);
