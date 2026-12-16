import test from 'node:test';
import assert from 'node:assert/strict';
import {bindPdfLifetime} from '../preview/src/features/papers/pdf-renderer.ts';
test('PDF.js document proxy without destroy is disposed through its loading task once',async()=>{
 let destroyed=0;const page={getTextContent:async()=>({items:[{str:'question'}]})};
 const proxy={numPages:1,getPage:async n=>{assert.equal(n,1);return page;}};
 const task={promise:Promise.resolve(proxy),destroy:async()=>{destroyed++;}};
 const pdf=bindPdfLifetime(task,proxy);
 assert.equal(pdf.numPages,1);assert.equal(await pdf.getPage(1),page);
 await Promise.all([pdf.destroy(),pdf.destroy()]);await pdf.destroy();
 assert.equal(destroyed,1);
});
