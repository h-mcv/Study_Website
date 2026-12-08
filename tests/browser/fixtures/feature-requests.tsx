import {createRoot} from 'react-dom/client';
import {FeatureRequests} from '../../../preview/src/features/feedback/FeatureRequests';
import {createFeatureRequests,type FeatureRequestClient} from '../../../preview/src/data/feature-requests';
import {type VerifiedStudySession} from '../../../preview/src/data/verified-study-read';
let state:{status:'guest'|'account';accountId?:string}={status:'guest'};
const listeners=new Set<()=>void>(),writes:unknown[]=[];
const row={id:'11111111-1111-1111-1111-111111111111',title:'More practice',detail:'Add more practice questions.',votes:2,voted:false};
export function login(){state={status:'account',accountId:'student'};for(const listener of listeners)listener();}
export function logout(){state={status:'guest'};row.voted=false;for(const listener of listeners)listener();}
export function read(){return {writes,row};}
const session={getSnapshot:()=>state,subscribe:(fn:()=>void)=>{listeners.add(fn);return()=>listeners.delete(fn);}} as unknown as VerifiedStudySession;
const client:FeatureRequestClient={rpc(name,args){if(name==='list_study_feature_requests')return Promise.resolve({data:[{...row}],error:null});writes.push({name,args});if(name==='set_study_feature_vote'){row.voted=args.p_voted===true;row.votes=row.voted?3:2;}return Promise.resolve({data:null,error:null});}};
createRoot(document.getElementById('app')!).render(<FeatureRequests service={createFeatureRequests(client,session)} session={session}/>);
