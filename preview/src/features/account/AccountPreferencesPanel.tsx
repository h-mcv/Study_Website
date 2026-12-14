import { useContext,useEffect,useRef, useState, type FormEvent } from 'react';
import {readPlanningMode,type PlanningMode} from '../planner/study-plan-generation';
import {applyPlannerCommand} from '../planner/planner-commands';
import {ParityContext} from '../../parity/presentation';
import { NativeButton, NativeInput, NativeSelect } from '../../ui/native-controls';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type AccountStudyWriter } from '../../data/account-study-writer.ts';
import { accountPreferenceChoices, accountPreferenceFlags, accountPreferenceColors, applyAccountPreferences, readAccountPreferences, type AccountPreferences, type AccountPreferencePatch, type PreferenceKey } from './account-preferences.ts';

export { LegacyAccountPreferencesPanel } from './LegacyAccountPreferencesPanel';

const choiceLabels={theme:'Appearance',sidebarMode:'Sidebar',timetableStyle:'Timetable style'};
const optionLabels:Record<string,string>={light:'Light',dark:'Dark',color:'Custom colour',hover:'Expand on hover',expanded:'Always expanded',collapsed:'Always collapsed',boxes:'Boxes',outline:'Outline',monochrome:'Monochrome',table:'Table',periods:'Periods',agenda:'Agenda',day:'Day view',subject:'By subject',gantt:'Timeline',clock:'Clock'};
const flagLabels={
 notificationsEnabled:'Study notifications',chatNotificationsEnabled:'Chat and multiplayer notifications',dyslexiaMode:'Slower guided tours',
 flashcardTtsEnabled:'Speak flashcard terms aloud',flashcardFocusMode:'Hide navigation during flashcard sessions'
};
const colorLabels={themeAccentColor:'Site colour',timetableAccentColor:'Timetable colour'};

export function AccountPreferencesPanel({snapshot,revision,writer,disabled=false,onPendingChange}:{
 snapshot:LegacyStudySnapshot;revision:string;writer:Pick<AccountStudyWriter,'commit'>;disabled?:boolean;onPendingChange?:(pending:boolean)=>void;
}){
 const presentation=useContext(ParityContext),parity=!!presentation,deviceOnly=presentation?.identity.status==='guest';
 const [edit,setEdit]=useState<{revision:string;original:AccountPreferences;draft:AccountPreferences;changed:PreferenceKey[]}|null>(null);
 const [message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 const pending=useRef(false);
 const changed=!!edit&&edit.changed.some(key=>edit.draft[key]!==edit.original[key]);
 useEffect(()=>{onPendingChange?.(busy||changed);return()=>onPendingChange?.(false);},[busy,changed,onPendingChange]);
 function open(){
  const original=readAccountPreferences(snapshot.settings);
  setEdit({revision,original,draft:{...original},changed:[]});setMessage('');
 }
 function change<K extends PreferenceKey>(key:K,value:AccountPreferences[K]){
  setEdit(current=>{
   if(!current)return null;
   const draft={...current.draft,[key]:value};
   const changed=new Set([...current.changed,key]);
   if(key==='theme'&&value==='color'){
    draft.timetableStyle='monochrome';draft.timetableAccentColor=draft.themeAccentColor;
    changed.add('timetableStyle');changed.add('timetableAccentColor');
   }
   if(key==='themeAccentColor'&&draft.theme==='color'){
    draft.timetableAccentColor=draft.themeAccentColor;changed.add('timetableAccentColor');
   }
   return {...current,draft,changed:[...changed]};
  });
 }
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!edit||pending.current||disabled||edit.revision!==revision)return;
  const patch=Object.fromEntries(edit.changed.filter(key=>edit.draft[key]!==edit.original[key]||snapshot.settings[key]!==edit.draft[key]).map(key=>[key,edit.draft[key]])) as AccountPreferencePatch;
  if(!Object.keys(patch).length){setEdit(null);return;}
  pending.current=true;setBusy(true);setMessage('');
  try{
   const result=await writer.commit(edit.revision,current=>applyAccountPreferences(current,patch));
   if(result.status==='saved'){setEdit(null);setMessage(deviceOnly?'Browser preferences saved.':'Account preferences saved.');}
   else setMessage('message' in result?result.message:'The save could not be confirmed. Refresh and review your preferences.');
  }finally{pending.current=false;setBusy(false);}
 }
 return <section className={parity?"planner-form card parity-settings-section":"planner-form"} aria-label="Saved appearance and accessibility preferences">
  <h3>Appearance and accessibility preferences</h3>
  <p>{deviceOnly?'Appearance, sidebar and timetable preferences are saved in the browser planner.':'Appearance, sidebar and timetable preferences are saved in the original account format and apply to the verified account.'} Flashcard focus hides navigation during study; term speech uses a local browser voice when available. Study reminders and replayable walkthroughs are available. Chat and multiplayer alerts require an enabled preference. {!deviceOnly&&' Signed-in activity reports use a limited set of generic feature names, not your study content or messages.'}</p>
  {!edit?<NativeButton type="button" disabled={disabled} onClick={open}>Edit appearance and accessibility</NativeButton>:<form onSubmit={save}>
   <fieldset disabled={disabled||busy||edit.revision!==revision}>
    {(Object.keys(accountPreferenceChoices) as (keyof typeof accountPreferenceChoices)[]).map(key=>parity?<div className="settings-row parity-settings-choice" key={key}><strong>{choiceLabels[key]}</strong><div className={key==='timetableStyle'?'type-picker':'sl-row'} role="group" aria-label={choiceLabels[key]}>{accountPreferenceChoices[key].map(value=><NativeButton type="button" className={(key==='timetableStyle'?'type-option':'button')+(edit.draft[key]===value?' selected primary':' ghost')} key={value} aria-pressed={edit.draft[key]===value} onClick={()=>change(key,value as AccountPreferences[typeof key])}>{key==='theme'?(value==='light'?'☀ ':value==='dark'?'☾ ':'🎨 '):''}{optionLabels[value]}</NativeButton>)}</div></div>:<label key={key}>{choiceLabels[key]}<NativeSelect value={edit.draft[key]} onChange={event=>change(key,event.currentTarget.value as AccountPreferences[typeof key])}>
     {accountPreferenceChoices[key].map(value=><option key={value} value={value}>{optionLabels[value]}</option>)}
    </NativeSelect></label>)}
    {accountPreferenceColors.filter(key=>!parity||(key==='themeAccentColor'?edit.draft.theme==='color':edit.draft.timetableStyle==='monochrome')).map(key=><label className={parity?"settings-row":undefined} key={key}>{colorLabels[key]}<NativeInput type="color" value={edit.draft[key]} onChange={event=>change(key,event.currentTarget.value)}/></label>)}
    {accountPreferenceFlags.map(key=><label className={parity?"settings-row parity-settings-toggle":undefined} key={key}><NativeInput type="checkbox" checked={edit.draft[key]} onChange={event=>change(key,event.currentTarget.checked)}/>{flagLabels[key]}</label>)}
    <NativeButton type="submit">Save appearance preferences</NativeButton>
   </fieldset>
   {edit.revision!==revision&&<p role="status">Saved data changed. Reopen this form before saving.</p>}
   <NativeButton type="button" disabled={busy} onClick={()=>{setEdit(null);setMessage('');}}>Close appearance editor</NativeButton>
  </form>}
  {message&&<p role="status">{message}</p>}
 </section>;
}

