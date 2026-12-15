import test from 'node:test';
import assert from 'node:assert/strict';
import {hitNoteShape,noteShapeBounds} from '../preview/src/features/classes/note-board.ts';
import {applyNoteCommand,plainNoteHtml,plainNoteText} from '../preview/src/features/classes/note-commands.ts';
const base={subjects:[{id:'m'},{id:'other'}],subjectNoteSections:[{id:'s',subjectId:'m',name:'General',order:0},{id:'x',subjectId:'other',name:'Other'}],subjectNotes:[{id:'rich',subjectId:'m',sectionId:'s',type:'document',title:'Rich',html:'<p><b>Important</b></p>',marginHtml:'keep',board:{shapes:[{id:'a'}]}}]};
test('plain text round-trips safely without flattening rich documents',()=>{
 const text='a < b & "quote" \'\n\nnext';
 assert.equal(plainNoteText(plainNoteHtml(text)),text);
 assert.equal(plainNoteText('<p><b>Important</b></p>'),null);
 assert.equal(plainNoteText('<img src=x onerror=alert(1)>'),null);
 assert.equal(plainNoteText('<p>&lt;script&gt;</p>'),'<script>');
 assert.equal(plainNoteText(''), '');
});
test('notebook commands retain legacy record shapes and metadata',()=>{
 const add=applyNoteCommand(base,{kind:'add-section',subjectId:'m',name:'Algebra'},100).snapshot;
 const id=add.subjectNoteSections.at(-1).id;
 assert.equal(add.subjectNoteSections.at(-1).order,1);
 const made=applyNoteCommand(add,{kind:'add-note',subjectId:'m',sectionId:id,title:'Notes',text:'Equation'},200).snapshot;
 const note=made.subjectNotes.at(-1);
 assert.equal(note.html,'<p>Equation</p>');assert.equal(note.createdAt,200);assert.deepEqual(note.board,{shapes:[]});
 const edited=applyNoteCommand(made,{kind:'edit-text',subjectId:'m',id:note.id,text:'Updated'},300).snapshot;
 assert.equal(edited.subjectNotes.at(-1).id,note.id);
 assert.equal(edited.subjectNotes.at(-1).html,'<p>Updated</p>');
 assert.deepEqual(edited.subjectNotes[0],base.subjectNotes[0]);
 const moved=applyNoteCommand(edited,{kind:'organise-note',subjectId:'m',id:'rich',title:'Renamed',sectionId:id},400).snapshot;
 assert.deepEqual(moved.subjectNotes[0],{...base.subjectNotes[0],title:'Renamed',sectionId:id,updatedAt:400});
 assert.ok(applyNoteCommand(base,{kind:'edit-text',subjectId:'m',id:'rich',text:'flatten'},500).error);
 assert.ok(applyNoteCommand(base,{kind:'organise-note',subjectId:'m',id:'rich',title:'Move',sectionId:'x'},500).error);
 assert.ok(applyNoteCommand({...base,subjectNotes:[...base.subjectNotes,base.subjectNotes[0]]},{kind:'edit-text',subjectId:'m',id:'rich',text:'x'},500).error);
 assert.equal(base.subjectNotes[0].title,'Rich');
});

