import {SettingsHelp,studyPreferenceHelp} from './SettingsHelp';
import {useEffect,useState,type FormEvent} from 'react';
import {NativeButton,NativeInput,NativeTextArea} from '../../ui/native-controls';
import {LegacyDialog} from '../../parity/LegacyDialog';
import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot';
import type {AccountStudyWriter} from '../../data/account-study-writer';
import {TimetableDateField} from '../planner/TimetablePickers';
import '../planner/legacy-timetable.css';
import {applyAccountProfile,yearGroups,type ProfilePatch} from './account-profile';

export const settingsProfileForm='legacy-settings-profile';
const keys=['firstName','lastName','dob','yearGroup','termStart','termEnd'] as const;
const value=(source:unknown)=>typeof source==='string'?source:'';

type Props={snapshot:LegacyStudySnapshot;revision:string;writer:Pick<AccountStudyWriter,'commit'>;disabled:boolean;onPendingChange:(pending:boolean)=>void};
export function SettingsProfile({snapshot,revision,writer,disabled,onPendingChange,onSaved}:{onSaved:()=>void}&Props){
 const [edit,setEdit]=useState<{revision:string;patch:ProfilePatch}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=!!edit||busy,stale=!!edit&&edit.revision!==revision;
 useEffect(()=>{onPendingChange(pending);return()=>onPendingChange(false);},[onPendingChange,pending]);
 function set(key:typeof keys[number],next:string){
  const patch={...edit?.patch,[key]:next};
  if(next===value(snapshot.settings[key]))delete patch[key];
  setEdit(Object.keys(patch).length?{revision:edit?.revision??revision,patch}:null);
 }
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(disabled||busy||stale)return;
  if(!edit){onSaved();return;}
  setBusy(true);setError('');
  try{
   const result=await writer.commit(edit.revision,current=>applyAccountProfile(current,edit.patch));
   if(result.status==='saved'){setEdit(null);onSaved();}
   else setError('message' in result?result.message:'The changes were not confirmed. Your edits are still open.');
  }catch{setError('The changes were not confirmed. Your edits are still open.');}
  finally{setBusy(false);}
 }
 const read=(key:typeof keys[number])=>edit?.patch[key]??value(snapshot.settings[key]);
 return <form id={settingsProfileForm} className="settings-original-profile" aria-label="Profile settings" onSubmit={save}>
  <fieldset disabled={disabled||busy||stale}>
   <div className="settings-row card section"><div className="settings-field-grid">
    <div className="settings-compact-field"><label>First name<NativeInput value={read('firstName')} maxLength={160} onChange={event=>set('firstName',event.target.value)}/></label><SettingsHelp label="First name">Your given name as displayed in your profile.</SettingsHelp></div>
    <div className="settings-compact-field"><label>Last name<NativeInput value={read('lastName')} maxLength={160} onChange={event=>set('lastName',event.target.value)}/></label><SettingsHelp label="Last name">Your surname as displayed in your profile.</SettingsHelp></div>
   </div></div>
   <div className="settings-row card section"><div className="settings-compact-field"><TimetableDateField label="Date of birth" value={read('dob')} onChange={next=>set('dob',next)}/><SettingsHelp label="Date of birth">Your date of birth is an optional profile field.</SettingsHelp></div></div>
   <div className="settings-row card section settings-stack"><div className="settings-title"><strong>Year</strong><SettingsHelp label="Year">Choose your current school year to tailor the curriculum and study recommendations.</SettingsHelp></div>
    <div className="type-picker" role="group" aria-label="School year">{yearGroups.map(year=><NativeButton unstyled type="button" className={'type-option'+(read('yearGroup')===year?' selected':'')} aria-pressed={read('yearGroup')===year} key={year} onClick={()=>set('yearGroup',year)}>{year} Year</NativeButton>)}</div>
   </div>
   <div className="settings-row card section settings-stack"><div className="settings-title"><strong>School year</strong><SettingsHelp label="School year">Set the first and last day of your school year. The timetable only applies within these dates.</SettingsHelp></div>
    <div className="settings-field-grid"><div className="settings-compact-field"><TimetableDateField label="Term starts" value={read('termStart')} onChange={next=>set('termStart',next)}/><SettingsHelp label="Term starts">First day your school timetable applies.</SettingsHelp></div><div className="settings-compact-field"><TimetableDateField label="Term ends" value={read('termEnd')} onChange={next=>set('termEnd',next)}/><SettingsHelp label="Term ends">Last day your school timetable applies.</SettingsHelp></div></div>
   </div>
  </fieldset>
  {stale&&<p role="status">Account data changed while you were editing. Discard these fields and reopen the review before saving.</p>}
  {error&&<p role="status">{error}</p>}
  {pending&&<NativeButton unstyled type="button" className="button ghost" disabled={busy} onClick={()=>{setEdit(null);setError('');}}>Discard profile changes</NativeButton>}
 </form>;
}

