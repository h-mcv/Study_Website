import test from 'node:test';
import assert from 'node:assert/strict';
import {applyGeneratedCards,decodeGeneratedCards,generateCards,readNotesPdf,decodeCardVerification,generateReviewedSources} from '../preview/src/features/flashcards/generated-cards.ts';
const base={settings:{},subjects:[{id:'m',name:'Maths'}],flashcardDecks:[]};
const term={format:'term',front:'What is x?',back:'A variable'};
const list={format:'list',front:'Steps',back:'Expand\nSimplify'};
const info={format:'info',front:'Revision',back:'# Algebra\n- Terms\n  - Variables'};
test('generation accepts only supported validated reviewed formats',()=>{assert.equal(decodeGeneratedCards({outline:'Algebra',cards:[term,list,info,term]},'mixed').cards.length,3);assert.equal(decodeGeneratedCards({outline:'',cards:[list]},'term'),undefined);assert.equal(decodeGeneratedCards({outline:'',cards:[{...list,back:'One item'}]},'mixed'),undefined);assert.equal(decodeGeneratedCards({outline:'',cards:[{...term,format:'graph'}]},'mixed'),undefined);});
test('atomic creation and append preserve original structured schemas, ids and unrelated records',()=>{const target={subjectId:'m',topic:'Algebra'};let state=applyGeneratedCards(base,target,[term,list,info],1000).snapshot;const deck=state.flashcardDecks[0];assert.equal(deck.cards[1].type,'list');assert.deepEqual(deck.cards[1].data.items,['Expand','Simplify']);assert.equal(deck.cards[2].data.sections[0].heading,'Algebra');assert.ok(applyGeneratedCards(state,target,[term]).error);state=applyGeneratedCards(state,{...target,deckId:deck.id},[term,{...term,front:'Another question'}],1000).snapshot;assert.equal(state.flashcardDecks[0].cards.length,4);assert.deepEqual(state.flashcardDecks[0].cards.slice(0,3),deck.cards);assert.ok(state.flashcardDecks[0]._syncUpdatedAt>deck._syncUpdatedAt);assert.equal(base.flashcardDecks.length,0);assert.ok(applyGeneratedCards({...state,settings:{communityPublishedIds:[deck.id]}},{...target,deckId:deck.id},[term]).error);});
test('generation sends only chosen source notes, not account records',async()=>{const input={subject:'Maths',topic:'Algebra',notes:'Terms',format:'term'};const signal=new AbortController().signal;const request=async(body,decode,actual)=>{assert.equal(actual,signal);assert.deepEqual(JSON.parse(body.text),input);assert.match(body.system,/untrusted/);return {status:'ready',value:decode({outline:'',cards:[term]})};};assert.equal((await generateCards(input,request,signal)).value.cards[0].front,term.front);});
test('local PDF selection validates page limits and releases resources',async()=>{let released=0,cleaned=0;const pdf=new TextEncoder().encode('%PDF-fixture');const open=async()=>({numPages:3,getPage:async n=>({getTextContent:async()=>({items:[{str:'Text '+n,hasEOL:true}]}),cleanup(){cleaned++;}}),destroy:async()=>{released++;}});assert.equal(await readNotesPdf(pdf,1,2,new AbortController().signal,open),'Page 1\nText 1\n\nPage 2\nText 2');assert.equal(released,1);assert.equal(cleaned,2);await assert.rejects(readNotesPdf(pdf,1,9,new AbortController().signal,open));await assert.rejects(readNotesPdf(pdf,1,4,new AbortController().signal,open));assert.equal(released,2);});

test('restored maximum suggestion count is enforced on response and prompt',async()=>{
 const signal=new AbortController().signal;
 const input={subject:'Maths',topic:'Algebra',notes:'Terms',format:'term',maxCards:5};
 let calls=0;
 const request=async(body,decode)=>{calls++;assert.match(body.system,/up to 5 distinct/);assert.equal(JSON.parse(body.text).maxCards,5);const value=decode({outline:'',cards:Array.from({length:6},(_,i)=>({...term,front:'Q'+i}))});assert.equal(value,undefined);return {status:'invalid-response'};};
 assert.equal((await generateCards(input,request,signal)).status,'invalid-response');
 assert.equal((await generateCards({...input,maxCards:41},request,signal)).status,'invalid-request');
 assert.equal(calls,1);
});

test('AI source checking accepts every exact index once and preserves keep verdicts',()=>{
 assert.deepEqual(decodeCardVerification({results:[{index:1,verdict:'drop'},{index:0,verdict:'keep'}]},[term,list],'mixed'),[term]);
 assert.equal(decodeCardVerification({results:[{index:0,verdict:'keep'},{index:0,verdict:'drop'}]},[term,list],'mixed'),undefined);
 assert.equal(decodeCardVerification({results:[{index:0,verdict:'fix',card:list}]},[term],'mixed'),undefined);
 assert.deepEqual(decodeCardVerification({results:[{index:0,verdict:'drop'}]},[term],'term'),[]);
});
test('multi-image generation uses bounded separate requests, exact verification, deduplication and disclosed failure',async()=>{
 const images=[{mimeType:'image/jpeg',data:'/9j/Aw=='},{mimeType:'image/jpeg',data:'/9j/BA=='}],calls=[];
 const request=async(body,decode)=>{calls.push(body);const verification=body.system.startsWith('Proofread');if(verification&&body.image===images[1])return {status:'unavailable'};
 const value=decode(verification?{results:[{index:0,verdict:'keep'}]}:{outline:'source',cards:[term]});return value===undefined?{status:'invalid-response'}:{status:'ready',value};};
 const result=await generateReviewedSources({subject:'Maths',topic:'Algebra',notes:'Notes',format:'term',maxCards:5},images,request,new AbortController().signal);
 assert.equal(result.status,'ready');assert.deepEqual(result.value.cards,[term]);assert.equal(calls.length,4);assert.match(result.value.notices[0],/Image 2: AI checking unavailable/);
 assert.equal(JSON.parse(calls[0].text).notes,'Notes');assert.equal(JSON.parse(calls[2].text).notes,'');assert.equal(calls[0].image,images[0]);assert.equal(calls[2].image,images[1]);
 const signal=AbortSignal.abort();assert.equal((await generateReviewedSources({subject:'Maths',topic:'Algebra',notes:'Notes',format:'term'},images,request,signal)).status,'cancelled');
});

test('a multi-request AI workflow cannot dispatch to a replacement account',async()=>{
 const {createStudyAiJson}=await import('../preview/src/data/study-ai-json.ts');
 let owner='first',calls=0;
 const session={getSnapshot:()=>({status:'account',accountId:owner}),subscribe:()=>()=>{}};
 const client={invoke:async()=>{calls++;return {data:{candidates:[{content:{parts:[{text:'{"ok":true}'}]}}]},error:null};}};
 const request=createStudyAiJson(client,session,'first'),decode=value=>value;
 assert.equal((await request({system:'test',text:'fixture'},decode)).status,'ready');
 owner='second';
 assert.equal((await request({system:'test',text:'fixture'},decode)).status,'blocked');
 assert.equal(calls,1);
});