test('rich document and margin edits preserve metadata and reject unsupported or stale HTML',()=>{
 const snapshot={...base,subjectNotes:[{...base.subjectNotes[0],marginHtml:'<p>Margin</p>'}]};
 const expectedHtml=snapshot.subjectNotes[0].html;
 const command={kind:'edit-rich',subjectId:'m',id:'rich',expectedHtml,html:'<h2>Topic</h2><p><strong>Important</strong> x<sup>2</sup></p><ul><li>Practice</li></ul>'};
 const changed=applyNoteCommand(snapshot,command,600).snapshot;
 assert.equal(changed.subjectNotes[0].html,command.html);
 assert.deepEqual(changed.subjectNotes[0].board,snapshot.subjectNotes[0].board);
 assert.equal(changed.subjectNotes[0].marginHtml,'<p>Margin</p>');
 assert.ok(applyNoteCommand(changed,command,601).error);
 for(const html of ['<script>alert(1)</script>','<img src=x onerror=alert(1)>','<svg><script>alert(1)</script></svg>','<p onclick="alert(1)">x</p>','<p><b>x</p></b>','<math-field>x</math-field>','<a href="https://example.com">x</a>','<span style="color:invalid-colour">x</span>']){
  assert.ok(applyNoteCommand(snapshot,{...command,html},602).error,html);
  assert.ok(applyNoteCommand({...snapshot,subjectNotes:[{...snapshot.subjectNotes[0],html}]},{...command,expectedHtml:html},603).error,html);
 }
 const layout=applyNoteCommand(changed,{kind:'page-layout',subjectId:'m',id:'rich',pageStyle:'lined',marginEnabled:true},700).snapshot;
 assert.equal(layout.subjectNotes[0].pageStyle,'lined');
 assert.equal(layout.subjectNotes[0].marginEnabled,true);
 const margin=applyNoteCommand(layout,{kind:'edit-margin',subjectId:'m',id:'rich',expectedHtml:'<p>Margin</p>',html:'<p><em>Key point</em></p>'},800).snapshot;
 assert.equal(margin.subjectNotes[0].marginHtml,'<p><em>Key point</em></p>');
 assert.equal(margin.subjectNotes[0].html,command.html);
 assert.deepEqual(snapshot.subjectNotes[0],{...base.subjectNotes[0],marginHtml:'<p>Margin</p>'});
});

test('native maths and whiteboard pages retain the original coordinate system and only append approved shapes',()=>{
 const made=applyNoteCommand(base,{kind:'add-board',subjectId:'m',sectionId:'s',title:'Maths notes',noteType:'maths'},900).snapshot;
 const board=made.subjectNotes.at(-1);
 assert.equal(board.type,'maths');assert.equal(board.canvasVersion,2);
 assert.deepEqual(board.board,{shapes:[],canvasWidth:2200,canvasHeight:1600});
 const line={id:'line1',t:'line',x1:100,y1:200,x2:2000,y2:1400,color:'#2356a8',sw:4};
 const command={kind:'append-board',subjectId:'m',id:board.id,expectedCount:0,additions:[line]};
 const added=applyNoteCommand(made,command,901).snapshot;
 assert.deepEqual(added.subjectNotes.at(-1).board,{...board.board,shapes:[line]});
 assert.deepEqual(added.subjectNotes[0],base.subjectNotes[0]);
 assert.ok(applyNoteCommand(added,command,902).error);
 assert.ok(applyNoteCommand(added,{...command,expectedCount:1},903).error);
 assert.ok(applyNoteCommand(made,{...command,additions:[{...line,color:'url(x)'}]},904).error);
 assert.ok(applyNoteCommand(made,{...command,additions:[{id:'image1',t:'image',src:'https://example.com/image.jpg',x:10,y:10,w:20,h:20}]},905).error);
 assert.ok(applyNoteCommand({...made,subjectNotes:[...made.subjectNotes.slice(0,-1),{...board,ink:[{points:[[10,10],[20,20]]}]}]},command,906).error);
 assert.deepEqual(made.subjectNotes.at(-1).board.shapes,[]);
});

test('rich legacy tables, inline raster images and bounded formatting round-trip without rewriting',()=>{
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=';
 const html='<div style="text-align: center;"><font face="Arial" size="4" color="#202235">Title</font></div><table><tbody><tr><td colspan="2">Cell</td></tr></tbody></table><p><img src="'+png+'" alt="Pasted image" style="max-width:100%;height:auto"></p><span style="background-color: rgb(255, 242, 168);">Highlight</span>';
 const command={kind:'edit-rich',subjectId:'m',id:'rich',expectedHtml:base.subjectNotes[0].html,html};
 const changed=applyNoteCommand(base,command,1000).snapshot;
 assert.equal(changed.subjectNotes[0].html,html);
 assert.deepEqual(changed.subjectNotes[0].board,base.subjectNotes[0].board);
 for(const invalid of ['<img src="https://example.com/a.png">','<img src="data:image/svg+xml;base64,PHN2Zz4=">','<img src="'+png+'" onerror="alert(1)">','<img alt="missing src">','<img src="'+png+'" src="'+png+'">','<p style="background-image:url(https://example.com)">x</p>','<font face="unknown">x</font>','<td colspan="1000000">x</td>','<span style="color:rgb(999,0,0)">x</span>','<span style="color:#ffffff;position:fixed">x</span>']){
  assert.ok(applyNoteCommand(base,{...command,html:invalid},1001).error,invalid);
 }
});

