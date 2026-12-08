import {createRoot} from 'react-dom/client';
import {Community} from '../../../preview/src/features/flashcards/Community';
import {createStudyCommunity,type CommunityClient} from '../../../preview/src/data/study-community';
import {type VerifiedStudySession} from '../../../preview/src/data/verified-study-read';
import {type AccountStudyWriter} from '../../../preview/src/data/account-study-writer';
import {type LegacyStudySnapshot} from '../../../preview/src/data/legacy-snapshot';
const owner='33333333-3333-3333-3333-333333333333',id='11111111-1111-1111-1111-111111111111';
let snapshot:LegacyStudySnapshot={settings:{},subjects:[{id:'m',name:'Maths'}],flashcardDecks:[{id:'private',topic:'Algebra',subjectId:'m',isPrivate:true,cards:[{id:'c',front:'Question',back:'Answer',learning:{score:1}}]}]};
let revision=1,account={status:'account',accountId:owner,cloud:{status:'ready',ownerId:owner,revision:'r1',snapshot}},row:Record<string,unknown>|null=null;
const listeners=new Set<()=>void>();const calls:unknown[]=[];
export function read(){return {snapshot,row,calls};}
const session={getSnapshot:()=>account,subscribe:(fn:()=>void)=>{listeners.add(fn);return()=>listeners.delete(fn);}} as unknown as VerifiedStudySession;
const client={from(table:string){let action='read',payload:Record<string,unknown>={},filters:[string,string][]=[];const q={select(){return q;},eq(col:string,val:string){filters.push([col,val]);return q;},abortSignal(){return q;},order(){return q;},limit(){return q;},insert(value:Record<string,unknown>){action='insert';payload=value;return q;},update(value:Record<string,unknown>){action='update';payload=value;return q;},delete(){action='delete';return q;},async maybeSingle(){calls.push({table,action,filters});if(action==='read')return {data:row,error:null};if(action==='delete'){const prior=row;row=null;return {data:prior,error:null};}row={...payload,id,copies:row?.copies??0};return {data:row,error:null};},then(resolve:(value:unknown)=>unknown){return Promise.resolve({data:row?[row]:[],error:null}).then(resolve);}};return q;}} as unknown as CommunityClient;
const writer:Pick<AccountStudyWriter,'commit'>={async commit(expected,change){if(expected!==account.cloud.revision)return {status:'conflict'};const next=change(snapshot);if('error' in next)return {status:'rejected',message:next.error};snapshot=next.snapshot;account={...account,cloud:{...account.cloud,revision:'r'+(++revision),snapshot}};for(const listener of listeners)listener();return {status:'saved',revision:account.cloud.revision,snapshot};}};
const service=createStudyCommunity(client,session,writer);
createRoot(document.getElementById('app')!).render(<Community service={service} session={session} originalUrl="https://example.test"/>);
