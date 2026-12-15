import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';
const base='/Study_Website/';
const root=path.resolve('dist-pages');
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');
  if(!url.pathname.startsWith(base)){res.writeHead(404).end();return;}
  let file=path.resolve(root,decodeURIComponent(url.pathname.slice(base.length)));
  if(file!==root&&!file.startsWith(root+path.sep))throw Error('Outside build');
  if((await stat(file)).isDirectory())file=path.join(file,'index.html');
  res.setHeader('content-type',mime[path.extname(file)]??'application/octet-stream');res.end(await readFile(file));
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch();
try{
 const page=await browser.newPage();
 const failures=[];
 page.on('pageerror',error=>console.error('Browser error:',error.message));
 page.on('response',response=>{if(response.url().startsWith(origin)&&response.status()>=400&&response.request().resourceType()!=='image')failures.push(response.url()+' '+response.status());});
 await page.goto(origin+base);
 await page.getByRole('link',{name:'Open StudyLC',exact:true}).first().click();
 assert.ok(page.url().startsWith(origin+base),'Primary homepage action must stay on GitHub Pages');
 await page.getByRole('link',{name:'University Tools',exact:true}).click();
 const explorer=page.getByRole('region',{name:'University Tools',exact:true});
 await explorer.getByRole('link',{name:'Course Explorer',exact:true}).waitFor();
 assert.equal(await explorer.locator('.class-grid .class-tile').count(),12);
 await explorer.getByRole('link',{name:'Course Explorer',exact:true}).click();
 await explorer.getByLabel('Search courses',{exact:true}).fill('DN650');
 await explorer.getByRole('button',{name:'Commerce',exact:true}).click();
 await explorer.getByRole('heading',{name:'Entry requirements',exact:true}).waitFor();
 assert.equal(await explorer.locator('a[href^="https://"]').count(),0,'Course profile must not show source links');
 assert.equal(new URL(page.url()).pathname,base+'university-tools');
 assert.equal(new URL(page.url()).searchParams.get('course'),'DN650');
 await page.reload();
 await explorer.getByRole('heading',{name:'Entry requirements',exact:true}).waitFor();
 await explorer.getByRole('button',{name:'Lower points ↓',exact:true}).click();
 await explorer.getByRole('button',{name:/Read comparison:.*Business.*Commerce|Read comparison:.*Commerce.*Business/i}).first().click();
 await explorer.getByRole('heading',{name:'Key differences',exact:true}).waitFor();
 assert.equal(await explorer.locator('a[href^="https://"]').count(),0,'Written comparison must not show source links');
 await explorer.getByRole('button',{name:'← Back to course',exact:true}).click();
 await explorer.getByRole('heading',{name:'Entry requirements',exact:true}).waitFor();
 await explorer.getByRole('link',{name:'University Tools',exact:true}).click();
 await explorer.getByRole('link',{name:'Target grades',exact:true}).click();
 await explorer.getByLabel('Target CAO points',{exact:true}).fill('550');
 await explorer.getByRole('button',{name:'Find grade combinations',exact:true}).click();
 await explorer.getByText('550 points',{exact:true}).waitFor();
 assert.ok(page.url().startsWith(origin+base));
 await page.goto(origin+base+'tools/');
 await page.getByRole('region',{name:'Study tool directory',exact:true}).waitFor();
 const links=await page.locator('a[href^="/"]').evaluateAll(anchors=>anchors.map(a=>a.getAttribute('href')).filter(h=>h&&!h.startsWith('/Study_Website/')&&!h.startsWith('//')));
 assert.deepEqual(links,[]);
 await page.goto(origin+base+'university-tools/?course=DN650');
 await explorer.getByRole('heading',{name:'Entry requirements',exact:true}).waitFor();
 await page.goto(origin+base+'university-tools/?course=TR018');
 await explorer.getByRole('heading',{name:'Detailed course research',exact:true}).waitFor();
 await explorer.getByRole('heading',{name:'Modules and curriculum',exact:true}).waitFor();
 await explorer.getByText('Foundations of Law I',{exact:true}).first().waitFor();
 assert.equal(await explorer.locator('a[href^="https://"]').count(),0);
 assert.deepEqual(failures,[]);
 console.log('Verified GitHub Pages guest navigation, course details, query refresh and prefixed assets.');
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