test('drawing revisions move, relabel and reorder only identified elements and retain unknown shapes',()=>{
 const line={id:'line',t:'curve',x1:20,y1:30,x2:50,y2:60,cx:25,cy:40,color:'#2356a8',sw:4,extra:{keep:true}};
 const label={id:'label',t:'text',x:10,y:15,text:'Before',color:'#2356a8',fs:20,unknown:'metadata'};
 const unknown={id:'unknown',t:'future',data:[1,2]};
 const pen={id:'pen',t:'pen',pts:[[10,20,.5],[12,24,.7]],color:'#2356a8',sw:3};
 const board={shapes:[line,label,unknown,pen],canvasWidth:2200,canvasHeight:1600,custom:'keep'};
 const note={...base.subjectNotes[0],type:'maths',board,gridSize:28};
 const snapshot={...base,subjectNotes:[note]};
 const command={kind:'revise-board',subjectId:'m',id:'rich',expectedBoard:board,actions:[{kind:'move',id:'line',dx:10,dy:-5},{kind:'text',id:'label',text:'After'},{kind:'layer',id:'label',direction:'backward'},{kind:'move',id:'pen',dx:2,dy:3}]};
 const result=applyNoteCommand(snapshot,command,1100).snapshot.subjectNotes[0];
 assert.deepEqual(result.board,{...board,shapes:[{...label,text:'After'},{...line,x1:30,y1:25,x2:60,y2:55,cx:35,cy:35},unknown,{...pen,pts:[[12,23,.5],[14,27,.7]]}]});
 assert.deepEqual(snapshot.subjectNotes[0],note);
 assert.ok(applyNoteCommand({...snapshot,subjectNotes:[result]},command,1101).error);
 assert.ok(applyNoteCommand(snapshot,{...command,actions:[{kind:'remove',id:'unknown'}]},1102).error);
 assert.ok(applyNoteCommand(snapshot,{...command,actions:[{kind:'move',id:'pen',dx:Infinity,dy:0}]},1103).error);
 assert.ok(applyNoteCommand({...snapshot,subjectNotes:[{...note,ink:[{points:[[1,2]]}]}]},command,1104).error);
 const removed=applyNoteCommand(snapshot,{...command,actions:[{kind:'remove',id:'label'}]},1105).snapshot.subjectNotes[0];
 assert.deepEqual(removed.board.shapes,[line,unknown,pen]);
 const grid=applyNoteCommand(snapshot,{kind:'maths-grid',subjectId:'m',id:'rich',gridSize:40},1106).snapshot.subjectNotes[0];
 assert.equal(grid.gridSize,40);assert.deepEqual(grid.board,board);
 assert.ok(applyNoteCommand(snapshot,{kind:'maths-grid',subjectId:'m',id:'rich',gridSize:29},1107).error);
});

test('confirmed notebook deletion preserves unrelated records and section deletion moves all content intact',()=>{
 const snapshot={...base,subjectNoteSections:[...base.subjectNoteSections,{id:'s2',subjectId:'m',name:'Destination'}],subjectNotes:[{...base.subjectNotes[0],updatedAt:100,custom:{keep:true}},{id:'other-note',subjectId:'other',sectionId:'x',html:'original'}]};
 const remove={kind:'remove-note',subjectId:'m',id:'rich',expectedTitle:'Rich',expectedSectionId:'s',expectedUpdatedAt:100,confirmed:true};
 assert.ok(applyNoteCommand(snapshot,{...remove,confirmed:false},200).error);
 assert.ok(applyNoteCommand(snapshot,{...remove,expectedUpdatedAt:99},200).error);
 assert.ok(applyNoteCommand(snapshot,{...remove,subjectId:'other'},200).error);
 assert.deepEqual(applyNoteCommand(snapshot,remove,200).snapshot.subjectNotes,[snapshot.subjectNotes[1]]);
 const section={kind:'remove-section',subjectId:'m',id:'s',expectedName:'General',targetId:'s2',confirmed:true};
 const moved=applyNoteCommand(snapshot,section,300).snapshot;
 assert.deepEqual(moved.subjectNotes,[{...snapshot.subjectNotes[0],sectionId:'s2',updatedAt:300},snapshot.subjectNotes[1]]);
 assert.deepEqual(moved.subjectNoteSections,snapshot.subjectNoteSections.slice(1));
 assert.ok(applyNoteCommand(snapshot,{...section,targetId:'x'},300).error);
 assert.ok(applyNoteCommand(snapshot,{...section,confirmed:false},300).error);
 assert.ok(applyNoteCommand({...snapshot,subjectNotes:[...snapshot.subjectNotes,{id:'bad',subjectId:'other',sectionId:'s'}]},section,300).error);
 assert.equal(snapshot.subjectNotes[0].sectionId,'s');
});

