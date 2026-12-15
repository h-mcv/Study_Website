import {SettingsHelp,studyPreferenceHelp} from './SettingsHelp';
import { useContext,useEffect,useState, type FormEvent } from 'react';
import {ParityContext} from '../../parity/presentation';
import { NativeButton, NativeInput, NativeSelect, NativeTextArea } from '../../ui/native-controls';
import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';
import { type AccountStudyWriter } from '../../data/account-study-writer.ts';
import { applyAccountProfile, preferenceOptions, yearGroups, type ProfilePatch } from './account-profile.ts';

const profileFields = ['firstName','lastName','dob','yearGroup','termStart','termEnd'] as const;
const preferenceFields = ['intensity','timeOfDay','weekendBalance','sessionLength','pointsTarget','notes'] as const;
const labels = {
  intensity: 'Study intensity', timeOfDay: 'Best time of day', weekendBalance: 'Weekday or weekend balance',
  sessionLength: 'Session length', pointsTarget: 'Leaving Cert points target'
};
const stringValue = (value: unknown) => typeof value === 'string' ? value : '';
function formValues(snapshot: LegacyStudySnapshot) {
  const preferences = isRecord(snapshot.settings.studyPreferences) ? snapshot.settings.studyPreferences : {};
  return {
    ...Object.fromEntries(profileFields.map(key => [key, stringValue(snapshot.settings[key])])),
    ...Object.fromEntries(preferenceFields.map(key => [key, stringValue(preferences[key])]))
  };
}

