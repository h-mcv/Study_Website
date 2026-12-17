import test from 'node:test';
import assert from 'node:assert/strict';
import {economicsLayout,economicsCover,economicsSectionBar,economicsFooter,economicsQuestionIds,ownsEconomicsLayout} from '../preview/src/features/papers/economics-exam-template.ts';
const source={cycle:'lc',subjectName:'Economics',level:'higher',year:2025,language:'English'};
test('only the profiled Economics HL written format receives the fixed template',()=>{
 assert.ok(ownsEconomicsLayout(source));
 assert.ok(ownsEconomicsLayout({...source,language:'english-version'}));
 for(const changes of [{year:2023},{year:2027},{level:'ordinary'},{language:'Irish'},{subjectName:'Business'}])assert.equal(ownsEconomicsLayout({...source,...changes}),false);
});
test('cover and section bars have fixed labels and all objects fit the measured A4 page',()=>{
 for(const scheme of [false,true]){
  const page=economicsCover(scheme);
  assert.equal(page.width,economicsLayout.width);assert.equal(page.height,economicsLayout.height);
  assert.ok(page.blocks.some(b=>b.type==='text'&&b.text==='400 marks'));
  assert.ok(page.blocks.some(b=>b.type==='text'&&b.text==='Leaving Certificate AI Paper'));
  const all=[...page.blocks,...economicsSectionBar('A',56.5),...economicsSectionBar('B',56.5),...economicsFooter(2,scheme)];
  for(const b of all)assert.ok(b.x>=0&&b.y>=0&&b.x+b.width<=page.width+.01&&b.y+b.height<=page.height+.01,JSON.stringify(b));
 }
 assert.ok(economicsSectionBar('B',56.5).some(b=>b.type==='text'&&b.text==='300 marks'));
});
test('missing, duplicate, reordered and extra questions cannot satisfy the fixed contract',()=>{
 const ids=Array.from({length:16},(_,i)=>i+1);
 assert.ok(economicsQuestionIds(ids));
 for(const wrong of [ids.slice(0,15),[...ids,17],[...ids.slice(0,15),15],[2,1,...ids.slice(2)]])assert.equal(economicsQuestionIds(wrong),false);
});
