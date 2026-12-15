import {useId,useState,type ReactNode} from 'react';
import {NativeButton} from '../../ui/native-controls';
import './settings-sections.css';

/** Inline, keyboard-accessible help. No account writes or form submissions. */
export function SettingsHelp({label,children}:{label:string;children:ReactNode}){
 const [open,setOpen]=useState(false),id=useId();
 return <span className={'settings-help'+(open?' is-open':'')} onKeyDown={event=>{if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();setOpen(false);}}}>
  <NativeButton unstyled type="button" className="settings-help-button" aria-label={'Help: '+label} aria-expanded={open} aria-controls={open?id:undefined} onClick={()=>setOpen(value=>!value)}>?</NativeButton>
  {open&&<span className="settings-help-content" id={id} role="note">{children}</span>}
 </span>;
}
export const preferenceHelp={
 theme:'Light uses bright surfaces; Dark uses darker surfaces; Colour uses your chosen accent and initially matches timetable class colours.',
 sidebarMode:'Expand on hover keeps the sidebar compact until hovered; Always expanded displays full navigation; Always collapsed shows icons only.',
 timetableStyle:'Boxes: classic time grid. Outline: bordered grid. Monochrome: one class colour. Table: time rows. Periods: school periods. Agenda: daily list. Day view: one day. By subject: grouped classes. Timeline: horizontal bars. Clock: circular day.',
 themeAccentColor:'Choose the accent used by Colour mode.',
 timetableAccentColor:'Choose the colour used by Monochrome timetable style.',
 notificationsEnabled:'On: browser notifications for important study deadlines, if permission is granted. Off: no study desktop alerts.',
 chatNotificationsEnabled:'On: desktop chat alerts, if permission is granted. Off: no desktop chat alerts; unread badges remain.',
 dyslexiaMode:'On: slower guided tours. Off: standard tour speed.',
 flashcardTtsEnabled:'On: supported flashcard modes read terms aloud using browser speech. Off: silent by default.',
 flashcardFocusMode:'On: hide navigation in active flashcard sessions. Off: keep navigation available.'
};
export const studyPreferenceHelp={
 intensity:'Light: less study. Moderate: regular routine. Intense: more study within your available time.',
 pointsTarget:'Choose your Leaving Cert points target; it helps tailor study recommendations, not predict results.',
 timeOfDay:'Morning, afternoon or evening prioritises that time. Flexible allows any available time.',
 weekendBalance:'Weekday: more study during the week. Weekend: more at weekends. Even: distribute study across both.',
 sessionLength:'Short: more shorter sessions. Long: fewer longer sessions. Flexible: no strong preference.'
};
