// Two independent browser clients exercising the actual Poker component,
// using the production room transition model and deterministic test transport.
// No real accounts, network endpoints or secrets.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {build} from 'vite';
import {roomView,transitionRoom} from '../../supabase/functions/poker/room-model.ts';
const [bundle]=await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production')},build:{write:false,lib:{entry:fileURLToPath(new URL('./fixtures/poker.tsx',import.meta.url)),formats:['es']}}});
const assets=new Map(bundle.output.map(a=>[a.fileName,a])),entry=bundle.output.find(a=>a.type==='chunk'&&a.isEntry);
assert.ok(entry);
const origin='https://poker-fixture.example.test',rooms=new Map(),pages=[],errors=[],durations=[];
let counter=0;
const nameFor=uid=>uid==='a'?'Taylor Quinn':'Jamie Reed';
function request(uid,body){
 if(body.op==='list')return {data:{publicRooms:[...rooms.values()].filter(r=>r.visibility==='public'&&!r.members.includes(uid)&&!(r.permanent&&Object.hasOwn(r.state.balances,uid))&&r.members.length<6&&(!r.state.hand||r.state.hand.street==='showdown')).map(r=>({code:r.code,players:r.members.length,status:r.state.hand?'between hands':'waiting',permanent:r.permanent})),myRooms:[...rooms.values()].filter(r=>r.members.includes(uid)||r.permanent&&Object.hasOwn(r.state.balances,uid)).map(r=>({code:r.code,players:r.members.length,status:r.state.hand?.street==='showdown'?'between hands':r.state.hand?'playing':'waiting',visibility:r.visibility,permanent:r.permanent,balance:r.state.balances?.[uid]??null,seated:r.members.includes(uid)}))}};
 if(body.op==='create'&&body.permanent){const existing=[...rooms.values()].find(r=>r.permanent&&r.created_by===uid&&r.visibility===body.visibility);if(existing)body={...body,op:'join',code:existing.code};}
 if(body.op==='create'){
  const code=(++counter).toString(16).padStart(12,'0').toUpperCase();
  const r={id:'room-'+counter,code,visibility:body.visibility,permanent:body.permanent===true,created_by:uid,revision:1,members:[uid],state:{host:uid,players:[{id:uid,name:nameFor(uid),stack:1000}],hand:null,...(body.permanent?{balances:{[uid]:1000}}:{})},updated_at:new Date().toISOString()};
  rooms.set(code,r);return {data:{room:roomView(r,uid)},signal:r.id};
 }
 const r=rooms.get(body.code);
 if(!r)return {data:{error:'Room not found or expired'}};
 if(!r.members.includes(uid)&&body.op!=='join')return {data:{error:'Join this room first'}};
 const result=transitionRoom(r,uid,body,r.members,Date.now(),nameFor(uid));
 if(result.remove){rooms.delete(r.code);return {data:{left:true},signal:r.id};}
 const next=result.changed?{...r,state:result.state,members:result.members,revision:r.revision+1}:r;
 if(result.changed)rooms.set(next.code,next);
 return {data:{...(!result.left&&next.members.includes(uid)?{room:roomView(next,uid)}:{}),error:result.error,left:result.left},signal:result.changed?next.id:undefined};
}
const browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
try{
 async function client(uid,width){
  const page=await browser.newPage({viewport:{width,height:850}});
  pages.push(page);page.setDefaultTimeout(7500);page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',async route=>{
   const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();
   if(url.pathname==='/api'){
    const {data,signal}=request(uid,route.request().postDataJSON());
    await route.fulfill({contentType:'application/json',body:JSON.stringify(data)});
    if(signal)await Promise.all(pages.filter(p=>!p.isClosed()).map(p=>p.evaluate(id=>window.dispatchEvent(new CustomEvent('poker-revision',{detail:id})),signal).catch(()=>{})));
    return;
   }
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><div id="app"></div>'+[...assets.keys()].filter(name=>name.endsWith('.css')).map(name=>'<link rel="stylesheet" href="/'+name+'">').join('')+'<script type="module" src="/'+entry.fileName+'"></script>'});
   const asset=assets.get(url.pathname.slice(1));if(!asset)return route.abort();
   return route.fulfill({contentType:asset.type==='chunk'?'application/javascript':asset.fileName.endsWith('.css')?'text/css':'application/octet-stream',body:asset.type==='chunk'?asset.code:typeof asset.source==='string'?asset.source:Buffer.from(asset.source)});
  });
  await page.goto(origin+'/?uid='+uid);
  await page.getByRole('button',{name:'Live rooms',exact:true}).click();
  await page.getByRole('heading',{name:'Public tables'}).waitFor();
  return page;
 }
 const a=await client('a',1100),b=await client('b',390);
 const refresh=async p=>{await p.getByRole('button',{name:'Refresh',exact:true}).click();};
 const leave=async p=>{await p.getByRole('button',{name:'← Leave table',exact:true}).click();await p.getByRole('heading',{name:'Public tables'}).waitFor();};
 await a.getByLabel('Room visibility').selectOption('private');
 await a.getByRole('button',{name:'Create private room'}).click();
 await a.getByRole('heading',{name:'Waiting room · 1/6'}).waitFor();
 await refresh(b);
 await b.getByText('No open public tables. Create one to play with others.').waitFor();
 const privateCode=[...rooms.keys()][0];
 await b.getByLabel('Room code',{exact:true}).fill(privateCode);
 await b.getByRole('button',{name:'Join room',exact:true}).click();
 await a.getByRole('heading',{name:'Waiting room · 2/6'}).waitFor();
 await leave(b);await a.getByRole('heading',{name:'Waiting room · 1/6'}).waitFor();await leave(a);
 assert.equal(rooms.size,0);

 await a.getByLabel('Room visibility').selectOption('public');
 await a.getByRole('button',{name:'Create public room'}).click();
 await a.getByRole('heading',{name:'Waiting room · 1/6'}).waitFor();
 await refresh(b);await b.getByRole('button',{name:'Join',exact:true}).waitFor();
 let started=performance.now();
 await b.getByRole('button',{name:'Join',exact:true}).click();
 await a.getByRole('heading',{name:'Waiting room · 2/6'}).waitFor();durations.push(performance.now()-started);
 await a.getByRole('button',{name:'Deal first hand'}).click();
 await a.getByText('Your turn',{exact:true}).waitFor();await b.getByText('Pre-flop',{exact:true}).waitFor();
 assert.equal(await a.locator('.poker-own-cards .poker-card').count(),2);assert.equal(await b.locator('.poker-own-cards .poker-card').count(),2);
 assert.equal(await a.locator('.poker-mini-cards .poker-card-back').count(),2);assert.equal(await b.locator('.poker-mini-cards .poker-card-back').count(),2);
 await a.locator('.poker-own').getByText(/Taylor Quinn \(you\)/).waitFor();
 await a.locator('.poker-seat-name').getByText('Jamie Reed',{exact:true}).waitFor();
 await b.locator('.poker-seat-name').getByText(/Taylor Quinn/).waitFor();
 const originalCards=await a.locator('.poker-own-cards .poker-card').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')));
 await a.getByRole('button',{name:'Hide cards',exact:true}).click();
 assert.equal(await a.locator('.poker-own-cards .poker-card-back').count(),2);
 assert.deepEqual(await a.locator('.poker-own-cards .poker-card').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),['Hidden card','Hidden card']);
 assert.equal(await b.locator('.poker-own-cards .poker-card-back').count(),0);
 await a.getByRole('button',{name:'Show cards',exact:true}).click();
 assert.deepEqual(await a.locator('.poker-own-cards .poker-card').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),originalCards);
 await a.getByRole('button',{name:'Hide cards',exact:true}).click();
 assert.equal(await b.getByRole('button',{name:'Check / Call'}).isDisabled(),true);
 const reference=b.getByRole('region',{name:'Poker hand rankings'});
 const referenceButton=b.getByRole('button',{name:'Hand rankings',exact:true});
 await referenceButton.click();await reference.waitFor();
 assert.equal(await reference.locator('li').count(),10);
 assert.equal(await reference.locator('.poker-card').count(),50);
 await reference.getByText('1. Royal flush',{exact:true}).waitFor();
 await reference.getByText('10. High card',{exact:true}).scrollIntoViewIfNeeded();
 assert.ok(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile hand guide must not overflow');
 await b.keyboard.press('Escape');await reference.waitFor({state:'hidden'});
 assert.equal(await referenceButton.getAttribute('aria-expanded'),'false');
 await referenceButton.click();await reference.getByRole('button',{name:'Close hand rankings'}).click();await reference.waitFor({state:'hidden'});
 // Simulate a lost WebSocket. The UI must still catch up without manual refresh.
 await b.evaluate(()=>window.dispatchEvent(new CustomEvent('poker-connection',{detail:false})));
 await b.getByText('Reconnecting / syncing',{exact:true}).waitFor();
 started=performance.now();await a.getByRole('button',{name:'Call 10',exact:true}).click();await b.getByText('Your turn',{exact:true}).waitFor();
 console.log('Disconnected transport catch-up (local fixture): '+Math.round(performance.now()-started)+'ms');
 await b.evaluate(()=>window.dispatchEvent(new CustomEvent('poker-connection',{detail:true})));
 started=performance.now();await b.getByRole('button',{name:'Check',exact:true}).click();await a.getByText('Flop',{exact:true}).waitFor();durations.push(performance.now()-started);
 assert.equal(await a.locator('.poker-community .poker-card').count(),3);
 assert.equal(await b.locator('.poker-community .poker-card').count(),3);
 await a.locator('.poker-own').getByText('Cards hidden',{exact:true}).waitFor();
 assert.equal(await a.locator('.poker-own-cards .poker-card-back').count(),2);
 assert.ok(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile table must not overflow');
 await b.getByRole('button',{name:'Check',exact:true}).click();
 await a.getByText('Your turn',{exact:true}).waitFor();
 await a.getByRole('button',{name:'Fold',exact:true}).click();
 await b.getByText('Hand complete',{exact:true}).waitFor();
 await b.getByRole('status',{name:'Hand result'}).getByRole('heading',{name:'You win!',exact:true}).waitFor();
 assert.equal(await b.locator('.poker-own[data-winner=true] .poker-winner-confetti i').count(),14);
 assert.equal(await b.locator('.poker-mini-cards .poker-card-back').count(),0);
 assert.equal(await b.locator('.poker-mini-cards .poker-card').count(),2);
 assert.equal(await a.locator('.poker-own-cards .poker-card-back').count(),2);
 await a.locator('.poker-seat[data-winner=true]').waitFor();
 assert.equal(await a.locator('.poker-seat[data-winner=true]').count(),1);
 assert.ok(await b.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile showdown must not overflow');
 await b.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await b.locator('.poker-winner-confetti').evaluate(el=>getComputedStyle(el).display),'none');
 await b.emulateMedia({reducedMotion:'no-preference'});

 await leave(a);
 await b.getByText('Waiting for at least two players with chips.',{exact:true}).waitFor();
 await refresh(a);await a.getByRole('button',{name:'Join',exact:true}).click();
 await a.getByText('Hand complete',{exact:true}).waitFor();
 await b.getByRole('button',{name:'Next hand',exact:true}).waitFor();
 await b.getByRole('button',{name:'Next hand',exact:true}).click();
 await a.getByText('Pre-flop',{exact:true}).waitFor();
 assert.equal(await a.locator('.poker-winner-confetti').count(),0);
 assert.equal(await a.locator('.poker-result').count(),0);
 assert.equal(await a.locator('.poker-own-cards .poker-card-back').count(),2);
 // A contested hand shows the five-card combinations of every paid winner.
 await b.getByText('Your turn',{exact:true}).waitFor();
 await b.getByRole('button',{name:'All-in',exact:true}).click();
 await a.getByText('Your turn',{exact:true}).waitFor();
 await a.getByRole('button',{name:/^Call \d+$/}).click();
 await b.getByText('Hand complete',{exact:true}).waitFor();
 const paid=await b.locator('.poker-result-winner').count();
 assert.ok(paid>=1);
 assert.equal(await b.locator('.poker-result-cards .poker-card[data-winning=true]').count(),5*paid);
 assert.equal(await b.locator('.poker-community .poker-card').count(),5);
 await a.getByText('Hand complete',{exact:true}).waitFor();
 assert.equal(await a.locator('.poker-own-cards .poker-card-back').count(),2);
 console.log('Showdown: revealed dealt cards, winning five-card result, split-aware payouts, reduced motion and local privacy passed.');
 await leave(a);await leave(b);assert.equal(rooms.size,0);
 // Permanent table: both players leave, then restore their exact balances.
 await a.getByLabel('Table type').selectOption('permanent');
 await a.getByRole('button',{name:'Create permanent public room'}).click();
 await a.getByRole('heading',{name:'Waiting room · 1/6'}).waitFor();
 await a.getByText('1,000 virtual chips',{exact:true}).waitFor();
 await refresh(b);
 await b.getByRole('button',{name:'Join',exact:true}).click();
 await a.getByRole('heading',{name:'Waiting room · 2/6'}).waitFor();
 await a.getByRole('button',{name:'Deal first hand'}).click();
 await a.getByText('Your turn',{exact:true}).waitFor();
 await a.getByRole('button',{name:'Fold',exact:true}).click();
 await b.getByText('Hand complete',{exact:true}).waitFor();
 await a.getByText('990 virtual chips',{exact:true}).waitFor();
 await b.getByText('1,010 virtual chips',{exact:true}).waitFor();
 assert.equal(await a.getByRole('button',{name:'Reset virtual chips'}).count(),0);
 await leave(a);await leave(b);
 assert.equal(rooms.size,1);const saved=[...rooms.values()][0];
 assert.deepEqual(saved.members,[]);assert.deepEqual(saved.state.balances,{a:990,b:1010});
 await a.reload();await a.getByRole('button',{name:'Live rooms',exact:true}).click();
 await a.getByText(/990 saved chips/).waitFor();
 await a.getByRole('button',{name:'Resume',exact:true}).click();
 await a.getByText('990 virtual chips',{exact:true}).waitFor();
 await refresh(b);await b.getByText(/1,010 saved chips/).waitFor();
 await b.getByRole('button',{name:'Resume',exact:true}).click();
 await b.getByText('1,010 virtual chips',{exact:true}).waitFor();
 await leave(a);await leave(b);
 assert.deepEqual([...rooms.values()][0].state.balances,{a:990,b:1010});
 console.log('Permanent table: empty-room retention and exact cross-session balances passed.');
 // Actual AI UI, including a complete hand and next-deal action.
 await a.getByRole('button',{name:'← Poker menu',exact:true}).click();
 await a.getByLabel('AI opponents').selectOption('1');
 await a.getByRole('button',{name:'Play AI',exact:true}).click();
 await a.getByText('Your turn',{exact:true}).waitFor();
 await a.locator('.poker-own').getByText(/Taylor Quinn \(you\)/).waitFor();
 assert.equal(await a.locator('.poker-own-cards .poker-card-back').count(),2);
 await a.getByRole('button',{name:'Show cards',exact:true}).click();
 assert.equal(await a.locator('.poker-own-cards .poker-card-back').count(),0);
 console.log('Account names and tab-local card privacy across hands, reload and AI passed.');
 await a.getByRole('button',{name:'Fold',exact:true}).click();
 await a.getByText('Hand complete',{exact:true}).waitFor();
 await a.getByRole('button',{name:'Hand rankings',exact:true}).click();
 await a.getByRole('region',{name:'Poker hand rankings'}).waitFor();
 await a.getByRole('button',{name:'Close hand rankings'}).click();
 const aiStarted=performance.now();
 await a.getByRole('button',{name:'Next hand',exact:true}).click();
 await a.getByText('Alex is thinking…',{exact:true}).waitFor();
 await a.getByText(/^(Your turn|Hand complete)$/).first().waitFor();
 assert.ok(performance.now()-aiStarted>=900,'AI must visibly pause before acting');
 console.log('Hand reference on mobile/live and desktop/AI, with visible AI pause, passed.');
 assert.deepEqual(errors,[]);
 console.log('Poker: two independent desktop/mobile clients, public/private discovery, card masking, event-driven sync, polling fallback, host departure/rejoin and AI controls passed. Local fixture event updates: '+durations.map(n=>Math.round(n)+'ms').join(', ')+'.');
}finally{await browser.close();}
