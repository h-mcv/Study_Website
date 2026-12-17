import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';

const project='https://qsvttqhjbrxoqynwvqwt.supabase.co';
const user={id:'88a77c20-9564-4a60-9127-c403a26f0bcb',aud:'authenticated',role:'authenticated',
 email:'fixture@example.test',app_metadata:{},user_metadata:{},created_at:'2026-01-01T00:00:00Z'};
const expires=Math.floor(Date.now()/1000)+3600;
const access=[{alg:'HS256',typ:'JWT'},{sub:user.id,aud:'authenticated',exp:expires}]
 .map(part=>Buffer.from(JSON.stringify(part)).toString('base64url')).join('.')+'.synthetic';
const stored={access_token:access,refresh_token:'synthetic',token_type:'bearer',expires_in:3600,expires_at:expires,user};
let revision='2026-01-01T10:00:00.123400+00:00',writes=0;
let state={
 settings:{onboarded:true,firstName:'Synthetic',sidebarMode:'expanded',theme:'light'},
 subjects:[{id:'m',name:'Mathematics',active:true}],
 tasks:[{id:'unrelated-task',title:'Keep this independent fixture'}],
 flashcardDecks:[{id:'deck',subjectId:'m',topic:'Original deck',isPrivate:true,keepOrder:true,
  _syncUpdatedAt:100,sections:[{id:'s',name:'Functions',subs:[{id:'sub',name:'Polynomials'}]}],
  cards:[{id:'card-1',front:'First',back:'One',secId:'s',subId:'sub',custom:'retained'},{id:'card-2',front:'Second',back:'Two'}]}]
};
const published={id:'55555555-5555-4555-8555-555555555555',owner_id:'66666666-6666-4666-8666-666666666666',deck_id:'public-fixture',
 owner_name:'Synthetic classmate',subject_name:'Mathematics',topic:'Community equations',card_count:1,copies:2,updated_at:'2026-01-01T10:00:00Z'};
