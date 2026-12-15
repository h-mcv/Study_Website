// Google access is requested per action. Tokens are never persisted or sent to StudyLC.
export const googleClientId = String(import.meta.env?.VITE_GOOGLE_INTEGRATIONS_CLIENT_ID ?? '').trim();
const root='https://www.googleapis.com/auth/';
export const googleScopes={
 profile:'openid profile '+root+'user.birthday.read',
 calendar:root+'calendar.events.readonly '+root+'calendar.calendarlist.readonly',
 classroom:root+'classroom.courses.readonly '+root+'classroom.coursework.me.readonly',
 tasks:'openid '+root+'tasks.readonly'
} as const;
export type GoogleService=keyof typeof googleScopes;
type TokenResponse={access_token?:string;error?:string;scope?:string};
type GoogleOAuth={initTokenClient:(config:{client_id:string;scope:string;include_granted_scopes:boolean;callback:(response:TokenResponse)=>void;error_callback:()=>void})=>{requestAccessToken:(options:{prompt:string})=>void}};
function oauth(){return (window as Window&{google?:{accounts?:{oauth2?:GoogleOAuth}}}).google?.accounts?.oauth2;}
let loading:Promise<void>|undefined;
export function loadGoogle(){
 if(oauth())return Promise.resolve();
 if(!googleClientId)return Promise.reject(Error('Google imports are not configured on this deployment.'));
 if(!loading)loading=new Promise<void>((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;
  script.onload=()=>oauth()?resolve():reject(Error('Google authorisation is unavailable.'));
  script.onerror=()=>{script.remove();reject(Error('Could not load Google authorisation.'));};
  document.head.append(script);
 }).catch(error=>{loading=undefined;throw error;});
 return loading;
}
export function authoriseGoogle(service:GoogleService|'calendar-export'|'drive'|'tasks-sync'){
 return new Promise<string>((resolve,reject)=>{
  const api=oauth();if(!api||!googleClientId){reject(Error('Google authorisation is not ready.'));return;}
  api.initTokenClient({client_id:googleClientId,scope:service==='calendar-export'?root+'calendar.app.created':service==='drive'?root+'drive.file':service==='tasks-sync'?'openid '+root+'tasks':googleScopes[service],include_granted_scopes:false,
   callback:response=>response.access_token&&!response.error?resolve(response.access_token):reject(Error('Google permission was not granted.')),
   error_callback:()=>reject(Error('Google authorisation was cancelled or blocked.'))
  }).requestAccessToken({prompt:'select_account'});
 });
}
export async function googleGet<T>(token:string,url:string):Promise<T>{
 const target=new URL(url);
 if(!['people.googleapis.com','www.googleapis.com','classroom.googleapis.com','tasks.googleapis.com'].includes(target.hostname)||target.protocol!=='https:')throw Error('Unsupported Google API.');
 const response=await fetch(target,{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error(response.status===403?'Google denied access. Check the granted permissions and school account restrictions.':response.status===401?'Google access expired. Please reconnect.':'Google could not return the requested data.');
 return await response.json() as T;
}
async function pages<T>(token:string,url:string,key:string,limit=250):Promise<T[]>{
 const items:T[]=[];let page:string|undefined;const visited=new Set<string>();
 do{
  const next=new URL(url);if(page){if(visited.has(page))break;visited.add(page);next.searchParams.set('pageToken',page);}
  const data=await googleGet<Record<string,unknown>>(token,next.href);
  if(Array.isArray(data[key]))items.push(...data[key] as T[]);
  page=typeof data.nextPageToken==='string'?data.nextPageToken:undefined;
 }while(page&&items.length<limit&&visited.size<30);
 return items.slice(0,limit);
}
type Person={names?:{givenName?:string;familyName?:string}[];birthdays?:{date?:{year?:number;month?:number;day?:number}}[]};
export type GoogleProfile={firstName?:string;lastName?:string;dob?:string};
export async function readGoogleProfile(token:string):Promise<GoogleProfile>{
 const data=await googleGet<Person>(token,'https://people.googleapis.com/v1/people/me?personFields=names,birthdays');
 const name=data.names?.[0],birth=data.birthdays?.find(b=>b.date?.year&&b.date.month&&b.date.day)?.date;
 const profile:GoogleProfile={};
 if(name?.givenName)profile.firstName=name.givenName.slice(0,160);
 if(name?.familyName)profile.lastName=name.familyName.slice(0,160);
 if(birth?.year&&birth.month&&birth.day)profile.dob=[String(birth.year).padStart(4,'0'),String(birth.month).padStart(2,'0'),String(birth.day).padStart(2,'0')].join('-');
 return profile;
}
export type GoogleActivity={id:string;title:string;date:string;start:string;end:string;series:string;weeklyDays?:number[]};
type CalendarEvent={id?:string;summary?:string;status?:string;visibility?:string;transparency?:string;recurringEventId?:string;start?:{dateTime?:string};end?:{dateTime?:string}};
function dublinParts(value:string){
 const time=new Date(value);if(!Number.isFinite(time.getTime()))return null;
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Dublin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(time);
 const get=(key:string)=>parts.find(p=>p.type===key)?.value??'';
 return {date:[get('year'),get('month'),get('day')].join('-'),time:get('hour')+':'+get('minute')};
}
export function calendarActivity(event:CalendarEvent,includeOneOff=false):GoogleActivity|null{
 if(!event.id||(!event.recurringEventId&&!includeOneOff)||event.status==='cancelled'||event.transparency==='transparent'||!event.start?.dateTime||!event.end?.dateTime)return null;
 const start=dublinParts(event.start.dateTime),end=dublinParts(event.end.dateTime);
 if(!start||!end||start.date!==end.date||start.time>=end.time)return null;
 return {id:event.id,title:(event.visibility==='private'||event.visibility==='confidential'?'Busy':event.summary?.trim()||'Busy').slice(0,160),date:start.date,start:start.time,end:end.time,series:event.recurringEventId??'single:'+event.id};
}
export async function readGoogleCalendar(token:string,now=new Date(),calendarId='primary',includeOneOff=false){
 const end=new Date(now.getTime()+28*86400000);
 const url=new URL('https://www.googleapis.com/calendar/v3/calendars/'+encodeURIComponent(calendarId)+'/events');
 url.search=new URLSearchParams({singleEvents:'true',orderBy:'startTime',timeMin:now.toISOString(),timeMax:end.toISOString(),maxResults:'250',fields:'nextPageToken,items(id,summary,status,visibility,transparency,recurringEventId,start(dateTime),end(dateTime))'}).toString();
 return (await pages<CalendarEvent>(token,url.href,'items',1000)).flatMap(event=>{const row=calendarActivity(event,includeOneOff);return row?[{...row,series:calendarId+':'+row.series}]:[];}).filter(row=>{const current=dublinParts(now.toISOString());return !!current&&(row.date>current.date||row.date===current.date&&row.start>current.time);});
}
export type GoogleTask={id:string;title:string;due:string;source:string;provider?:'classroom'|'tasks';accountKey?:string};
type Course={id?:string;name?:string};
type Submission={courseWorkId?:string;state?:string;assignedGrade?:number;updateTime?:string};
type Coursework={id?:string;title?:string;maxPoints?:number;dueDate?:{year?:number;month?:number;day?:number};state?:string};
export async function readGoogleClassroom(token:string){
 const courses=(await pages<Course>(token,'https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&studentId=me&pageSize=50','courses',30)).filter(c=>c.id&&c.name);
 const tasks:GoogleTask[]=[];
 for(const course of courses){
  const work=await pages<Coursework>(token,'https://classroom.googleapis.com/v1/courses/'+encodeURIComponent(course.id!)+'/courseWork?courseWorkStates=PUBLISHED&pageSize=50','courseWork',100);
  const submissions=await pages<Submission>(token,'https://classroom.googleapis.com/v1/courses/'+encodeURIComponent(course.id!)+'/courseWork/-/studentSubmissions?userId=me&pageSize=100','studentSubmissions',500);
  const completed=new Set(submissions.filter(row=>row.state==='TURNED_IN'||row.state==='RETURNED').map(row=>row.courseWorkId));
  for(const item of work){const d=item.dueDate;if(item.id&&!completed.has(item.id)&&item.title&&d?.year&&d.month&&d.day)tasks.push({id:course.id+':'+item.id,title:item.title.slice(0,160),due:[d.year,String(d.month).padStart(2,'0'),String(d.day).padStart(2,'0')].join('-'),source:course.name!,provider:'classroom'});}
 }
 return {subjects:[...new Set(courses.map(c=>c.name!.trim().slice(0,160)).filter(Boolean))],tasks};
}
type TaskList={id?:string;title?:string};type Task={id?:string;title?:string;due?:string;status?:string};
export async function googleAccountKey(token:string){
 const {sub}=await googleGet<{sub?:string}>(token,'https://www.googleapis.com/oauth2/v3/userinfo');
 if(typeof sub!=='string'||!sub)throw Error('Google account identity could not be verified.');
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('studylc-google-tasks:'+sub));
 return [...new Uint8Array(bytes)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}
export async function readGoogleTasks(token:string){
 const accountKey=await googleAccountKey(token);
 const lists=await pages<TaskList>(token,'https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=100','items',30);
 const rows:GoogleTask[]=[];
 for(const list of lists){if(!list.id)continue;
  const items=await pages<Task>(token,'https://tasks.googleapis.com/tasks/v1/lists/'+encodeURIComponent(list.id)+'/tasks?showCompleted=false&showHidden=false&maxResults=100','items',100);
  for(const item of items)if(item.id&&item.title&&item.status!=='completed'&&/^\d{4}-\d{2}-\d{2}T/.test(item.due??''))rows.push({id:list.id+':'+item.id,title:item.title.slice(0,160),due:item.due!.slice(0,10),source:list.title||'Google Tasks',provider:'tasks',accountKey});
 }
 return rows;
}

// Offer a separate, explicitly chosen weekly copy only when the observed
// occurrences show an identical timetable pattern in at least three weeks.
export function weeklyActivity(events:GoogleActivity[]):GoogleActivity|null{
 if(events.length<3||events.some(e=>!e.date||e.title!==events[0]?.title||e.start!==events[0]?.start||e.end!==events[0]?.end))return null;
 const first=events[0];if(!first)return null;
 const days=new Map<number,number[]>();
 for(const event of events){
  const n=Date.parse(event.date+'T00:00:00Z')/86400000;
  if(!Number.isInteger(n))return null;
  const weekday=(new Date(n*86400000).getUTCDay()+6)%7;
  days.set(weekday,[...days.get(weekday)??[],n]);
 }
 for(const values of days.values()){
  const sorted=[...new Set(values)].sort((a,b)=>a-b);
  if(sorted.length<3||sorted.some((n,i)=>i>0&&n-(sorted[i-1]??n)!==7))return null;
 }
 return {...first,id:first.series+':weekly',date:'',weeklyDays:[...days.keys()].sort((a,b)=>a-b)};
}

export type GoogleGrade={id:string;title:string;course:string;earned:number;maximum:number;date:string};
export async function readGoogleClassroomGrades(token:string):Promise<GoogleGrade[]>{
 const courses=(await pages<Course>(token,'https://classroom.googleapis.com/v1/courses?courseStates=ACTIVE&studentId=me&pageSize=50','courses',30)).filter(c=>c.id&&c.name);
 const result:GoogleGrade[]=[];
 for(const course of courses){
  const prefix='https://classroom.googleapis.com/v1/courses/'+encodeURIComponent(course.id!);
  const work=await pages<Coursework>(token,prefix+'/courseWork?courseWorkStates=PUBLISHED&pageSize=100','courseWork',250);
  const submissions=await pages<Submission>(token,prefix+'/courseWork/-/studentSubmissions?userId=me&pageSize=100','studentSubmissions',500);
  const byId=new Map(work.map(item=>[item.id,item]));
  for(const s of submissions){
   if(s.state!=='RETURNED'||!s.courseWorkId||typeof s.assignedGrade!=='number'||!Number.isFinite(s.assignedGrade)||s.assignedGrade<0)continue;
   const item=byId.get(s.courseWorkId),max=item?.maxPoints,date=s.updateTime?dublinParts(s.updateTime)?.date:undefined;
   if(!item?.title||typeof max!=='number'||!Number.isFinite(max)||max<=0||!date)continue;
   result.push({id:course.id+':'+s.courseWorkId,title:item.title.slice(0,160),course:course.name!.slice(0,160),earned:s.assignedGrade,maximum:max,date});
  }
 }
 return result.sort((a,b)=>b.date.localeCompare(a.date)).slice(0,500);
}
export type GoogleCalendarChoice={id:string;name:string;primary:boolean};
export async function listGoogleCalendars(token:string):Promise<GoogleCalendarChoice[]>{
 const rows=await pages<{id?:string;summary?:string;summaryOverride?:string;primary?:boolean;accessRole?:string}>(token,'https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader&maxResults=100&fields=nextPageToken,items(id,summary,summaryOverride,primary,accessRole)','items',100);
 return rows.flatMap(row=>row.id?[{id:row.id,name:(row.summaryOverride||row.summary||'Calendar').slice(0,160),primary:row.primary===true}]:[]);
}
