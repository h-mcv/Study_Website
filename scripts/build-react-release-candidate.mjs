import { build } from 'vite';
import { cp,mkdir,readFile,readdir,writeFile,lstat } from 'node:fs/promises';
import { lstatSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { referencePages } from '../study-prep/pages.js';
import { releaseCatalogue,candidateMetadata,candidateSitemap } from './react-release-seo.mjs';

const variant=process.env.SITE_VARIANT;
const catalogue=releaseCatalogue(variant);
if(process.env.VITE_STUDY_STAGING_PUBLIC_KEY)throw Error('A release candidate cannot use staging credentials.');
const root=fileURLToPath(new URL('../',import.meta.url));
const out=path.join(root,'dist-release-candidate',variant);
process.env.STUDY_DESIGN_PREVIEW='0';
await build({configFile:path.join(root,'vite.config.ts'),build:{outDir:out,emptyOutDir:true}});
const pages=async(dir,prefix='')=>{
 const result=[];
 for(const item of await readdir(dir,{withFileTypes:true})){
  const rel=prefix+item.name;
  if(item.isDirectory()&&item.name!=='assets')result.push(...await pages(path.join(dir,item.name),rel+'/'));
  else if(item.isFile()&&item.name.endsWith('.html'))result.push(rel);
 }
 return result;
};
const actual=await pages(out),expected=new Set([...catalogue.publicRoutes.keys(),...catalogue.privateRoutes.keys()]);
const routeFor=file=>file==='index.html'?'/':file==='mobile/index.html'?'/mobile/':'/'+file.slice(0,-5);
for(const file of actual){
 const route=routeFor(file);
 if(!expected.delete(route))throw Error('Unexpected release HTML route: '+file);
 const destination=path.join(out,file);
 await writeFile(destination,candidateMetadata(await readFile(destination,'utf8'),route,catalogue,process.env.GOOGLE_SITE_VERIFICATION));
}
if(expected.size)throw Error('Missing release pages: '+[...expected].join(', '));
const references=referencePages(variant,catalogue.brand,catalogue.origin);
for(const page of references){
 const file=path.join(out,page.path,'index.html');
 await mkdir(path.dirname(file),{recursive:true});
 await writeFile(file,page.html.replace('</head>','<meta name="robots" content="noindex, nofollow"></head>'));
}
for(const name of ['favicon.svg','favicon.png','icon.svg','study-prep/style.css']){
 const src=path.join(root,name),dest=path.join(out,name);
 if(!(await lstat(src)).isFile())throw Error('Invalid public asset: '+name);
 await mkdir(path.dirname(dest),{recursive:true});await cp(src,dest);
}
// Retain the standalone daily game until native daily parity is finished.
// This is an independent existing static game, not a legacy app fallback.
await cp(path.join(root,'openkrillion'),path.join(out,'openkrillion'),{recursive:true,filter:src=>!path.basename(src).startsWith('.')&&!lstatSync(src).isSymbolicLink()});
const originalGame=path.join(out,'openkrillion/index.html');
const gameHtml=await readFile(originalGame,'utf8');
await writeFile(originalGame,gameHtml.replace('</head>','<meta name="robots" content="noindex, nofollow"></head>'));
const redirects=[
 {source:'/practice',destination:'/tools',permanent:false},
 {source:'/practice/:tool',destination:'/tools/:tool',permanent:false},
 {source:'/exam-timetable',destination:'/tests-and-exams?section=exams',permanent:false},
 {source:'/exam-prep',destination:'/tools',permanent:false},
 {source:'/exam-question-finder',destination:'/past-papers?section=questions',permanent:false},
 {source:'/mock-paper-builder',destination:'/past-papers?section=mock',permanent:false},
 {source:'/oral-practice',destination:'/tools/oral-practice',permanent:false},
 {source:'/listening-practice',destination:'/tools/listening-practice',permanent:false}
];
if(variant==='lc')redirects.push({source:'/marks-needed-calculator',destination:'/tools/marks-needed-calculator',permanent:false});
await writeFile(path.join(out,'vercel.json'),JSON.stringify({cleanUrls:true,redirects,headers:[{source:'/(.*)',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]}]},null,2)+'\n');
await writeFile(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
await writeFile(path.join(out,'sitemap.candidate.xml'),candidateSitemap(catalogue,references));
await writeFile(path.join(out,'release-candidate.json'),JSON.stringify({variant,stage:'noindex-release-candidate',canonicalOrigin:catalogue.origin,publicRoutes:[...catalogue.publicRoutes.keys(),...references.map(page=>page.path)],privateRoutes:[...catalogue.privateRoutes.keys()],legacyStandalone:['/openkrillion/'],productionAccountEnabled:process.env.STUDY_REACT_PRODUCTION_CANDIDATE==='1',notForProduction:true},null,2)+'\n');
console.log('Packaged '+catalogue.brand+' noindex release candidate; existing production build is unchanged.');
