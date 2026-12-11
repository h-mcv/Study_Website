/** Shared strict settings-only contract, used independently by server and student. */
const choices={theme:['light','dark','color'],sidebarMode:['hover','expanded','collapsed'],studyPlanningMode:['topics','subject','none','custom'],timetableStyle:['boxes','outline','monochrome','table','periods','agenda','day','subject','gantt','clock']} as const;
const flags=['notificationsEnabled','chatNotificationsEnabled','dyslexiaMode','flashcardTtsEnabled','flashcardFocusMode'] as const;
const colors=['themeAccentColor','timetableAccentColor'] as const;
export type AnnouncementSetting=keyof typeof choices|typeof flags[number]|typeof colors[number];
export type ActionSettings=Partial<Record<AnnouncementSetting,string|boolean>>;
export type ActionPayload=Readonly<{buttons:readonly Readonly<{label:string;settings:Readonly<ActionSettings>}>[]}>;
const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function decodeActionSettings(value:unknown):ActionSettings|null{
 if(!record(value))return null;
 const keys=Object.keys(value);if(!keys.length||keys.length>11)return null;
 const result:ActionSettings={};
 for(const key of keys){
  const v=value[key];
  if(Object.hasOwn(choices,key)){
   if(typeof v!=='string'||!(choices[key as keyof typeof choices] as readonly string[]).includes(v))return null;
  }else if((flags as readonly string[]).includes(key)){if(typeof v!=='boolean')return null;}
  else if((colors as readonly string[]).includes(key)){if(typeof v!=='string'||!/^#[a-fA-F0-9]{6}$/.test(v))return null;}
  else return null;
  result[key as AnnouncementSetting]=v as string|boolean;
 }
 return Object.freeze(result);
}
export function decodeActionPayload(value:unknown):ActionPayload|null{
 if(!record(value)||!Array.isArray(value.buttons)||value.buttons.length<1||value.buttons.length>6)return null;
 const buttons:ActionPayload['buttons'][number][]=[];const labels=new Set<string>();
 for(const button of value.buttons){
  if(!record(button)||typeof button.label!=='string'||!button.label.trim()||button.label.length>60)return null;
  const label=button.label.trim(),settings=decodeActionSettings(button.settings);
  if(!settings||labels.has(label.toLowerCase()))return null;
  labels.add(label.toLowerCase());buttons.push(Object.freeze({label,settings}));
 }
 const payload=Object.freeze({buttons:Object.freeze(buttons)});
 return JSON.stringify(payload).length<=6000?payload:null;
}
const names:Record<AnnouncementSetting,string>={theme:'Theme',themeAccentColor:'Theme colour',sidebarMode:'Sidebar',studyPlanningMode:'Study planning mode',notificationsEnabled:'Notifications',chatNotificationsEnabled:'Chat notifications',dyslexiaMode:'Dyslexia mode',timetableStyle:'Timetable style',timetableAccentColor:'Timetable colour',flashcardTtsEnabled:'Flashcard text-to-speech',flashcardFocusMode:'Flashcard focus mode'};
export function describeAction(settings:ActionSettings):string{
 return Object.entries(settings).map(([key,v])=>names[key as AnnouncementSetting]+': '+(typeof v==='boolean'?(v?'on':'off'):String(v))).join('; ')+(Object.hasOwn(settings,'studyPlanningMode')?'; refresh unlogged study plans from today':'');
}