test('native notebook shape creation, resizing and styling preserve the legacy board schema',()=>{
 const board={shapes:[{id:'unknown',t:'future',custom:{keep:true}}],canvasWidth:2200,canvasHeight:1600};
 const snapshot={...base,subjectNotes:[{...base.subjectNotes[0],type:'maths',board}]};
 const add={kind:'add-shape',id:'rect1',shape:'rect',x:100,y:100,width:200,height:120,color:'#123456',stroke:4,arrow:false};
 const command={kind:'revise-board',subjectId:'m',id:'rich',expectedBoard:board,actions:[add,{kind:'resize',id:'rect1',width:300,height:180},{kind:'style',id:'rect1',color:'#abcdef',stroke:8,dash:'dotted'}]};
 const next=applyNoteCommand(snapshot,command,400).snapshot.subjectNotes[0].board;
 assert.deepEqual(next.shapes,[board.shapes[0],{id:'rect1',t:'rect',x:100,y:100,w:300,h:180,color:'#abcdef',sw:8,fill:0,text:'',fs:24,dash:'dotted'}]);
 assert.deepEqual(board.shapes,[{id:'unknown',t:'future',custom:{keep:true}}]);
 for(const invalid of [{...add,width:4000},{...add,id:'unknown'},{...add,color:'url(x)'},{...add,shape:'unsupported'},{...add,x:2100}]){
  assert.ok(applyNoteCommand(snapshot,{...command,actions:[invalid]},400).error);
 }
 const arrow=applyNoteCommand(snapshot,{...command,actions:[{...add,shape:'curve',arrow:true}]},400).snapshot.subjectNotes[0].board.shapes[1];
 assert.deepEqual(arrow,{id:'rect1',t:'curve',x1:100,y1:100,x2:300,y2:220,color:'#123456',sw:4,h2:true,cx:200,cy:100});
});

test('equations and safe external links round-trip in the original document representation',()=>{
 const html='<p>Area <math-field virtual-keyboard-mode="manual" value="\\frac{1}{2}bh"></math-field> <a href="https://example.com/a?x=1&amp;y=2" target="_blank" rel="noopener noreferrer">Source</a></p>';
 const command={kind:'edit-rich',subjectId:'m',id:'rich',expectedHtml:base.subjectNotes[0].html,html};
 assert.equal(applyNoteCommand(base,command,1200).snapshot.subjectNotes[0].html,html);
 for(const invalid of ['<math-field value="x" oninput="alert(1)"></math-field>','<math-field value="x"><img src="x"></math-field>','<math-field value=""></math-field>','<a href="javascript:alert(1)" rel="noopener noreferrer">Click</a>','<a href="https://user:pass@example.com" rel="noopener noreferrer">Click</a>','<a href="https://example.com" rel="opener">Click</a>','<a href="https://example.com" target="untrusted" rel="noopener noreferrer">Click</a>']){
  assert.ok(applyNoteCommand(base,{...command,html:invalid},1201).error,invalid);
 }
});

test('original equation style and image dimensions remain valid without allowing arbitrary CSS',()=>{
 const math='<math-field virtual-keyboard-mode="manual" style="padding:3px 6px;border:1px solid #cfd5e5" value="x^2"></math-field>';
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=';
 const html='<p>'+math+'<img src="'+png+'" loading="lazy" width="100" height="100" style="max-width:100%"></p>';
 const command={kind:'edit-rich',subjectId:'m',id:'rich',expectedHtml:base.subjectNotes[0].html,html};
 assert.equal(applyNoteCommand(base,command,1300).snapshot.subjectNotes[0].html,html);
 assert.ok(applyNoteCommand(base,{...command,html:math.replace('padding:3px 6px','background-image:url(https://example.com/a)')},1301).error);
});

