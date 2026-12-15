import {useMemo,useState} from 'react';
import {NativeButton,NativeInput} from '../ui/native-controls';
import type {LegacyStudySnapshot} from '../data/legacy-snapshot';
import {TimetableDialog} from '../features/planner/TimetableDialog';
import {searchStudyRecords,studySearchLabels,type StudySearchRecord} from './study-record-search';
import './study-record-search.css';

export function StudyRecordSearch({snapshot,includeCao,select,openAdmin,close}:{snapshot:LegacyStudySnapshot;includeCao:boolean;select:(result:StudySearchRecord)=>void;openAdmin?:()=>void;close:()=>void}){
 const [query,setQuery]=useState('');
 const results=useMemo(()=>searchStudyRecords(snapshot,query,includeCao),[snapshot,query,includeCao]);
 const admin=!!openAdmin&&query.trim().toLowerCase()==='admin';
 return <TimetableDialog label="Search" close={close} actions={<NativeButton unstyled type="button" className="button" onClick={close}>Close</NativeButton>}>
  <div className="study-record-search">
   <NativeInput type="text" autoFocus autoComplete="off" maxLength={240} value={query} aria-label="Search study records" placeholder="Search tasks, subjects, topics, exams, courses…" onChange={event=>setQuery(event.currentTarget.value)}/>
   <div className="list">
    {admin&&<NativeButton unstyled type="button" className="topic-row" onClick={openAdmin}><span>🔐 Admin Mode</span><span className="small">Enter</span></NativeButton>}
    {results.map(record=><NativeButton unstyled type="button" className="topic-row" key={record.kind+':'+record.id} onClick={()=>select(record)}>
     <span>{record.label}</span><span className="small">{studySearchLabels[record.kind]}{record.description?' · '+record.description:''}</span>
    </NativeButton>)}
    {query.trim().length<2?<p role="status" className="empty">Type at least 2 characters.</p>:!results.length&&!admin&&<p role="status" className="empty">No matches.</p>}
   </div>
  </div>
 </TimetableDialog>;
}