const planningChoices:readonly {id:PlanningMode;label:string;description:string}[]=[
 {id:'topics',label:'Topic by topic',description:'Plan the exact topics and homework to work on.'},
 {id:'subject',label:'Subject only',description:'Plan the subject; you choose what to do within it.'},
 {id:'none',label:'Nothing',description:'Leave study content for you to choose.'},
 {id:'custom',label:'My own timetable',description:'Build your own weekly study timetable: choose subjects and duration.'}
];
export function AccountPlanningModePanel({snapshot,revision,writer,disabled=false,onPendingChange}:{snapshot:LegacyStudySnapshot;revision:string;writer:Pick<AccountStudyWriter,'commit'>;disabled?:boolean;onPendingChange:(value:boolean)=>void}){
 const mode=readPlanningMode(snapshot.settings);
 const [edit,setEdit]=useState<{revision:string;mode:PlanningMode}|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false);
 useEffect(()=>{onPendingChange(busy||!!edit&&edit.mode!==mode);return()=>onPendingChange(false);},[busy,edit,mode,onPendingChange]);
 async function save(){
  if(!edit||!mode||disabled||pending.current||edit.revision!==revision)return;
  if(edit.mode===mode){setEdit(null);return;}
  pending.current=true;setBusy(true);setMessage('');
  try{
   const result=await writer.commit(edit.revision,current=>applyPlannerCommand(current,{kind:'set-planning-mode',mode:edit.mode}));
   if(result.status==='saved'){setEdit(null);setMessage('Study planning mode saved. Existing logged work is unchanged.');}
   else setMessage('message' in result?result.message:'The change could not be confirmed. Refresh and review the current setting.');
  }finally{pending.current=false;setBusy(false);}
 }
 return <section className="card section parity-settings-section sl-stack" aria-label="Study planning preference"><h3>What should study blocks plan?</h3><p className="small">Choose what study blocks contain. Homework due soon is included in the automatic modes.</p>
 {mode===null?<p role="status">The saved planning setting is not recognized. Review the saved data before changing it.</p>:!edit?<><p><strong>{planningChoices.find(choice=>choice.id===mode)?.label}</strong></p><NativeButton type="button" disabled={disabled} onClick={()=>{setMessage('');setEdit({revision,mode});}}>Edit study planning mode</NativeButton></>:<><div className="type-picker" role="group" aria-label="Study planning mode">{planningChoices.map(choice=><NativeButton type="button" key={choice.id} disabled={disabled||busy||edit.revision!==revision} aria-pressed={edit.mode===choice.id} className={'type-option'+(edit.mode===choice.id?' selected':'')} onClick={()=>setEdit({...edit,mode:choice.id})}><strong>{choice.label}</strong><span>{choice.description}</span></NativeButton>)}</div><div className="sl-row"><NativeButton type="button" disabled={disabled||busy||edit.revision!==revision} className="button primary" onClick={()=>void save()}>Save planning mode</NativeButton><NativeButton type="button" disabled={busy} onClick={()=>{setEdit(null);setMessage('');}}>Cancel planning edit</NativeButton></div>{edit.revision!==revision&&<p role="status">Saved data changed. Cancel and reopen the editor before saving.</p>}</>}
 {mode==='custom'&&!edit&&<a href="/study">Open Study to edit your weekly study template</a>}{message&&<p role="status">{message}</p>}</section>;
}