test('drawing hit testing selects the topmost unique known element and uses actual stroke distance',()=>{
 const box={id:'box',t:'rect',x:10,y:10,w:100,h:100,color:'#123456',sw:4};
 const line={id:'line',t:'line',x1:0,y1:0,x2:200,y2:200,color:'#123456',sw:4};
 const board={shapes:[box,line,{id:'unknown',t:'future'}],canvasWidth:1000,canvasHeight:640};
 assert.equal(hitNoteShape(board,[50,50],5),'line');
 assert.equal(hitNoteShape(board,[20,90],5),'box');
 assert.equal(hitNoteShape(board,[150,50],5),null);
 assert.equal(hitNoteShape({...board,shapes:[box,line,line]},[50,50],5),'box');
 assert.deepEqual(noteShapeBounds(box),{x:10,y:10,width:100,height:100});
 assert.equal(noteShapeBounds({id:'unknown',t:'future'}),null);
 const snapshot={...base,subjectNotes:[{...base.subjectNotes[0],type:'maths',board}]};
 const command={kind:'revise-board',subjectId:'m',id:'rich',expectedBoard:board,actions:[{kind:'fill',id:'box',fill:2},{kind:'arrows',id:'line',start:true,end:false}]};
 assert.deepEqual(applyNoteCommand(snapshot,command,1400).snapshot.subjectNotes[0].board.shapes,[{...box,fill:2},{...line,h1:true,h2:false},board.shapes[2]]);
 assert.ok(applyNoteCommand(snapshot,{...command,actions:[{kind:'fill',id:'line',fill:2}]},1401).error);
});

test('legacy canvas recovery is explicit, atomic and retains the original ink, blocks and metadata',()=>{
 const board={shapes:[{id:'old-line',t:'line',x1:10,y1:20,x2:100,y2:200,color:'#202235',sw:3,extra:true}],canvasWidth:1000,canvasHeight:640,custom:'keep'};
 const ink=[{points:[[20,30,.5],[40,50,.8]],color:'#123456',width:4,future:'retain'}];
 const blocks=[{id:'block',x:100,y:120,html:'<p>First line</p><p>Second line</p>',custom:'retain'}];
 const note={...base.subjectNotes[0],type:'maths',board,ink,blocks,updatedAt:100};
 const snapshot={...base,subjectNotes:[note]};
 const command={kind:'recover-canvas',subjectId:'m',id:'rich',expectedBoard:board,expectedUpdatedAt:100,confirmed:true};
 const result=applyNoteCommand(snapshot,command,1500).snapshot.subjectNotes[0];
 assert.equal(result.legacyInkImported,true);assert.equal(result.legacyBlocksImported,true);assert.equal(result.canvasVersion,2);
 assert.deepEqual(result.ink,ink);assert.deepEqual(result.blocks,blocks);assert.equal(result.board.custom,'keep');
 assert.equal(result.board.canvasWidth,2200);assert.equal(result.board.canvasHeight,1600);
 assert.deepEqual(result.board.shapes[0],{...board.shapes[0],x1:22,y1:50,x2:220.00000000000003,y2:500});
 assert.deepEqual(result.board.shapes[1],{id:'legacy-ink-0',t:'pen',pts:ink[0].points,color:'#123456',sw:4,dash:'solid'});
 assert.equal(result.board.shapes[2].text,'First line\nSecond line');
 assert.ok(applyNoteCommand({...snapshot,subjectNotes:[result]},{...command,expectedBoard:result.board,expectedUpdatedAt:1500},1501).error);
 assert.ok(applyNoteCommand(snapshot,{...command,confirmed:false},1501).error);
 assert.ok(applyNoteCommand(snapshot,{...command,expectedUpdatedAt:99},1501).error);
 const damaged={...note,blocks:[{html:'<p><b>Rich content</b></p>'}]};
 assert.ok(applyNoteCommand({...snapshot,subjectNotes:[damaged]},command,1501).error);
 assert.deepEqual(snapshot.subjectNotes[0],note);
});

