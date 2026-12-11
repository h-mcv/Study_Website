import test from 'node:test';
import assert from 'node:assert/strict';
import {changeNotebookType} from '../preview/src/features/classes/notebook-type.ts';
import {applyNoteCommand} from '../preview/src/features/classes/note-commands.ts';
const rich='<p><b>Area</b> <math-field value="x^2"></math-field></p>';
const board={shapes:[],canvasWidth:2200,canvasHeight:1600,custom:true};
const note={id:'n',subjectId:'m',type:'document',updatedAt:10,html:rich,marginHtml:'<p>Margin</p>',board,blocks:[],future:{keep:true}};
test('type changes retain the exact document and independent drawing layers',()=>{
 const patch=changeNotebookType(note,'maths','document',10,'new-block');
 assert.deepEqual(patch,{type:'maths',blocks:[{id:'new-block',x:100,y:90,w:620,h:200,html:rich}],legacyBlocksImported:false,html:''});
 const maths={...note,...patch,updatedAt:20};
 assert.equal(maths.blocks[0].html,rich);assert.deepEqual(maths.board,board);
 assert.deepEqual(changeNotebookType(maths,'document','maths',20,'unused'),{type:'document'});
 assert.deepEqual(changeNotebookType(maths,'whiteboard','maths',20,'unused'),{type:'whiteboard'});
 assert.equal(changeNotebookType(note,'maths','document',11,'new-block'),null);
 assert.equal(changeNotebookType({...note,html:'<script>bad</script>'},'maths','document',10,'new-block'),null);
 assert.equal(changeNotebookType({...note,blocks:[{id:'old'}],legacyBlocksImported:true},'maths','document',10,'new-block'),null);
 assert.equal(changeNotebookType({...note,board:'damaged'},'maths','document',10,'new-block'),null);
});
test('type mutation uses the verified notebook command and requires confirmation and revision',()=>{
 const snapshot={subjects:[{id:'m'}],subjectNotes:[note]};
 const command={kind:'change-type',subjectId:'m',id:'n',target:'whiteboard',expectedType:'document',expectedUpdatedAt:10,confirmed:true};
 const saved=applyNoteCommand(snapshot,command,20).snapshot.subjectNotes[0];
 assert.equal(saved.type,'whiteboard');assert.equal(saved.blocks[0].html,rich);
 assert.deepEqual(saved.future,note.future);assert.deepEqual(saved.board,board);
 assert.equal(saved.marginHtml,note.marginHtml);assert.equal(saved.updatedAt,20);
 assert.ok(applyNoteCommand(snapshot,{...command,confirmed:false},20).error);
 assert.ok(applyNoteCommand({...snapshot,subjectNotes:[saved]},command,30).error);
});