const independent=structuredClone(state.tasks);
process.env.SITE_VARIANT='lc';
process.env.STUDY_PARITY_SHELL='1';
process.env.VITE_STUDY_STAGING_PUBLIC_KEY='sb_publishable_synthetic_desktop_flashcards';
const server=await createServer({logLevel:'error',server:{host:'127.0.0.1',port:0,strictPort:true}});
let browser;
try{
 await server.listen();
 const origin='http://127.0.0.1:'+server.httpServer.address().port;
 browser=await chromium.launch({executablePath:process.env.STUDY_CHROME_BIN});
 const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:900}});
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url()),method=request.method();
  if(url.origin===origin&&method==='GET')return route.continue();
  if(url.origin!==project)return route.abort();
  const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS',
   'access-control-allow-headers':'*','content-type':'application/json'};
  if(method==='OPTIONS')return route.fulfill({status:204,headers});
  if(method==='GET'&&url.pathname==='/auth/v1/user')return route.fulfill({headers,json:user});
  if(method==='GET'&&url.pathname==='/rest/v1/study_state'){
   assert.equal(url.searchParams.get('user_id'),'eq.'+user.id);
   return route.fulfill({headers,json:[{user_id:user.id,state,updated_at:revision}]});
  }
  if(method==='POST'&&url.pathname==='/rest/v1/rpc/save_study_state'){
   const body=request.postDataJSON();
   assert.equal(body.p_user_id,user.id);
   assert.equal(body.p_expected_updated_at,revision);
   assert.deepEqual(body.p_state.tasks,independent);
   state=body.p_state;
   revision='2026-01-01T10:00:00.'+String(123400+(++writes))+'+00:00';
   return route.fulfill({headers,json:revision});
  }
  if(method==='POST'&&url.pathname==='/functions/v1/ai-chat'){
   const content=JSON.parse(request.postDataJSON().contents[0].parts[0].text);
   assert.equal(content.topic,'Generated fixture');
   assert.equal(content.format,'term');
   return route.fulfill({headers,json:{candidates:[{content:{parts:[{text:JSON.stringify({outline:'Example summary',cards:[
    {format:'term',front:'What does the slope represent?',back:'The rate of change.'},
    {format:'term',front:'Unselected suggestion',back:'Not saved.'}
   ]})}]}}]}});
  }
  if(method==='GET'&&url.pathname==='/rest/v1/community_decks'){
   if(url.searchParams.get('id')==='eq.'+published.id)return route.fulfill({headers,json:{...published,snapshot:{sections:[],cards:[{front:'Public fixture prompt',back:'Public fixture answer'}]}}});
   return route.fulfill({headers,json:[published]});
  }
  if(method==='POST'&&url.pathname==='/rest/v1/rpc/increment_community_copies'){
   assert.deepEqual(request.postDataJSON(),{p_id:published.id});
   return route.fulfill({headers,json:1});
  }
  if(method==='POST'&&url.pathname==='/rest/v1/feature_events')return route.fulfill({status:201,headers,body:''});
  if(method==='GET'&&url.pathname.startsWith('/rest/v1/'))return route.fulfill({headers,json:[]});
  return route.abort();
 });
 await context.addInitScript(data=>localStorage.setItem('studylc-react-staging-lc',JSON.stringify(data)),stored);
 const page=await context.newPage();
 page.setDefaultTimeout(15000);
 const errors=[];
 page.on('pageerror',error=>errors.push(error.message));
 const deckByName=name=>page.locator('.fc-deck').getByText(name,{exact:true});
 const drafts=()=>page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith('study-react:flashcard-form:v1:')));
 await page.goto(origin+'/flashcards?subject=m');
 await deckByName('Original deck').click();
 await page.getByText('Deck options',{exact:true}).click();
 const editButton=page.getByRole('button',{name:'✏️ Edit deck',exact:true});
 await editButton.click();
 const editor=page.getByRole('dialog',{name:'Edit deck',exact:true});
 await editor.getByRole('textbox',{name:'Card 1 prompt',exact:true}).waitFor();
 assert.equal((await drafts()).length,0);
 await editor.getByRole('textbox',{name:'Deck name',exact:true}).fill('Revised deck');
 await editor.getByRole('textbox',{name:'Card 1 answer',exact:true}).fill('Updated');
 const section=editor.getByRole('combobox',{name:'Section',exact:true}).first();
 assert.equal(await section.locator('option:checked').textContent(),'Functions › Polynomials');
 await editor.getByRole('button',{name:'Move down',exact:true}).first().click();
 await editor.getByRole('button',{name:'Insert a card here',exact:true}).nth(1).click();
 await editor.getByRole('textbox',{name:'Card 2 prompt',exact:true}).fill('Inserted');
 await editor.getByRole('textbox',{name:'Card 2 answer',exact:true}).fill('Third answer');
 await editor.getByRole('combobox',{name:'Section',exact:true}).nth(1).selectOption({label:'Functions › Polynomials'});
 await editor.getByRole('button',{name:'Cancel',exact:true}).click();
 await editor.waitFor({state:'detached'});
 assert.equal((await drafts()).length,1);
 assert.equal(writes,0);
 page.once('dialog',dialog=>void dialog.accept());
 await editButton.click();
 await editor.getByRole('button',{name:'Move down',exact:true}).first().waitFor();
 assert.equal(await editor.getByRole('textbox',{name:'Card 2 prompt',exact:true}).inputValue(),'Inserted');
 await editor.getByRole('button',{name:'Save deck',exact:true}).click();
 await page.getByRole('heading',{name:'Revised deck',exact:true}).waitFor();
 assert.equal(writes,1);
 assert.equal((await drafts()).length,0);
 const [first,inserted,last]=state.flashcardDecks[0].cards;
 assert.equal(first.id,'card-2');
 assert.equal(inserted.front,'Inserted');
 assert.equal(inserted.secId,'s');
 assert.equal(inserted.subId,'sub');
 assert.deepEqual(last,{id:'card-1',front:'First',back:'Updated',secId:'s',subId:'sub',custom:'retained'});

 await page.getByRole('button',{name:/All decks/}).click();
 const create=page.getByRole('button',{name:'+ Create deck',exact:true});
 await create.click();
 const creation=page.getByRole('dialog',{name:'Create Flashcards',exact:true});
 await creation.getByLabel('Deck name',{exact:true}).filter({visible:true}).fill('Imported deck');
 await creation.getByRole('button',{name:/Paste \/ Import/}).click();
 assert.equal(await creation.getByLabel('Deck name',{exact:true}).filter({visible:true}).inputValue(),'Imported deck');
 const text=creation.getByRole('textbox',{name:'Text pairs',exact:true});
 await text.fill('Good - Yes\nMalformed');
 await creation.getByRole('button',{name:'Import 1 card',exact:true}).click();
 await creation.getByText(/Check malformed rows/).waitFor();
 assert.equal(writes,1);
 await text.fill('Good - Yes\nBetter\tAlso yes');
 await creation.getByRole('button',{name:'Import 2 cards',exact:true}).click();
 await deckByName('Imported deck').waitFor();
 assert.equal(writes,2);
 assert.deepEqual(state.flashcardDecks[1].cards.map(({front,back})=>[front,back]),[['Good','Yes'],['Better','Also yes']]);
 assert.equal(state.flashcardDecks[1].isPrivate,true);

 await context.setOffline(true);
 await page.getByText('Reconnect to view staging account data.',{exact:true}).waitFor();
 await create.click();
 await creation.getByLabel('Deck name',{exact:true}).filter({visible:true}).fill('Offline deck');
 await creation.getByRole('textbox',{name:'Card 1 prompt',exact:true}).fill('Offline question 1');
 await creation.getByRole('textbox',{name:'Card 1 answer',exact:true}).fill('Offline answer 1');
 await creation.getByRole('textbox',{name:'Card 2 prompt',exact:true}).fill('Offline question 2');
 await creation.getByRole('textbox',{name:'Card 2 answer',exact:true}).fill('Offline answer 2');
 await creation.getByRole('button',{name:'Save flashcards',exact:true}).click();
 await deckByName('Offline deck').waitFor();
 assert.equal(writes,2);
 await context.setOffline(false);
 await page.getByRole('button',{name:'Sync offline edits',exact:true}).click();
 await page.getByText('The device copy is synced.',{exact:true}).waitFor();
 await deckByName('Offline deck').waitFor();
 assert.equal(writes,3);
 assert.deepEqual(state.flashcardDecks[2].cards.map(card=>card.back),['Offline answer 1','Offline answer 2']);
 await create.click();
 await creation.getByLabel('Deck name',{exact:true}).filter({visible:true}).fill('Graph model deck');
 await creation.getByRole('combobox',{name:'Card 1 format',exact:true}).selectOption('graph');
 await creation.getByRole('textbox',{name:'Card 1 prompt',exact:true}).fill('Show a labelled coordinate grid');
 await creation.getByRole('button',{name:/Draw the model answer/}).click();
 const drawing=page.getByRole('dialog',{name:'Draw the model answer',exact:true});
 await drawing.getByRole('button',{name:'＋ Axes',exact:true}).click();
 await drawing.getByRole('checkbox',{name:'Add explanation beside the graph'}).check();
 await drawing.getByRole('textbox',{name:'Model answer explanation',exact:true}).fill('The horizontal axis is x.');
 await drawing.getByRole('button',{name:'Done',exact:true}).click();
 await drawing.waitFor({state:'detached'});
 assert.equal(writes,3);
 await creation.getByRole('button',{name:'Save flashcards',exact:true}).click();
 await deckByName('Graph model deck').waitFor();
 assert.equal(writes,4);
 const graph=state.flashcardDecks.find(deck=>deck.topic==='Graph model deck').cards[0];
 assert.equal(graph.type,'graph');
 assert.equal(graph.data.board.shapes.length,2);
 assert.equal(graph.data.notes,'The horizontal axis is x.');
 await page.reload();
 await deckByName('Graph model deck').click();
 await page.getByText('Show a labelled coordinate grid',{exact:true}).waitFor();
 await page.getByRole('button',{name:/All decks/}).click();
 await create.click();
 await creation.getByRole('button',{name:/Magic Notes/}).click();
 await creation.getByRole('combobox',{name:'Deck name',exact:true}).fill('Generated fixture');
 await creation.getByRole('textbox',{name:'Source notes',exact:true}).fill('The slope represents the rate of change in y for each unit increase in x.');
 await creation.getByRole('button',{name:/Generate with AI/}).click();
 const review=creation.getByRole('region',{name:'Review generated flashcards',exact:true});
 await review.getByRole('textbox',{name:'Prompt 1'}).waitFor();
 assert.equal(writes,4);
 await creation.getByRole('button',{name:/Manually/}).click();
 await creation.getByLabel('Deck name',{exact:true}).filter({visible:true}).fill('Unsaved new destination');
 await creation.getByRole('button',{name:/Magic Notes/}).click();
 await review.getByRole('checkbox',{name:'Include card 2'}).uncheck();
 await review.getByRole('textbox',{name:'Answer 1'}).fill('Rate of change of y with respect to x.');
 await review.getByRole('button',{name:'Add ticked cards'}).click();
 await deckByName('Generated fixture').waitFor();
 assert.equal(writes,5);
 const generated=state.flashcardDecks.find(deck=>deck.topic==='Generated fixture');
 assert.deepEqual(generated.cards.map(card=>card.back),['Rate of change of y with respect to x.']);
 assert.equal(generated.isPrivate,true);
 await page.getByRole('group',{name:'Flashcard library tabs'}).getByRole('button',{name:/Community/}).click();
 const community=page.getByRole('region',{name:'Community flashcards',exact:true});
 await community.getByText('Community equations',{exact:true}).waitFor();
 await community.getByRole('button',{name:/Preview/}).click();
 const publicPreview=page.getByRole('dialog',{name:'Community equations',exact:true});
 await publicPreview.getByText('Public fixture prompt',{exact:true}).waitFor();
 assert.equal(writes,5);
 await publicPreview.getByRole('button',{name:/Add to my decks/}).click();
 await page.getByRole('heading',{name:'Community equations',exact:true}).waitFor();
 assert.equal(writes,6);
 const copy=state.flashcardDecks.at(-1);
 assert.equal(copy.isPrivate,true);
 assert.equal(copy.cards[0].front,'Public fixture prompt');
 assert.notEqual(copy.id,published.deck_id);
 await page.getByRole('button',{name:/All decks/}).click();
 await create.click();
 await creation.getByLabel('Deck name',{exact:true}).filter({visible:true}).fill('Imported deck');
 await creation.getByRole('button',{name:/Paste \/ Import/}).click();
 await creation.getByText('Cards will be added to Imported deck.',{exact:true}).waitFor();
 await creation.getByRole('textbox',{name:'Text pairs',exact:true}).fill('Appended - Existing deck');
 await creation.getByRole('button',{name:'Import 1 card',exact:true}).click();
 await creation.waitFor({state:'hidden'});
 assert.equal(writes,7);
 const imported=state.flashcardDecks.filter(deck=>deck.topic==='Imported deck');
 assert.equal(imported.length,1);
 assert.deepEqual(imported[0].cards.map(card=>card.front),['Good','Better','Appended']);
 await create.click();
 await creation.getByLabel('Deck name',{exact:true}).filter({visible:true}).fill('Quizlet legacy fixture');
 await creation.getByRole('button',{name:/Import from Quizlet/}).click();
 const quizlet=creation.getByRole('region',{name:'Quizlet import'});
 await quizlet.getByRole('button',{name:/Upload a PDF/}).click();
 await quizlet.getByText('Importing someone else\'s set?',{exact:true}).waitFor();
 await quizlet.getByRole('button',{name:/Paste text/}).click();
 await quizlet.getByRole('group',{name:'Between term and definition'}).getByRole('button',{name:'Custom',exact:true}).click();
 await quizlet.getByRole('textbox',{name:'Custom term separator'}).fill('::');
 await quizlet.getByRole('textbox',{name:'Quizlet export text'}).fill('Alpha::Beta\nGamma::Delta');
 await quizlet.getByRole('button',{name:'Review 2 cards',exact:true}).click();
 await quizlet.getByRole('textbox',{name:'Term 1',exact:true}).waitFor();
 assert.equal(await quizlet.getByRole('textbox',{name:'Term 1',exact:true}).inputValue(),'Alpha');
 await quizlet.getByRole('checkbox',{name:'Include pair 2',exact:true}).uncheck();
 await quizlet.getByRole('button',{name:'Add ticked cards',exact:true}).click();
 await deckByName('Quizlet legacy fixture').waitFor();
 assert.equal(writes,8);
 assert.deepEqual(state.flashcardDecks.find(deck=>deck.topic==='Quizlet legacy fixture').cards.map(card=>[card.front,card.back]),[['Alpha','Beta']]);
 // Audit creation and individual editing of the structured text formats in the real desktop flow.
 await create.click();
 await creation.getByLabel('Deck name',{exact:true}).filter({visible:true}).fill('Card types fixture');
 const fields=[
  ['term','Plain prompt','Plain definition'],
  ['list','List prompt','One\nTwo'],
  ['timeline','Timeline prompt','1914 - First event\n1915 - Second event'],
  ['info','Info prompt','# Heading\n- Main point\n  - Supporting point'],
  ['music-set-work','Work title','# Tempo\n- Andante']
 ];
 for(let i=0;i<fields.length;i++){
  const [type,prompt,answer]=fields[i];
  if(i>=3)await creation.getByRole('button',{name:'+ Add card',exact:true}).click();
  await creation.getByRole('combobox',{name:'Card '+(i+1)+' format',exact:true}).selectOption(type);
  await creation.getByRole('textbox',{name:'Card '+(i+1)+' prompt',exact:true}).fill(prompt);
  await creation.getByRole('textbox',{name:'Card '+(i+1)+' answer',exact:true}).fill(answer);
 }
 await creation.getByRole('button',{name:'Save flashcards',exact:true}).click();
 await deckByName('Card types fixture').click();
 const savedTypes=()=>state.flashcardDecks.find(deck=>deck.topic==='Card types fixture').cards;
 assert.deepEqual(savedTypes().map(card=>card.type??'term'),fields.map(row=>row[0]));
 const originals=savedTypes().map(card=>card.id);
 for(let i=0;i<fields.length;i++){
  const [type,prompt]=fields[i];
  const row=page.locator('.fc-listcard').filter({hasText:prompt});
  await row.getByRole('button',{name:'Edit card',exact:true}).click();
  const individual=page.getByRole('dialog',{name:'Edit card',exact:true});
  if(type==='music-set-work'){
   await individual.getByLabel('Composer',{exact:true}).fill('Fixture composer');
  }else{
   await individual.getByLabel('Card prompt',{exact:true}).fill(prompt+' edited');
  }
  await individual.getByRole('button',{name:'Save card',exact:true}).click();
  await individual.waitFor({state:'detached'});
  assert.equal(savedTypes()[i].id,originals[i]);
 }
 assert.equal(savedTypes()[4].data.composer,'Fixture composer');
 await page.getByRole('button',{name:/All decks/}).click();
 await deckByName('Graph model deck').click();
 await page.locator('.fc-listcard').getByRole('button',{name:'Edit card',exact:true}).click();
 const singleGraph=page.getByRole('dialog',{name:'Edit card',exact:true});
 await singleGraph.getByRole('button',{name:/Edit the model answer and explanation/}).click();
 const fullGraph=page.getByRole('dialog',{name:'Draw the model answer',exact:true});
 await fullGraph.getByRole('textbox',{name:'Model answer explanation',exact:true}).fill('Updated explanation');
 await fullGraph.getByRole('button',{name:'Done',exact:true}).click();
 await fullGraph.waitFor({state:'detached'});
 await singleGraph.getByRole('button',{name:'Save card',exact:true}).click();
 await singleGraph.waitFor({state:'detached'});
 const editedGraph=state.flashcardDecks.find(deck=>deck.topic==='Graph model deck').cards[0];
 assert.equal(editedGraph.id,graph.id);
 assert.deepEqual(editedGraph.data.board.shapes,graph.data.board.shapes);
 assert.equal(editedGraph.data.notes,'Updated explanation');

 // A no-explanation card previously expanded to the full 1000px board width.
 // Use the fixture's isolated mock state to compare both card layouts.
 const graphDeck=state.flashcardDecks.find(deck=>deck.topic==='Graph model deck');
 graphDeck.keepOrder=true;
 graphDeck.cards.push({...structuredClone(editedGraph),id:'unannotated-graph-fixture',front:'Graph without explanation',data:{...structuredClone(editedGraph.data),notes:'',board:{shapes:[...editedGraph.data.board.shapes,{id:'fixture-axis-label',t:'text',x:100,y:100,text:'Quantity',color:'#123456',fs:20}]}}});
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.setViewportSize({width:1280,height:720});
 await page.goto(origin+'/flashcards?subject=m');
 await deckByName('Graph model deck').click();
 await page.getByRole('button',{name:/Flip through/}).click();
 const face=page.getByRole('button',{name:'Flip card',exact:true});
 async function checkGraphFits(){
  const back=page.locator('.fc-legacy-face.back');
  const canvas=back.getByRole('img',{name:'Saved drawing'});
  await canvas.waitFor();
  assert.equal(await back.getByText('Drawing text',{exact:true}).count(),0);
  const bounds=await canvas.evaluate(node=>{
   const graph=node.getBoundingClientRect(),card=node.closest('.fc-legacy-face').getBoundingClientRect();
   return {top:graph.top,bottom:graph.bottom,left:graph.left,right:graph.right,cardTop:card.top,cardBottom:card.bottom,cardLeft:card.left,cardRight:card.right,ratio:graph.width/graph.height,intrinsic:node.width/node.height};
  });
  assert.ok(bounds.top>=bounds.cardTop-1&&bounds.bottom<=bounds.cardBottom+1,JSON.stringify(bounds));
  assert.ok(bounds.left>=bounds.cardLeft-1&&bounds.right<=bounds.cardRight+1,JSON.stringify(bounds));
  assert.ok(Math.abs(bounds.ratio-bounds.intrinsic)<0.035,JSON.stringify(bounds));
 }
 await face.click();
 await checkGraphFits();
 await page.getByRole('button',{name:'Next card',exact:true}).click();
 await page.locator('.fc-legacy-face.front').getByText('Graph without explanation',{exact:true}).waitFor();
 await face.click();
 await checkGraphFits();
 assert.ok((await page.locator('.fc-legacy-face.back canvas').getAttribute('aria-description')).includes('Quantity'));
 await page.setViewportSize({width:1440,height:620});
 await checkGraphFits();
 await page.setViewportSize({width:1280,height:900});
 await checkGraphFits();
 await page.getByRole('button',{name:'Exit',exact:true}).click();
 assert.deepEqual(errors,[]);
 console.log('Desktop flashcards verified with synthetic transport. Draft resume, atomic reorder and subsection placement, paste validation, offline batch, reconnect sync, graph model save/reload, reviewed generation and private Community copy passed.');
}finally{
 await browser?.close();
 await server.close();
}
