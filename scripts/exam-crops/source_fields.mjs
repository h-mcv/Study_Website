// node source_fields.mjs archive-root crop-plan.json source-fields.json
// Scan each distinct original page once with the website's pinned renderer.
import {chromium} from 'playwright';
import {stripTypeScriptTypes} from 'node:module';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
const [root,plan,out]=process.argv.slice(2);
const papers=JSON.parse(await readFile(plan,'utf8'));
const src=new URL('../../preview/src/features/papers/',import.meta.url);
const renderer=await readFile(new URL('pdf-renderer.ts',src),'utf8');
const [moduleUrl,workerUrl]=['pdfModuleUrl','pdfWorkerUrl'].map(k=>renderer.match(new RegExp(k+"='([^']+)'"))[1]);
const browser=await chromium.launch();
const result={};
try{
 const tab=await browser.newPage();
 const base='http://localhost/';
 const scripts=new Map();
 for(const name of ['reviewed-fields.ts','scan-source-page.ts','paper-raster-fields.ts','paper-field-geometry.ts']){
  scripts.set(base+name,stripTypeScriptTypes(await readFile(new URL(name,src),'utf8')));
 }
 let path;
 await tab.route(base+'**',route=>{
  const url=route.request().url();
  if(url===base)return route.fulfill({contentType:'text/html',body:'<title>Scan</title>'});
  if(url===base+'paper.pdf')return route.fulfill({path,contentType:'application/pdf'});
  if(scripts.has(url))return route.fulfill({contentType:'text/javascript',body:scripts.get(url)});
  return route.abort();
 });
 await tab.goto(base);
 for(const [paper,pages] of Object.entries(papers)){
  if(!/^(lc|jc)\/[a-z0-9-]+\/\d{4}\/[a-z0-9-]+\.pdf$/.test(paper))throw Error(paper);
  path=join(root,paper);
  result[paper]=await tab.evaluate(async({moduleUrl,workerUrl,pages,paper})=>{
   const pdfjs=await import(moduleUrl);
   pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
   const {scanSourcePage}=await import('/scan-source-page.ts');
   const data=new Uint8Array(await (await fetch('/paper.pdf')).arrayBuffer());
   const task=pdfjs.getDocument({data,enableXfa:false,isEvalSupported:false,useWasm:false});
   const fields={};
   try{
    const pdf=await task.promise;
    for(const n of pages){
     const page=await pdf.getPage(n);
     fields[n]=await scanSourcePage(page,pdfjs.OPS,n,new AbortController().signal,paper);
     page.cleanup();
    }
   }finally{await task.destroy();}
   return fields;
  },{moduleUrl,workerUrl,pages,paper});
  console.log(Object.keys(result).length,paper);
 }
 await writeFile(out,JSON.stringify(result));
}finally{await browser.close();}
