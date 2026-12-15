import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {build} from 'vite';
const [bundle]=await build({configFile:false,logLevel:'error',define:{'process.env.NODE_ENV':JSON.stringify('production'),__STUDY_SITE_VARIANT__:JSON.stringify('lc'),__STUDY_DESIGN_PREVIEW__:'false',__STUDY_RELEASE_BUILD__:'false'},build:{write:false,lib:{entry:fileURLToPath(new URL('./fixtures/guest-fallbacks.tsx',import.meta.url)),formats:['es']}}});
// The Maths Helper now lazy-loads its equation editor. A library build may
// contain shared and dynamic chunks before the actual fixture entry.
const entry=bundle.output.find(asset=>asset.type==='chunk'&&asset.isEntry);assert.ok(entry);
const outputs=new Map(bundle.output.map(asset=>['/'+asset.fileName,asset]));
const html='<!doctype html><html><body><div id="root"></div><script type="module" src="/'+entry.fileName+'"></script></body></html>';
const browser=await chromium.launch();
try{
 const page=await browser.newPage({serviceWorkers:'block'});page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',error=>{errors.push(String(error));console.error('Guest fixture page error:',String(error));});
 const hosts=['https://studylc.vercel.app','https://studyjc.vercel.app','https://isolated-preview.example.test'];
 // Intercept every request; none of these host names are accessed over the network.
 await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(!hosts.includes(url.origin))return route.abort();
  if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:html});
  const asset=outputs.get(url.pathname);
  if(asset?.type==='chunk')return route.fulfill({contentType:'application/javascript',body:asset.code});
  if(asset?.type==='asset')return route.fulfill({contentType:url.pathname.endsWith('.css')?'text/css':'application/octet-stream',body:typeof asset.source==='string'?asset.source:Buffer.from(asset.source)});
  return route.abort();
 });
 for(const variant of ['lc','jc']){
  const canonical=hosts[variant==='lc'?0:1];
  await page.goto(canonical+'/?variant='+variant);
  await page.getByText('Sign in to your study account to browse shared decks',{exact:false}).waitFor();
  await page.getByText('Sign in to your study account to view and spend your saved study coins',{exact:false}).waitFor();
  await page.getByText('Connect to the study account service to browse approved ideas',{exact:false}).waitFor();
  assert.equal(await page.getByText('AI requests require a verified study account',{exact:false}).count(),2);
  assert.equal(await page.getByRole('link',{name:/open (the )?original/i}).count(),0);
  await page.goto(hosts[2]+'/?variant='+variant);
  await page.getByRole('link',{name:'Open original feature requests'}).waitFor();
  const fallback=page.getByRole('link',{name:/open (the )?original/i});
  assert.equal(await fallback.count(),5);
  for(const href of await fallback.evaluateAll(links=>links.map(link=>link.href)))assert.equal(new URL(href).origin,canonical);
 }
 assert.deepEqual(errors,[]);console.log('Both canonical guest interfaces omit legacy fallback loops; isolated previews retain the correct brand links.');
}finally{await browser.close();}
