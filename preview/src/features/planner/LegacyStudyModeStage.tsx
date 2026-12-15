import type {ReactNode} from 'react';
import {NativeButton} from '../../ui/native-controls';
import {canTakeBreak,studyModeTime,type StudyModeAction,type StudyModeSession} from './study-mode';

export const studyModeClock=(ms:number)=>{
 const seconds=Math.round(Math.max(0,ms)/1000);
 return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
};
type Props={
 session:StudyModeSession;title:string;subject:string;revealed:boolean;toggleClock:()=>void;
 minimize:()=>void;action:(action:StudyModeAction)=>void;breakSuggestion:string|undefined;breakAction:ReactNode;wide:boolean;
};
export function LegacyStudyModeStage({session,title,subject,revealed,toggleClock,minimize,action,breakSuggestion,breakAction,wide}:Props){
 const {phase,completedTasks,scheduled}=session;
 const time=studyModeTime(session),canContinue=canTakeBreak(session);
 const overtime=time.breakElapsed>300_000;
 const task=phase==='task',deciding=phase==='deciding';
 return <section className="guided-study-screen original-study-stage" aria-label="Guided study mode">
  <NativeButton unstyled type="button" className="sm-exit sm-finish" onClick={()=>{if(!task||window.confirm('End this task and finish the session?'))action('finish');}}>⏹ Finish session</NativeButton>
  <NativeButton unstyled type="button" className="sm-exit sm-minimize" onClick={minimize}>↘ Minimize — I need to check something</NativeButton>
  <div className="sm-countdown-wrap"><NativeButton unstyled type="button" className="sm-countdown" aria-pressed={revealed}
   aria-label={revealed?'Hide overall session clock':'Reveal overall session clock'} onClick={toggleClock}>{studyModeClock(time.sessionTime)} {session.endAt===null?'elapsed this session':'left in this session'}</NativeButton></div>
  <div className={'sm-stage'+(wide?' sm-game-stage':'')}>
   <p className="sm-stage-kind">{task?(scheduled?'Planned activity':'Task '+(completedTasks+1)):deciding?'Task '+completedTasks+' done':'Break'}</p>
   <h2 className="sm-stage-title">{task?title:deciding?(canContinue?'Next task, or finish for now?':'Planned activities complete'):'Take a breather'}</h2>
   {task&&<>
    <p className="sm-stage-sub">{subject&&subject+' · '}{time.taskElapsed>=3_600_000?"You've been at this for over an hour — worth taking a break soon.":scheduled?'Follow the activity planned for this study block.':"Work on whatever you need to, then finish the task when you're ready."}</p>
    <output role="timer" className="sm-task-timer" aria-label="Current task elapsed">{studyModeClock(time.taskElapsed)}</output>
    <div className="sm-actions"><NativeButton unstyled type="button" className="button primary" onClick={()=>action('finish-task')}>Finish task</NativeButton></div>
   </>}
   {deciding&&<>
    <p className="sm-stage-sub">{canContinue?"A short break helps before diving into the next one — or stop here if you're done.":'You have reached the end of the activities planned for this study block.'}</p>
    <div className="sm-actions"><NativeButton unstyled type="button" className="button ghost" onClick={()=>action('finish')}>Finish session</NativeButton>
    {canContinue&&<NativeButton unstyled type="button" className="button primary" onClick={()=>action('take-break')}>Take a break, then next task</NativeButton>}</div>
   </>}
   {!task&&!deciding&&<>
    <p className="sm-break-suggestion"><span aria-hidden="true">🚶 </span><span>{breakSuggestion}</span></p>
    <output className={'sm-task-timer'+(overtime?' overtime':'')} role="timer" aria-label="Suggested break remaining">{overtime?'+':''}{studyModeClock(Math.abs(time.breakElapsed-300_000))}</output>
    <div className="sm-actions"><NativeButton unstyled type="button" className="button primary" onClick={()=>action('next-task')}>Start Task {completedTasks+1}</NativeButton></div>
    <div className="sm-actions">{breakAction}</div>
   </>}
   <div className="sl-study-progress-dots" aria-hidden="true">{Array.from({length:Math.min(completedTasks,19)+1},(_,index)=><span key={index} data-current={index===Math.min(completedTasks,19)}/>)}</div>
  </div>
 </section>;
}
