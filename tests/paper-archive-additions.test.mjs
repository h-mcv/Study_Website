import test from 'node:test';
import assert from 'node:assert/strict';
import {readPaperCatalogue,suggestedScheme} from '../preview/src/features/papers/paper-catalogue.ts';

const row=(file,label,subjectName)=>({level:'lc',subjectId:'music',subjectName,year:2026,label,language:'english-version',file:'lc/music/2026/'+file,bytes:1});
const whole=row('sec-marking-schemes/LC067ALP000EV.pdf','Marking Scheme - Higher Level','Music');
const papers=[row('composing.pdf','Composing / Higher Level','Music'),row('listening.pdf','Listening / Higher Level','Music & More')];
const read=rows=>readPaperCatalogue(rows,'lc').documents;
const find=(docs,name)=>docs.find(d=>d.id.endsWith(name));

test('the whole-subject scheme still applies once a subject has a second booklet, but not to listening',()=>{
 const docs=read([whole,...papers]);
 assert.equal(suggestedScheme(find(docs,'composing.pdf'),docs)?.id,whole.file);
 assert.equal(suggestedScheme(find(docs,'listening.pdf'),docs),null);
});
test('another unnumbered scheme is not guessed between two booklets',()=>{
 const docs=read([{...whole,file:'lc/music/2026/marking-scheme-higher-level.pdf'},...papers]);
 assert.equal(suggestedScheme(find(docs,'composing.pdf'),docs),null);
});
test('a subject keeps one name when a later upload spells it differently',()=>{
 assert.deepEqual([...new Set(read([whole,...papers]).map(d=>d.subjectName))],['Music']);
});
