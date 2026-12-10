import {useState,useRef,useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {Community} from '../../../preview/src/features/flashcards/Community';
import {createStudyCommunity} from '../../../preview/src/data/study-community';
import type {LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';
const owner='33333333-3333-3333-3333-333333333333',foreign='44444444-4444-4444-4444-444444444444';
const ownRow={id:'11111111-1111-1111-1111-111111111111',owner_id:owner,deck_id:'original',owner_name:'Owner',subject_name:'Maths',topic:'Algebra',card_count:2,copies:1,updated_at:'2026-01-01T00:00:00Z',snapshot:{cards:[{front:'Known',back:'Answer'},{front:'Missing',back:'Recovered answer'}],sections:[]}};
const foreignRow={...ownRow,id:'22222222-2222-2222-2222-222222222222',owner_id:foreign,deck_id:'other',topic:'Foreign deck'};
const initial:LegacyStudySnapshot={settings:{communityPublishedIds:['original']},subjects:[{id:'m',name:'Maths'}],flashcardDecks:[{id:'original',topic:'Algebra',subjectId:'m',isPrivate:false,cards:[{id:'keep',front:'Known',back:'Answer',learning:{score:1}},{id:'local',front:'Local only',back:'Keep'}]}]};
function Fixture(){
 const [snapshot,setSnapshot]=useState(initial),[reports,setReports]=useState(0),[busy,setBusy]=useState(false);
 const store=useRef<any>({status:'account',accountId:owner,cloud:{status:'ready',ownerId:owner,revision:'1',snapshot:initial}});
 const listeners=useRef(new Set<()=>void>());
 const service=useMemo(()=>createStudyCommunity({from(table){
  if(table==='community_reports')return {insert:async(payload:any)=>{if(payload.reporter_id!==owner||payload.deck_row_id!==foreignRow.id)throw Error('Wrong report');setReports(n=>n+1);return {data:null,error:null};}} as any;
  let rows=[ownRow,foreignRow];const q:any={select(){return q;},eq(column:string,value:string){rows=rows.filter(row=>(row as any)[column]===value);return q;},or(){return q;},order(){return q;},limit(){return q;},abortSignal(){return q;},maybeSingle:async()=>({data:rows[0]??null,error:null}),then(resolve:any){return Promise.resolve({data:rows,error:null}).then(resolve);}};return q;
 }},{getSnapshot:()=>store.current,subscribe:fn=>{listeners.current.add(fn);return()=>listeners.current.delete(fn);}},{
 async commit(revision,change){const current=store.current;if(revision!==current.cloud.revision)return {status:'conflict'} as any;
 const next=change(current.cloud.snapshot);if('error' in next)return {status:'rejected',message:next.error} as any;
 const nextRevision=String(Number(revision)+1);store.current={...current,cloud:{...current.cloud,revision:nextRevision,snapshot:next.snapshot}};setSnapshot(next.snapshot);for(const fn of listeners.current)fn();return {status:'saved',revision:nextRevision,snapshot:next.snapshot} as any;}
 }),[]);
 return <div className="sl-ui"><p>Fixture reports: {reports}</p><p>Fixture pending: {String(busy)}</p><p>Deck state: {JSON.stringify(snapshot.flashcardDecks)}</p><Community service={service} session={{getSnapshot:()=>store.current,subscribe:fn=>{listeners.current.add(fn);return()=>listeners.current.delete(fn);}}} originalUrl="/" onPendingChange={setBusy}/></div>;
}
const root=document.getElementById('root');if(root)createRoot(root).render(<Fixture/>);