const preferences=[
 ['intensity','How much do you want to study overall?',[['light','Light'],['moderate','Moderate'],['intense','Intense']]],
 ['pointsTarget',"Points you're hoping for",['Under 300','300–399','400–499','500–599','600+'].map(label=>[label,label])],
 ['timeOfDay','When do you focus best?',[['morning','Morning'],['afternoon','Afternoon'],['evening','Evening'],['flexible','No strong preference']]],
 ['weekendBalance','Weekday vs weekend',[['weekday','Weekdays'],['weekend','Weekends'],['even','Even']]],
 ['sessionLength','Session length',[['short','Shorter sessions'],['long','Longer sessions'],['flexible','Flexible']]],
] as const;

type StudyPreferencesProps=Props&{onClose:()=>void};

export function StudyPreferencesSettings({onClose,...props}:StudyPreferencesProps){
 const [open,setOpen]=useState(false);
 return <>
  <div className="settings-row card section"><div className="settings-title"><strong>Study preferences</strong><SettingsHelp label="Study preferences">Set your workload, points target, preferred time of day, weekend balance and session length.</SettingsHelp></div><NativeButton unstyled type="button" className="button" disabled={props.disabled||open} onClick={()=>setOpen(true)}>Edit</NativeButton></div>
  {open&&<StudyPreferencesDialog {...props} onClose={()=>{setOpen(false);onClose();}}/>}
 </>;
}

export function StudyPreferencesDialog({snapshot,revision,writer,disabled,onPendingChange,onClose}:StudyPreferencesProps){
 const [expected]=useState(revision),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [patch,setPatch]=useState<NonNullable<ProfilePatch['studyPreferences']>>({});
 const current=isRecord(snapshot.settings.studyPreferences)?snapshot.settings.studyPreferences:{};
 const eligible=snapshot.settings.yearGroup==='5th'||snapshot.settings.yearGroup==='6th';
 useEffect(()=>{onPendingChange(true);return()=>onPendingChange(false);},[onPendingChange]);
 function close(){if(!busy)onClose();}
 async function save(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(busy||disabled||expected!==revision)return;
  if(!Object.keys(patch).length){close();return;}
  setBusy(true);setError('');
  try{
   const result=await writer.commit(expected,current=>applyAccountProfile(current,{studyPreferences:patch}));
   if(result.status==='saved')onClose();
   else setError('message' in result?result.message:'The changes were not confirmed. Your choices are still open.');
  }catch{setError('The changes were not confirmed. Your choices are still open.');}
  finally{setBusy(false);}
 }
 return <LegacyDialog label="Study preferences" close={close} wide>
   <div className="settings-dialog-head"><h2>Study preferences</h2><NativeButton unstyled type="button" className="button icon" aria-label="Close study preferences" disabled={busy} onClick={close}>×</NativeButton></div>
   <form onSubmit={save} className="settings-preference-form"><div className="settings-dialog-body">
    {preferences.filter(([key])=>key!=='pointsTarget'||eligible).map(([key,label,options])=><fieldset key={key} className="settings-prefs-group" disabled={busy||disabled||expected!==revision}><legend>{label} <SettingsHelp label={label}>{studyPreferenceHelp[key]}</SettingsHelp></legend><div className="type-picker settings-study-choices">{options.map(([id,text])=>id&&<NativeButton unstyled type="button" key={id} className={'type-option'+((patch[key]??current[key])===id?' selected':'')} aria-pressed={(patch[key]??current[key])===id} onClick={()=>setPatch(previous=>({...previous,[key]:id}))}>{text}</NativeButton>)}</div></fieldset>)}
    <div className="settings-compact-field"><label className="settings-single-field">Anything else?<NativeTextArea value={patch.notes??value(current.notes)} maxLength={4000} disabled={busy||disabled||expected!==revision} placeholder="e.g. I'd rather study late on Saturday and keep Sunday free" onChange={event=>setPatch(previous=>({...previous,notes:event.target.value}))}/></label><SettingsHelp label="Other study preferences">Optional notes about constraints or preferences that the planner should consider.</SettingsHelp></div>
    {expected!==revision&&<p role="status">Account data changed. Reopen this dialog to review the latest choices.</p>}
    {error&&<p role="status">{error}</p>}
   </div><div className="settings-dialog-foot"><NativeButton unstyled type="button" className="button" disabled={busy} onClick={close}>Cancel</NativeButton><NativeButton unstyled type="submit" className="button primary" disabled={busy||disabled||expected!==revision}>Save</NativeButton></div></form>
 </LegacyDialog>;
}
