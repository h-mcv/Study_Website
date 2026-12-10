import { build } from 'vite';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { referencePages } from '../study-prep/pages.js';
import { releaseCatalogue,reactReferenceHtml,reactOpenKrillionHtml } from './react-release-seo.mjs';

if(process.env.STUDY_REACT_RELEASE_BUILD==='1'||process.env.STUDY_REACT_PRODUCTION_CANDIDATE==='1'||process.env.STUDY_REACT_PRODUCTION_PUBLIC_KEY)throw new Error('Production account candidates cannot be packaged as staging sites.');
const variant=process.env.SITE_VARIANT;
if(!['lc','jc'].includes(variant)) throw new Error('Set SITE_VARIANT=lc or jc explicitly for a React staging package.');
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist-staging',variant);
process.env.STUDY_DESIGN_PREVIEW='0';
await build({configFile:path.join(root,'vite.config.ts'),build:{outDir:out,emptyOutDir:true}});

// Deploy this directory to an isolated static project, not the live brand project.
async function pages(dir,prefix=''){
 const list=[];
 for(const entry of await readdir(dir,{withFileTypes:true})){
  const rel=prefix+entry.name;
  if(entry.isDirectory()&&entry.name!=='assets') list.push(...await pages(path.join(dir,entry.name),rel+'/'));
  else if(entry.isFile()&&entry.name.endsWith('.html')) list.push(rel);
 }
 return list;
}
const catalogue=releaseCatalogue(variant),shell=await readFile(path.join(out,'index.html'),'utf8');
for(const reference of referencePages(variant,catalogue.brand,catalogue.origin)){
 const destination=path.join(out,reference.path,'index.html');
 await mkdir(path.dirname(destination),{recursive:true});await writeFile(destination,reactReferenceHtml(shell,reference));
}
await mkdir(path.join(out,'openkrillion'),{recursive:true});
await writeFile(path.join(out,'openkrillion/index.html'),reactOpenKrillionHtml(shell,catalogue));
const html=await pages(out);
for(const file of html){
 const contents=await readFile(path.join(out,file),'utf8');
 if(!/<meta name="robots" content="noindex, nofollow">/.test(contents)) throw new Error('Staging page lacks noindex: '+file);
}
for(const required of ['index.html','mobile/index.html','flashcards.html','games.html','account-preview.html','past-papers.html','scientific-calculator.html']){
 if(!html.includes(required)) throw new Error('Missing staging page: '+required);
}
if(variant==='jc'&&html.some(file=>['cao-planner.html','formula-book.html','cao-points-calculator.html'].includes(file))) throw new Error('LC-only route in JC package.');
const redirects=[
 {source:'/practice',destination:'/tools',permanent:false},
 {source:'/practice/:tool',destination:'/tools/:tool',permanent:false},
 {source:'/exam-timetable',destination:'/tests-and-exams?section=exams',permanent:false},
 {source:'/exam-question-finder',destination:'/past-papers?section=questions',permanent:false},
 {source:'/mock-paper-builder',destination:'/past-papers?section=mock',permanent:false},
 {source:'/oral-practice',destination:'/tools/oral-practice',permanent:false},
 {source:'/listening-practice',destination:'/tools/listening-practice',permanent:false}
];
if(variant==='lc') redirects.push({source:'/marks-needed-calculator',destination:'/tools/marks-needed-calculator',permanent:false});
const config={cleanUrls:true,redirects,headers:[{source:'/(.*)',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]}]};
await writeFile(path.join(out,'vercel.json'),JSON.stringify(config,null,2)+'\n');
await writeFile(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
await writeFile(path.join(out,'staging-build.json'),JSON.stringify({variant,stage:'isolated-react-preview',pages:html.sort()},null,2)+'\n');
console.log('Packaged '+variant+' React staging site in '+out+' ('+html.length+' HTML pages).');
