import {SettingsHelp,preferenceHelp} from './SettingsHelp';
import { useContext,useEffect,useRef, useState, type FormEvent } from 'react';
import {readPlanningMode,type PlanningMode} from '../planner/study-plan-generation';
import {applyPlannerCommand} from '../planner/planner-commands';
import {ParityContext} from '../../parity/presentation';
import {SettingsSection} from './SettingsSection';
import { NativeButton, NativeInput, NativeSelect } from '../../ui/native-controls';
import { type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type AccountStudyWriter } from '../../data/account-study-writer.ts';
import { accountPreferenceChoices, accountPreferenceColors, applyAccountPreferences, readAccountPreferences, type AccountPreferences, type AccountPreferencePatch, type PreferenceKey } from './account-preferences.ts';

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
  <h3 className="settings-category-heading">Appearance and accessibility preferences</h3>
  <SettingsHelp label="Appearance and accessibility preferences">{deviceOnly?'Changes are stored on this device.':'Changes are saved to your account.'}</SettingsHelp>
  {!edit?<NativeButton type="button" disabled={disabled} onClick={open}>Edit appearance and accessibility</NativeButton>:<form onSubmit={save}>
   <fieldset disabled={disabled||busy||edit.revision!==revision}>
    {(Object.keys(accountPreferenceChoices) as (keyof typeof accountPreferenceChoices)[]).map(key=>parity?<div className="settings-row parity-settings-choice" key={key}><div className="settings-title"><strong>{choiceLabels[key]}</strong><SettingsHelp label={choiceLabels[key]}>{preferenceHelp[key]}</SettingsHelp></div><div className={key==='timetableStyle'?'type-picker':'sl-row'} role="group" aria-label={choiceLabels[key]}>{accountPreferenceChoices[key].map(value=><NativeButton type="button" className={(key==='timetableStyle'?'type-option':'button')+(edit.draft[key]===value?' selected primary':' ghost')} key={value} aria-pressed={edit.draft[key]===value} onClick={()=>change(key,value as AccountPreferences[typeof key])}>{key==='theme'?(value==='light'?'☀ ':value==='dark'?'☾ ':'🎨 '):''}{optionLabels[value]}</NativeButton>)}</div></div>:<div className="settings-compact-field" key={key}><label>{choiceLabels[key]}<NativeSelect value={edit.draft[key]} onChange={event=>change(key,event.currentTarget.value as AccountPreferences[typeof key])}>
     {accountPreferenceChoices[key].map(value=><option key={value} value={value}>{optionLabels[value]}</option>)}
    </NativeSelect></label><SettingsHelp label={choiceLabels[key]}>{preferenceHelp[key]}</SettingsHelp></div>)}
    {accountPreferenceColors.filter(key=>!parity||(key==='themeAccentColor'?edit.draft.theme==='color':edit.draft.timetableStyle==='monochrome')).map(key=><div className="settings-compact-field" key={key}><label>{colorLabels[key]}<NativeInput type="color" value={edit.draft[key]} onChange={event=>change(key,event.currentTarget.value)}/></label><SettingsHelp label={colorLabels[key]}>{preferenceHelp[key]}</SettingsHelp></div>)}
    {([{title:'Flashcard preferences',keys:['flashcardTtsEnabled','flashcardFocusMode']},{title:'Notifications',keys:['notificationsEnabled','chatNotificationsEnabled']},{title:'Accessibility',keys:['dyslexiaMode']}] as const).map(group=><SettingsSection key={group.title} title={group.title}>{group.keys.map(key=><div className="settings-compact-field" key={key}><label className={parity?"settings-row parity-settings-toggle":undefined}><NativeInput type="checkbox" checked={edit.draft[key]} onChange={event=>change(key,event.currentTarget.checked)}/>{flagLabels[key]}</label><SettingsHelp label={flagLabels[key]}>{preferenceHelp[key]}</SettingsHelp></div>)}</SettingsSection>)}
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
 {id:'custom',label:'My own timetable',description:'Build your own weekly study timetable: you choose which subjects go in each study session, and for how long.'}
];
export function AccountPlanningModePanel({snapshot,revision,writer,disabled=false,onPendingChange}:{snapshot:LegacyStudySnapshot;revision:string;writer:Pick<AccountStudyWriter,'commit'>;disabled?:boolean;onPendingChange:(value:boolean)=>void}){
 const mode=readPlanningMode(snapshot.settings);
 const [busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const pending=useRef(false);
 useEffect(()=>{onPendingChange(busy);return()=>onPendingChange(false);},[busy,onPendingChange]);
 async function choose(next:PlanningMode){
  if(mode===null||next===mode||disabled||pending.current)return;
  pending.current=true;setBusy(true);setMessage('');
  try{
   const result=await writer.commit(revision,current=>applyPlannerCommand(current,{kind:'set-planning-mode',mode:next}));
   setMessage(result.status==='saved'?'Study planning mode saved. Existing logged work is unchanged.':'message' in result?result.message:'The change could not be confirmed. Refresh and review the current setting.');
  }finally{pending.current=false;setBusy(false);}
 }
 return <section className="settings-row parity-planning-mode" aria-label="Study planning preference">
  <div className="settings-title"><strong>What should study blocks plan?</strong><SettingsHelp label="Study planning mode"><span className="settings-help-options" role="list">{planningChoices.map(choice=><span className="settings-help-option" role="listitem" key={choice.id}><strong>{choice.label}</strong><span>{choice.description}</span></span>)}</span>Homework due soon is included in automatic modes.</SettingsHelp></div>
  {mode===null?<p role="status">The saved planning setting is not recognized. Review the saved data before changing it.</p>:<div className="type-picker" role="group" aria-label="Study planning mode">
   {planningChoices.map(choice=><NativeButton type="button" key={choice.id} disabled={disabled||busy} aria-pressed={mode===choice.id} className={'type-option'+(mode===choice.id?' selected':'')} onClick={()=>void choose(choice.id)}><strong>{choice.label}</strong></NativeButton>)}
  </div>}
  {message&&<p role="status">{message}</p>}
 </section>;
}