test('legacy formatting supports bounded border, padding, colour and font variants without arbitrary CSS',()=>{
 const html='<p style="font-family:Arial, sans-serif;color:rgb(10, 20, 30);margin:0 12px;text-decoration:underline line-through"><span style="color:red">Text</span></p><table style="width:100%;border:1px solid #aaa"><tbody><tr><td style="padding:4px 8px;background-color:rgba(10, 20, 30, 0.4)">Cell</td></tr></tbody></table>';
 const command={kind:'edit-rich',subjectId:'m',id:'rich',expectedHtml:base.subjectNotes[0].html,html};
 assert.equal(applyNoteCommand(base,command,1600).snapshot.subjectNotes[0].html,html);
 for(const bad of ['width:20000px','padding:1000px','background-color:rgba(999,0,0,1)','border:1px solid url(https://example.test)','margin:-200px','font-family:custom','width:calc(100%)']){
  assert.ok(applyNoteCommand(base,{...command,html:'<p style="'+bad+'">Bad</p>'},1601).error,bad);
 }
});
test('recover image-only raster blocks with their original data and never fetch remote images',()=>{
 const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=';
 const board={shapes:[],canvasWidth:2200,canvasHeight:1600};
 const blocks=[{id:'image',x:50,y:80,html:'<p><img src="'+png+'" width="200" height="100" loading="lazy" style="max-width:100%;height:auto"></p>',future:true}];
 const note={...base.subjectNotes[0],type:'maths',board,blocks,updatedAt:10};
 const snapshot={...base,subjectNotes:[note]},command={kind:'recover-canvas',subjectId:'m',id:'rich',expectedBoard:board,expectedUpdatedAt:10,confirmed:true};
 const saved=applyNoteCommand(snapshot,command,1600).snapshot.subjectNotes[0];
 assert.deepEqual(saved.blocks,blocks);
 assert.deepEqual(saved.board.shapes,[{id:'legacy-block-image-0-0',t:'image',src:png,x:50,y:80,w:200,h:100,color:'#ffffff',fill:0}]);
 assert.ok(applyNoteCommand({...snapshot,subjectNotes:[{...note,blocks:[{html:'<p><img src="https://example.test/photo.png"></p>'}]}]},command,1600).error);
 assert.ok(applyNoteCommand({...snapshot,subjectNotes:[{...note,blocks:[{html:'<p>Formatted text <img src="'+png+'"></p>'}]}]},command,1600).error);
});

test('native notebook drafts reject changed text, board, layout, grid, titles and section names',()=>{
 const snapshot={...base,subjectNotes:[{...base.subjectNotes[0],html:'<p>Newer plain text</p>',pageStyle:'lined',marginEnabled:true}]};
 const command={kind:'edit-text',subjectId:'m',id:'rich',text:'My draft',expectedHtml:'<p>Older plain text</p>'};
 assert.ok(applyNoteCommand(snapshot,command,1000).error);
 assert.equal(applyNoteCommand(snapshot,{...command,expectedHtml:snapshot.subjectNotes[0].html},1000).snapshot.subjectNotes[0].html,'<p>My draft</p>');
 assert.ok(applyNoteCommand(snapshot,{kind:'page-layout',subjectId:'m',id:'rich',pageStyle:'blank',marginEnabled:false,expectedPageStyle:'blank',expectedMarginEnabled:true},1000).error);
 assert.ok(applyNoteCommand(snapshot,{kind:'organise-note',subjectId:'m',id:'rich',title:'Mine',sectionId:'s',expectedTitle:'Older',expectedSectionId:'s'},1000).error);
 assert.ok(applyNoteCommand(snapshot,{kind:'rename-section',subjectId:'m',id:'s',name:'Mine',expectedName:'Older'},1000).error);
 const line={id:'line',t:'line',x1:20,y1:30,x2:100,y2:200,color:'#202235',sw:3};
 const board={shapes:[line],canvasWidth:1000,canvasHeight:640};
 const drawing={...snapshot,subjectNotes:[{...snapshot.subjectNotes[0],type:'maths',board,gridSize:40}]};
 assert.ok(applyNoteCommand(drawing,{kind:'append-board',subjectId:'m',id:'rich',expectedCount:1,expectedBoard:{...board,shapes:[{...line,x1:50}]},additions:[{...line,id:'new'}]},1000).error);
 assert.ok(applyNoteCommand(drawing,{kind:'maths-grid',subjectId:'m',id:'rich',gridSize:18,expectedGridSize:28},1000).error);
});

