import test from 'node:test';
import assert from 'node:assert/strict';
import {applyManualBatch,readManualRows} from '../preview/src/features/flashcards/manual-batch.ts';
const base={settings:{},subjects:[{id:'m',name:'Maths'}],flashcardDecks:[]};
const term={key:'a',format:'term',front:'Q',back:'A',ordered:false};
const list={key:'b',format:'list',front:'Steps',back:'First\nSecond',ordered:true};
test('manual batches create several structured cards atomically',()=>{
 const result=applyManualBatch(base,{subjectId:'m',topic:'Algebra'},[term,list]);
 assert.ok(result.snapshot);const deck=result.snapshot.flashcardDecks[0];assert.equal(deck.cards.length,2);assert.equal(deck.cards[1].data.ordered,true);assert.equal(base.flashcardDecks.length,0);
 assert.ok(applyManualBatch(base,{subjectId:'m',topic:'Algebra'},[term,{...list,back:'One'}]).error);
 assert.equal(base.flashcardDecks.length,0);
});
test('editing existing cards keeps ids, metadata, position and unselected cards; append is in row order',()=>{
 const created=applyManualBatch(base,{subjectId:'m',topic:'Algebra'},[term,list]).snapshot;
 const deck=created.flashcardDecks[0];deck.cards[0].custom='original';deck.cards[0].secId='s';
 const result=applyManualBatch(created,{deckId:deck.id},[{...term,cardId:deck.cards[0].id,back:'Revised'},{...term,key:'c',front:'New'}]);
 const next=result.snapshot.flashcardDecks[0];assert.equal(next.cards[0].id,deck.cards[0].id);assert.equal(next.cards[0].custom,'original');assert.equal(next.cards[0].secId,'s');assert.equal(next.cards[0].back,'Revised');assert.deepEqual(next.cards[1],deck.cards[1]);assert.equal(next.cards[2].front,'New');assert.equal(deck.cards[0].back,'A');
 assert.ok(applyManualBatch(created,{deckId:deck.id},[{...term,cardId:'missing'}]).error);
 assert.ok(applyManualBatch({...created,settings:{communityPublishedIds:[deck.id]}},{deckId:deck.id},[term]).error);
});
test('drafts retain unfinished text and refuse duplicated identities or unsupported formats',()=>{
 const incomplete={...term,front:'',back:''};assert.deepEqual(readManualRows(JSON.stringify([incomplete])),[incomplete]);
 assert.equal(readManualRows(JSON.stringify([term,term])),null);
 assert.equal(readManualRows(JSON.stringify([{...term,format:'unsupported'}])),null);
});
test('the deck editor applies insertion, sections, removal and order in one mutation',()=>{
 const created=applyManualBatch(base,{subjectId:'m',topic:'Algebra'},[term,list,{...term,key:'third',front:'Third'}]).snapshot;
 const deck=created.flashcardDecks[0], [first,second,third]=deck.cards;
 first.custom={original:true};
 const rows=[
  {...term,cardId:third.id,front:'Third'},
  {...term,key:'new',front:'Inserted',sectionId:'draft-sec'},
  {...term,key:'first',cardId:first.id}
 ];
 const edit={topic:'Revised algebra',subjectId:'m',remove:[second.id]};
 const result=applyManualBatch(created,{deckId:deck.id},rows,edit,[{id:'draft-sec',name:'Review'}]);
 assert.ok(result.snapshot, result.error);
 const saved=result.snapshot.flashcardDecks[0];
 assert.equal(saved.id,deck.id);
 assert.equal(saved.topic,'Revised algebra');
 assert.equal(saved.cards[0].id,third.id);
 assert.equal(saved.cards[1].front,'Inserted');
 assert.equal(saved.cards[1].secId,saved.sections[0].id);
 assert.equal(saved.cards[2].id,first.id);
 assert.deepEqual(saved.cards[2].custom,first.custom);
 assert.equal(deck.cards.length,3);
 assert.ok(applyManualBatch(created,{deckId:deck.id},rows,{...edit,remove:[]}).error);
 assert.ok(applyManualBatch(created,{deckId:deck.id},rows,{...edit,remove:[first.id,second.id]}).error);
});

