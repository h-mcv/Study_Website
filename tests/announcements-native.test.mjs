import test from 'node:test';
import assert from 'node:assert/strict';
import {createAnnouncements,createPublicAnnouncements,decodeAnnouncements,applyAnnouncementAction,dismissAnnouncement,announcementSeen} from '../preview/src/data/announcements.ts';
const now='2026-12-10T12:00:00Z';
const row={id:1,kind:'banner',message:'Study notice',active:true,created_at:now,target_emails:['private@example.test']};
const config={projectUrl:'https://fixture.example.test',publicKey:'sb_publishable_fixture'};
function fixture(state={status:'account',accountId:'owner'}){
 const listeners=new Set();
 const session={getSnapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}};
 const auth={async getSession(){return {data:{session:{user:{id:'owner'},access_token:'fixture-token'}},error:null};},async getUser(token){assert.equal(token,'fixture-token');return {data:{user:{id:'owner'}},error:null};}};
 return {session,auth,set(next){state=next;for(const listener of listeners)listener();}};
}
test('announcements validate IDs, active state and kind, without exposing targeting metadata',()=>{
 assert.deepEqual(decodeAnnouncements([row]),[{id:1,kind:'banner',message:'Study notice',createdAt:now}]);
 assert.deepEqual(decodeAnnouncements([{...row,kind:'action',payload:{unsafe:true}}]),[]);
 assert.equal(decodeAnnouncements([{...row,active:false}]),null);
 assert.equal(decodeAnnouncements([row,row]),null);
});
test('announcement dismissals use original synced preferences and preserve unrelated data',()=>{
 const snapshot={settings:{dismissedAnnouncementIds:[2,'3'],theme:'dark'},subjects:[],extra:true};
 const saved=dismissAnnouncement(snapshot,1).snapshot;
 assert.deepEqual(saved,{...snapshot,settings:{...snapshot.settings,dismissedAnnouncementIds:[2,'3',1]}});
 assert.equal(announcementSeen(saved.settings,3),true);
 assert.equal(dismissAnnouncement(saved,1).snapshot,saved);
 assert.ok(dismissAnnouncement({settings:{dismissedAnnouncementIds:'broken'}},1).error);
 assert.deepEqual(snapshot.settings.dismissedAnnouncementIds,[2,'3']);
});
test('guest notices use no JWT; account notices carry only the verified original owner token',async()=>{
 for(const account of [false,true]){
  const f=fixture(account?{status:'account',accountId:'owner'}:{status:'guest'});
  let calls=0;
  const load=createAnnouncements(f.auth,f.session,config,async(url,init)=>{
   calls++;assert.equal(url.pathname,'/rest/v1/announcements');assert.equal(url.searchParams.get('select'),account?'id,kind,message,active,created_at,payload':'id,kind,message,active,created_at');
   assert.equal(init.headers.get('authorization'),account?'Bearer fixture-token':null);assert.equal(init.method,'GET');assert.equal(init.cache,'no-store');
   return new Response(JSON.stringify([row]));
  });
  assert.equal((await load(new AbortController().signal)).status,'ready');assert.equal(calls,1);
 }
});
test('changing verified identity rejects an old notice response and prevents mismatched token requests',async()=>{
 const f=fixture();let calls=0;
 const read=createAnnouncements(f.auth,f.session,config,async()=>{calls++;f.set({status:'guest'});return new Response(JSON.stringify([row]));});
 assert.equal((await read(new AbortController().signal)).status,'cancelled');assert.equal(calls,1);
 f.set({status:'account',accountId:'other'});
 assert.equal((await read(new AbortController().signal)).status,'unavailable');assert.equal(calls,1);
});

test('direct public notices cannot send account JWTs or read targeted rows',async()=>{
 let calls=0;
 const read=createPublicAnnouncements(config,async(url,init)=>{
  calls++;assert.equal(url.searchParams.get('target_emails'),'is.null');
  assert.equal(url.searchParams.get('select'),'id,kind,message,active,created_at');
  assert.equal(init.headers.get('authorization'),null);
  assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');
  return new Response(JSON.stringify([{id:2,kind:'banner',message:'Public notice',active:true,created_at:now}]));
 });
 assert.deepEqual(await read(new AbortController().signal),{status:'ready',announcements:[{id:2,kind:'banner',message:'Public notice',createdAt:now}]});
 const abort=new AbortController();abort.abort();
 assert.equal((await read(abort.signal)).status,'cancelled');assert.equal(calls,1);
});
test('late public notice responses cannot appear after leaving the route',async()=>{
 const abort=new AbortController();
 const read=createPublicAnnouncements(config,async()=>{abort.abort();return new Response(JSON.stringify([row]));});
 assert.equal((await read(abort.signal)).status,'cancelled');
});

test('action payload is opt-in and rejects unsafe keys and invalid values',()=>{
 const action={...row,kind:'action',payload:{buttons:[{label:'Plan topics',settings:{studyPlanningMode:'topics',notificationsEnabled:false}}]}};
 assert.deepEqual(decodeAnnouncements([action]),[]);
 const [item]=decodeAnnouncements([action],true);
 assert.equal(item.kind,'action');assert.deepEqual(item.payload.buttons[0].settings,{studyPlanningMode:'topics',notificationsEnabled:false});
 for(const settings of [{studyEngineDisabled:true},{admin:true},{theme:'javascript:evil'},{notificationsEnabled:'true'},JSON.parse('{"__proto__":{"evil":true}}'),{themeAccentColor:'red'},{}]){
  assert.deepEqual(decodeAnnouncements([{...action,payload:{buttons:[{label:'Bad',settings}]}}],true),[]);
 }
 assert.deepEqual(decodeAnnouncements([{...action,payload:{buttons:Array(7).fill(action.payload.buttons[0])}}],true),[]);
});
test('action and dismissal are atomic, retaining logged plans and unrelated settings',()=>{
 const [item]=decodeAnnouncements([{...row,kind:'action',payload:{buttons:[{label:'Disable planner',settings:{studyPlanningMode:'none',theme:'dark'}}]}}],true);
 const original={settings:{theme:'light',studyPlanningMode:'topics',unrelated:42},studyPlans:{'2026-12-09':{blocks:[{items:[{id:'past'}]}]},'2026-12-10':{blocks:[{items:[{id:'keep',logged:true},{id:'remove',logged:false}]}]}},extra:7};
 const result=applyAnnouncementAction(original,item,0,'2026-12-10').snapshot;
 assert.deepEqual(result.settings,{...original.settings,theme:'dark',studyPlanningMode:'none',studyEngineDisabled:true,dismissedAnnouncementIds:[1]});
 assert.deepEqual(result.studyPlans['2026-12-10'].blocks[0].items,[{id:'keep',logged:true}]);
 assert.deepEqual(result.studyPlans['2026-12-09'],original.studyPlans['2026-12-09']);assert.equal(result.extra,7);
 assert.equal(original.settings.theme,'light');assert.ok(applyAnnouncementAction(result,item,0,'2026-12-10').error);
 assert.ok(applyAnnouncementAction(original,item,99,'2026-12-10').error);
 assert.ok(applyAnnouncementAction({...original,studyPlans:{broken:1}},item,0,'2026-12-10').error);
});