export function AccountProfile({ snapshot, revision, writer, disabled = false,onPendingChange }:{
  snapshot: LegacyStudySnapshot; revision: string; writer:Pick<AccountStudyWriter,'commit'>; disabled?: boolean;onPendingChange?: (pending:boolean)=>void;
}) {
  const presentation=useContext(ParityContext),parity=!!presentation,deviceOnly=presentation?.identity.status==='guest';
  const [editing,setEditing] = useState<{ revision: string; values: Record<string,string> } | null>(null);
  const [busy,setBusy] = useState(false), [message,setMessage] = useState('');
  const [dirty,setDirty] = useState<Set<string>>(() => new Set());
  useEffect(()=>{onPendingChange?.(busy||!!editing&&dirty.size>0);return()=>onPendingChange?.(false);},[busy,editing,dirty,onPendingChange]);
  function open() {
    setEditing({ revision, values: formValues(snapshot) });
    setDirty(new Set());
    setMessage('');
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || disabled || busy || editing.revision !== revision) return;
    const values = new FormData(event.currentTarget);
    const patch: ProfilePatch = {};
    for (const key of profileFields) {
      const value = String(values.get(key) ?? '');
      if (dirty.has(key) && value !== editing.values[key]) patch[key] = value;
    }
    const preferences: NonNullable<ProfilePatch['studyPreferences']> = {};
    for (const key of preferenceFields) {
      const value = String(values.get(key) ?? '');
      if (dirty.has(key) && value !== editing.values[key]) preferences[key] = value;
    }
    if (Object.keys(preferences).length) patch.studyPreferences = preferences;
    if (!Object.keys(patch).length) { setEditing(null); return; }
    setBusy(true);setMessage('');
    try {
      const result = await writer.commit(editing.revision, current => applyAccountProfile(current, patch));
      if (result.status === 'saved') { setEditing(null);setMessage(deviceOnly?'Browser profile and study preferences saved.':'Account profile and study preferences saved.'); }
      else setMessage('message' in result ? result.message : 'The save could not be confirmed. Refresh account data before reviewing the form again.');
    } finally {setBusy(false);}
  }
  return <section className={parity?"planner-form card parity-settings-section":"planner-form"} aria-label={deviceOnly?"Browser profile and study preferences":"Account profile and study preferences"}>
    <h3>{parity?"Profile & study preferences":"Account profile and study preferences"}</h3>{parity&&!editing&&<div className="parity-profile-summary"><p><strong>{[snapshot.settings.firstName,snapshot.settings.lastName].filter(value=>typeof value==="string"&&value.trim()).join(" ")||"Your profile"}</strong></p><p className="small">{typeof snapshot.settings.yearGroup==="string"&&snapshot.settings.yearGroup?snapshot.settings.yearGroup+" Year":"School year not selected"}{typeof snapshot.settings.termStart==="string"&&typeof snapshot.settings.termEnd==="string"&&snapshot.settings.termStart&&snapshot.settings.termEnd?" · "+snapshot.settings.termStart+" – "+snapshot.settings.termEnd:""}</p></div>}
    {!editing ? <NativeButton type="button" disabled={disabled} onClick={open}>Edit profile and preferences</NativeButton> :
      <form onSubmit={submit} onChange={event=>{
        const field=event.target;
        if(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)
          setDirty(previous=>new Set([...previous,field.name]));
      }}>
        <fieldset className={parity?"parity-profile-fields":undefined} disabled={disabled || busy || editing.revision !== revision}>
          <div className="settings-compact-field"><label>First name<NativeInput name="firstName" defaultValue={editing.values.firstName} maxLength={160} /></label><SettingsHelp label="First name">Your given name as displayed in your profile.</SettingsHelp></div>
          <div className="settings-compact-field"><label>Last name<NativeInput name="lastName" defaultValue={editing.values.lastName} maxLength={160} /></label><SettingsHelp label="Last name">Your surname as displayed in your profile.</SettingsHelp></div>
          <div className="settings-compact-field"><label>Date of birth (optional)<NativeInput type="date" name="dob" defaultValue={editing.values.dob} /></label><SettingsHelp label="Date of birth">Optional profile field.</SettingsHelp></div>
          {parity?<div className="settings-row parity-settings-choice"><div className="settings-title"><strong>Year</strong><SettingsHelp label="Year">Choose your current school year to tailor curriculum and advice.</SettingsHelp></div><div className="type-picker" role="group" aria-label="School year">{yearGroups.map(year=><label className="type-option parity-radio-choice" key={year}><NativeInput type="radio" name="yearGroup" value={year} defaultChecked={editing.values.yearGroup===year}/><span>{year} Year</span></label>)}</div></div>:<div className="settings-compact-field"><label>School year<NativeSelect name="yearGroup" defaultValue={editing.values.yearGroup}>
            <option value="" disabled>Not selected</option>
            {editing.values.yearGroup && !(yearGroups as readonly string[]).includes(editing.values.yearGroup) && <option value={editing.values.yearGroup}>Existing year</option>}
            {yearGroups.map(year=><option key={year} value={year}>{year} Year</option>)}
          </NativeSelect></label><SettingsHelp label="School year">Your current school year determines the relevant curriculum and advice.</SettingsHelp></div>}
          <div className="settings-compact-field"><label>Term starts<NativeInput type="date" name="termStart" defaultValue={editing.values.termStart} /></label><SettingsHelp label="Term starts">First day your school timetable applies.</SettingsHelp></div>
          <div className="settings-compact-field"><label>Term ends<NativeInput type="date" name="termEnd" defaultValue={editing.values.termEnd} /></label><SettingsHelp label="Term ends">Last day your school timetable applies.</SettingsHelp></div>
          {Object.entries(preferenceOptions).map(([key, options])=><div className="settings-compact-field" key={key}><label>{labels[key as keyof typeof labels]}<NativeSelect name={key} defaultValue={editing.values[key]}>
            <option value="">Not selected</option>
            {editing.values[key] && !(options as readonly string[]).includes(editing.values[key]) && <option value={editing.values[key]}>Existing preference</option>}
            {options.map(value=><option key={value} value={value}>{value}</option>)}
          </NativeSelect></label><SettingsHelp label={labels[key as keyof typeof labels]}>{studyPreferenceHelp[key as keyof typeof studyPreferenceHelp]}</SettingsHelp></div>)}
          <div className="settings-compact-field"><label>Study preference notes<NativeTextArea name="notes" defaultValue={editing.values.notes} maxLength={4000} rows={3}/></label><SettingsHelp label="Study preference notes">Optional additional constraints or preferences for study planning.</SettingsHelp></div>
          <NativeButton type="submit" className={parity?"button primary":undefined}>Save profile and preferences</NativeButton>
        </fieldset>
        {editing.revision !== revision && <p role="status">Saved data changed. Reopen this form to review the latest values before saving.</p>}
        <NativeButton type="button" disabled={busy} onClick={()=>{setEditing(null);setMessage('');}}>Close profile editor</NativeButton>
      </form>}
    {message && <p role="status">{message}</p>}
  </section>;
}