test('graph drafts create and extend model boards in a single deck edit',()=>{
 const line={id:'axis',t:'line',x1:20,y1:30,x2:170,y2:30,color:'#335CFF',sw:2};
 const graph={key:'diagram',format:'graph',front:'Draw the axis',back:'Label x',ordered:false,additions:[line]};
 assert.deepEqual(readManualRows(JSON.stringify([graph])),[graph]);
 assert.equal(readManualRows(JSON.stringify([{...graph,additions:[{...line,x1:null}]}])),null);
 assert.ok(applyManualBatch(base,{subjectId:'m',topic:'Graphs'},[{...graph,additions:[]}]).error);
 const created=applyManualBatch(base,{subjectId:'m',topic:'Graphs'},[graph,term]);
 assert.ok(created.snapshot,created.error);
 const [deck]=created.snapshot.flashcardDecks,[card,text]=deck.cards;
 const added={...line,id:'vertical',x2:20,y2:100};
 const result=applyManualBatch(created.snapshot,{deckId:deck.id},[{...term,cardId:text.id},{...graph,cardId:card.id,back:'Label x and y',additions:[added]}],{remove:[],topic:deck.topic,subjectId:'m'});
 assert.ok(result.snapshot,result.error);
 const saved=result.snapshot.flashcardDecks[0].cards;
 assert.equal(saved[1].id,card.id);
 assert.deepEqual(saved[1].data.board.shapes,[line,added]);
 assert.equal(saved[1].data.notes,'Label x and y');
 assert.deepEqual(deck.cards[0].data.board.shapes,[line]);
 const oldDraft=applyManualBatch(created.snapshot,{deckId:deck.id},[{...term,cardId:text.id}],{remove:[],topic:deck.topic,subjectId:'m'});
 assert.deepEqual(oldDraft.snapshot.flashcardDecks[0].cards[0],card);
});
test('set-work rows retain the piece, composer and source notes through a batch edit',()=>{
 const row={...term,format:'music-set-work',front:'Example work',back:'# Tempo\n- Andante',composer:'Example composer',sourceNotes:'Class notes'};
 const created=applyManualBatch(base,{subjectId:'m',topic:'Music'},[row]);
 assert.ok(created.snapshot,created.error);
 const [deck]=created.snapshot.flashcardDecks,[card]=deck.cards;
 assert.equal(card.data.pieceTitle,'Example work');
 assert.equal(card.data.sourceNotes,'Class notes');
 const result=applyManualBatch(created.snapshot,{deckId:deck.id},[{...row,cardId:card.id,composer:'Corrected name'}],{remove:[],topic:deck.topic,subjectId:'m'});
 assert.ok(result.snapshot,result.error);
 assert.equal(result.snapshot.flashcardDecks[0].cards[0].id,card.id);
 assert.equal(result.snapshot.flashcardDecks[0].cards[0].data.composer,'Corrected name');
});

test('listening batches keep private recordings owner scoped and preserve earlier questions and card identities',()=>{
 const owner='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const upload={audioPath:owner+'/sample.mp3',audioName:'Sample.mp3',durationSeconds:46};
 const row={...term,format:'music-extract',front:'Which instrument plays first?',back:'# Texture\n- Solo opening',
  composer:'Example composer',extract:{recording:upload,piece:'Sample piece',start:'2',end:'20',accepted:'Flute',marking:'Name the instrument.'}};
 const target={subjectId:'m',topic:'Listening'};
 assert.deepEqual(readManualRows(JSON.stringify([row])),[row]);
 assert.ok(applyManualBatch(base,target,[row]).error);
 assert.ok(applyManualBatch(base,target,[row],undefined,[],'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb').error);
 assert.ok(applyManualBatch(base,target,[term,{...row,key:'d',extract:{...row.extract,end:'55'}}],undefined,[],owner).error);
 assert.equal(base.flashcardDecks.length,0);
 const result=applyManualBatch(base,target,[row,{...row,key:'b',front:'Describe the texture.'}],undefined,[],owner);
 const deck=result.snapshot.flashcardDecks[0];
 assert.equal(deck.cards[1].data.audioPath,upload.audioPath);
 assert.equal(deck.cards[0].data.startSeconds,2);
 assert.deepEqual(deck.cards[0].data.acceptedAnswers,['Flute']);
 const edited=applyManualBatch(result.snapshot,{deckId:deck.id},
  [{...row,cardId:deck.cards[0].id,extract:{...row.extract,marking:'Name the woodwind.'}}],undefined,[],owner);
 assert.equal(edited.snapshot.flashcardDecks[0].cards[0].id,deck.cards[0].id);
 assert.equal(edited.snapshot.flashcardDecks[0].cards[0].data.markingNotes,'Name the woodwind.');
 assert.deepEqual(edited.snapshot.flashcardDecks[0].cards[1],deck.cards[1]);
});
