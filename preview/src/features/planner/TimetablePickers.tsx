import {useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {NativeButton,NativeSelect} from '../../ui/native-controls';
import {dateKey} from '../exam-prep/prep-model';
import {dayLabel,readDate,readTime,weekday} from './planner-model';

const days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const pad=(n:number)=>String(n).padStart(2,'0');
export function timetableClock(value:number){
 const hour=Math.floor(value/60)%24;
 return (hour%12||12)+':'+pad(value%60)+' '+(hour<12?'AM':'PM');
}
export function timetableDuration(value:number){
 const hours=Math.floor(value/60),minutes=value%60;
 return hours&&minutes?hours+'h '+minutes+'m':hours?hours+'h':minutes+'m';
}
function Picker({label,value,icon,read,children}:{label:string;value:string;icon:string;read:()=>void;children:(close:()=>void)=>ReactNode}){
 const ref=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null),id=useId();
 const [open,setOpen]=useState(false);
 const [position,setPosition]=useState({top:0,left:0});
 useEffect(()=>{
  if(!open)return;
  ref.current?.showPopover();
  return()=>{if(ref.current?.matches(':popover-open'))ref.current.hidePopover();};
 },[open]);
 function close(){ref.current?.hidePopover();setOpen(false);button.current?.focus();}
 return <div className="tt-field">
  <span>{label}</span>
  <NativeButton type="button" ref={button} className="tt-picker-field" unstyled aria-label={label} aria-controls={id} aria-expanded={open} onClick={event=>{
   if(open){close();return;}
   const range=event.currentTarget.getBoundingClientRect();
   setPosition({top:range.bottom+266>window.innerHeight?Math.max(8,range.top-266):range.bottom+6,left:Math.max(8,Math.min(range.left,window.innerWidth-272))});
   read();setOpen(true);
  }}><span>{value}</span><span aria-hidden="true">{icon}</span></NativeButton>
  <div ref={ref} id={id} className="tt-picker" popover="auto" style={position} onToggle={event=>{if(event.newState==='closed')setOpen(false);}}>
   {open&&children(close)}
  </div>
 </div>;
}

export function TimetableTimeField({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
 const [hour,setHour]=useState('09'),[minute,setMinute]=useState('00');
 const minutes=Array.from({length:12},(_,i)=>pad(i*5));
 if(!minutes.includes(minute)){minutes.push(minute);minutes.sort();}
 const time=readTime(value);
 return <Picker label={label} value={time===null?'Choose a time':timetableClock(time)} icon="🕐" read={()=>{setHour(value.slice(0,2)||'09');setMinute(value.slice(3,5)||'00');}}>
  {close=><>
   <div className="tt-time-preview">{timetableClock(Number(hour)*60+Number(minute))}</div>
   <div className="tt-form-grid">
    <label className="tt-field">Hour<NativeSelect value={hour} onChange={event=>setHour(event.currentTarget.value)}>{Array.from({length:24},(_,i)=><option key={i}>{pad(i)}</option>)}</NativeSelect></label>
    <label className="tt-field">Minute<NativeSelect value={minute} onChange={event=>setMinute(event.currentTarget.value)}>{minutes.map(value=><option key={value}>{value}</option>)}</NativeSelect></label>
   </div>
   <NativeButton type="button" className="button primary tt-set-time" onClick={()=>{onChange(hour+':'+minute);close();}}>Set time</NativeButton>
  </>}
 </Picker>;
}

export function TimetableDateField({label,value,onChange}:{label:string;value:string;onChange:(value:string)=>void}){
 const today=dateKey();
 const [month,setMonth]=useState(()=>new Date((readDate(value)??today)+'T00:00:00Z'));
 const year=month.getUTCFullYear(),num=month.getUTCMonth();
 const monthStart=year+'-'+pad(num+1)+'-01';
 const yearNow=Number(today.slice(0,4));
 const years=Array.from({length:112},(_,i)=>yearNow-100+i);
 if(!years.includes(year))years.push(year);
 function go(nextYear:number,nextMonth:number){
  const next=new Date(Date.UTC(nextYear,nextMonth,1));
  if(next.getUTCFullYear()>=yearNow-100&&next.getUTCFullYear()<=yearNow+11)setMonth(next);
 }
 const labelDate=readDate(value)?new Intl.DateTimeFormat('en-IE',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z')):'Choose a date';
 return <Picker label={label} value={labelDate} icon="📅" read={()=>setMonth(new Date((readDate(value)??today)+'T00:00:00Z'))}>
  {close=><>
   <div className="tt-calendar-head">
    <NativeButton type="button" unstyled aria-label="Previous month" onClick={()=>go(year,num-1)}>‹</NativeButton>
    <strong>{new Intl.DateTimeFormat('en-IE',{month:'long',timeZone:'UTC'}).format(month)}</strong>
    <NativeSelect aria-label="Year" value={year} onChange={event=>go(Number(event.currentTarget.value),num)}>{years.sort((a,b)=>a-b).map(option=><option value={option} key={option}>{option}</option>)}</NativeSelect>
    <NativeButton type="button" unstyled aria-label="Next month" onClick={()=>go(year,num+1)}>›</NativeButton>
   </div>
   <div className="tt-calendar-days">
    {days.map(day=><span key={day}>{day[0]}</span>)}
    {Array.from({length:weekday(monthStart)},(_,i)=><span key={'blank'+i}/>)}
    {Array.from({length:new Date(Date.UTC(year,num+1,0)).getUTCDate()},(_,i)=>{
     const day=year+'-'+pad(num+1)+'-'+pad(i+1);
     return <NativeButton key={day} type="button" unstyled aria-label={dayLabel(day,'full')} aria-pressed={day===value} aria-current={day===today?'date':undefined} onClick={()=>{onChange(day);close();}}>{i+1}</NativeButton>;
    })}
   </div>
   <div className="tt-calendar-foot"><NativeButton type="button" className="button ghost" onClick={()=>{onChange(today);close();}}>Today</NativeButton><NativeButton type="button" className="button ghost" onClick={()=>{onChange('');close();}}>Clear</NativeButton></div>
  </>}
 </Picker>;
}
