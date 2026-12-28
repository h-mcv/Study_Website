import assert from 'node:assert/strict';
import {test} from 'node:test';
import {formatReference,bibliographyText} from '../preview/src/features/tools/referencing.ts';
const base={type:'book',author:'Murphy, A.',citationAuthor:'Murphy',year:'2024',title:'A study guide',publisher:'Example Press',url:'',accessed:'',volume:'',issue:'',pages:''};
test('references preserve supplied metadata and distinguish missing values',()=>{
  const book=formatReference(base);
  assert.equal(book.bibliography,'Murphy, A. (2024) A study guide. Example Press.');
  assert.equal(book.inText,'(Murphy, 2024)');
  assert.equal(formatReference({...base,author:'Joyce, James',citationAuthor:''}).inText,'(Joyce, 2024)');
  assert.equal(formatReference({...base,author:'Central Statistics Office',citationAuthor:''}).inText,'(Central Statistics Office, 2024)');
  const missing=formatReference({...base,author:'',citationAuthor:'',year:'',publisher:''});
  assert.equal(missing.bibliography,'A study guide (n.d.).');
  assert.equal(missing.inText,'(A study guide, n.d.)');
  const website=formatReference({...base,type:'website',url:'https://example.test/article',accessed:'2027-01-03'});
  assert.match(website.bibliography,/Available at: https:\/\/example\.test\/article \(Accessed:/);
  const journal=formatReference({...base,type:'journal',publisher:'Example Journal',volume:'12',issue:'2',pages:'1–8'});
  assert.match(journal.bibliography,/Example Journal, 12\(2\), pp\. 1–8\./);
  assert.match(formatReference({...base,type:'video',url:'https://example.test/video'}).bibliography,/\[Video\]/);
  for(const type of ['report','official'])assert.ok(formatReference({...base,type}).bibliography);
});
test('reject invalid source metadata rather than inventing details',()=>{
  for(const patch of [{title:''},{year:'unknown'},{type:'website'},{url:'javascript:alert(1)'},{url:'https://user:pass@example.test'},{url:'https://example.test',accessed:'2027-02-29'},{type:'journal',publisher:''},{type:'journal',issue:'2'}])assert.throws(()=>formatReference({...base,...patch}));
});
test('bibliography sorts source authors without mutating input',()=>{
  const first=formatReference(base),second=formatReference({...base,author:'Adams, B.',citationAuthor:'Adams'});
  const entries=[first,second];
  assert.ok(bibliographyText(entries).startsWith('Adams'));
  assert.equal(entries[0],first);
});
