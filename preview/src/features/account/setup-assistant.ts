import {isRecord,type LegacyStudySnapshot} from '../../data/legacy-snapshot.ts';

export type SetupCheckpoint='need-classes'|'need-sleep'|'setup-good';

export function setupCheckpoint(snapshot:LegacyStudySnapshot):SetupCheckpoint{
 const events=Array.isArray(snapshot.events)?snapshot.events:[];
 if(!events.some(event=>isRecord(event)&&event.type==='class'))return 'need-classes';
 return events.some(event=>isRecord(event)&&event.type==='sleep')?'setup-good':'need-sleep';
}

export const setupTourPages=[
 {path:'/',pose:'map',text:"This is your Dashboard — your real week, adapting to holidays and exam periods, with homework flagged right on the classes it's due for."},
 {path:'/timetable',pose:'timeManagement',text:'The Timetable page is your normal weekly pattern — add or edit anything here.'},
 {path:'/classes',pose:'studying',text:"Classes tracks what's actually being covered in each subject — the more you keep this updated, the better your study plan gets."},
 {path:'/tests-and-exams',pose:'idle',text:'Tests & Exams is where you log upcoming tests and exams, and enter your results afterward.'},
 {path:'/study',pose:'searching',text:'The Study page shows exactly what to study in each block — fully automatic.'},
 {path:'/tasks',pose:'celebrate',text:"And Tasks is your homework list. That's everything — ask me again any time from the chat if you need a hand."},
] as const;

export type SetupTourPath=(typeof setupTourPages)[number]['path'];