test('notebook creation picks one stable note id and creates a default section only for a new subject',()=>{
 const empty={...base,subjectNoteSections:[],subjectNotes:[]};
 const command={kind:'add-note',subjectId:'m',sectionId:'general-id',defaultSectionId:'general-id',id:'note-id',title:'Untitled document',text:''};
 const created=applyNoteCommand(empty,command,100).snapshot;
 assert.deepEqual(created.subjectNoteSections,[{id:'general-id',subjectId:'m',name:'General',createdAt:100,order:0}]);
 assert.equal(created.subjectNotes[0].id,'note-id');
 assert.equal(created.subjectNotes[0].sectionId,'general-id');
 assert.ok(applyNoteCommand(created,command,100).error);
 assert.ok(applyNoteCommand(base,command,100).error);
 assert.ok(applyNoteCommand(empty,{...command,id:'invalid id'},100).error);
});

test('one notebook autosave validates and applies title, text, margin and layout together',()=>{
 const command={kind:'edit-page',subjectId:'m',id:'rich',changes:{
  title:{expected:'Rich',value:'Revised'},
  html:{expected:base.subjectNotes[0].html,value:'<p>New rich text</p>'},
  pageStyle:{expected:'blank',value:'lined'},
  marginEnabled:{expected:false,value:true},
  marginHtml:{expected:'keep',value:'<b>Margin</b>'},
 }};
 const updated=applyNoteCommand(base,command,900).snapshot.subjectNotes[0];
 assert.deepEqual(updated,{...base.subjectNotes[0],title:'Revised',html:'<p>New rich text</p>',pageStyle:'lined',marginEnabled:true,marginHtml:'<b>Margin</b>',updatedAt:900});
 const stale={...base,subjectNotes:[{...base.subjectNotes[0],marginHtml:'Newer margin'}]};
 const unsafe={...command,changes:{...command.changes,html:{...command.changes.html,value:'<p onclick="alert(1)">No</p>'}}};
 assert.ok(applyNoteCommand(stale,command,900).error);
 assert.ok(applyNoteCommand(base,unsafe,900).error);
 assert.deepEqual(base.subjectNotes[0].board,updated.board);
});

test('canvas actions draw original shapes and history preserves opaque saved layers',()=>{
 const old={canvasWidth:1000,canvasHeight:640,shapes:[{id:'opaque',t:'future',value:'retain'},{id:'r',t:'rect',x:10,y:15,w:40,h:50,color:'#202235',future:'retain'}]};
 const fixture={...base,subjectNotes:[{...base.subjectNotes[0],type:'maths',board:old}]};
 const command={kind:'revise-board',subjectId:'m',id:'rich',expectedBoard:old,actions:[
  {kind:'place',id:'arrow',shape:{t:'line',x1:80,y1:130,x2:10,y2:40,color:'#2563eb',sw:3,dash:'solid',h1:false,h2:true}},
  {kind:'move',id:'r',dx:20,dy:40},
 ]};
 const changed=applyNoteCommand(fixture,command,900).snapshot;
 const next=changed.subjectNotes[0].board;
 assert.equal(next.shapes[1].future,'retain');
 assert.equal(next.shapes[2].x2,10);
 assert.deepEqual(next.shapes[0],old.shapes[0]);
 const restore={kind:'restore-board',subjectId:'m',id:'rich',expectedBoard:next,shapes:old.shapes};
 assert.deepEqual(applyNoteCommand(changed,restore,901).snapshot.subjectNotes[0].board,old);
 assert.ok(applyNoteCommand(changed,{...restore,shapes:old.shapes.slice(1)},901).error);
 assert.ok(applyNoteCommand(changed,{...restore,shapes:[old.shapes[0],{...old.shapes[1],future:'different'}]},901).error);
 assert.ok(applyNoteCommand(fixture,restore,901).error);
});
