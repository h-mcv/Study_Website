import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { referenceModels } from '../preview/src/features/reference/reference-model.js';
import { ReferencePage } from '../preview/src/features/reference/ReferencePage.js';
import sites from '../config/site-variants.json' with {type:'json'};
import { nativeTools } from '../study-prep/routes.js';
import { previewTools,previewToolPath,toolAvailable } from '../preview/src/tools.ts';
import { workspaceRoutes } from '../preview/src/workspace-routes.ts';
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');

export function releaseCatalogue(variant){
 if(variant!=='lc'&&variant!=='jc')throw Error('Explicit LC or JC release variant required.');
 const {brand,origin}=sites[variant],cycle=variant==='lc'?'Leaving Certificate':'Junior Cycle';
 const publicRoutes=new Map();
 function add(route,label,description,title=label+' | '+brand){publicRoutes.set(route,{route,label,description,title,canonical:origin+route});}
 add('/',brand,`Free study planning, flashcards, past papers and revision tools for ${cycle} students in Ireland.`,brand+' | Free '+cycle+' Study Planner, Flashcards & Exam Tools');
 add('/tools','Free study tools',`Explore calculators, interactive simulations and revision tools for ${cycle} study.`);
 add('/past-papers',cycle+' Past Papers & Marking Schemes',`Find ${cycle} exam papers and marking schemes by subject, year, level and language.`);
 add('/openkrillion/','OpenKrillion daily trivia','Play seven daily trivia prompts and review your answers.');
 add('/games','Free study games','Practise maths, language and other study skills with interactive revision games.');
 add('/maths-helper','AI Maths Helper',`Work through ${cycle} maths problems with the account-based Maths Helper.`);
 if(variant==='lc')add('/formula-book','Leaving Certificate Formulae & Tables','Browse the Formulae and Tables reference for Leaving Certificate mathematics and science.');
 const existing=nativeTools(variant);
 const directDescriptions={
  'scientific-calculator':'Use a scientific calculator with powers, roots, logarithms and degree or radian trigonometry.',
  'quadratic-solver':'Solve quadratic equations and inspect the roots and calculation steps.',
  'translate':'Translate words and phrases for language revision.',
  'suvat-calculator':'Calculate motion quantities using the SUVAT equations.',
  'statistics-calculator':'Calculate common statistical measures from numerical data.',
  'periodic-table':'Explore element symbols, atomic numbers and other element information.',
  'unit-converter':'Convert common units for mathematics and science.',
  'word-counter':'Count words and characters in your writing.',
  'simultaneous-equation-solver':'Solve simultaneous equations using a free mathematics calculator.',
  'trigonometry-solver':'Work through triangle and trigonometry calculations.',
  'chemistry-calculator':'Use chemistry calculations to support secondary-school revision.',
  'significant-figures-calculator':'Round numbers to a chosen number of significant figures.',
  'cao-points-calculator':'Estimate Leaving Certificate CAO points using the grading scale.',
  'leaving-cert-grade-explorer':'Explore Leaving Certificate grades and points.'
 };
 for(const [slug,label] of Object.entries(previewTools)){
  if(!toolAvailable(slug,variant))continue;
  const route=previewToolPath(slug);
  const title=slug==='scientific-calculator'?'Free Online Scientific Calculator | '+brand:label+' | '+brand;
  add(route,label,existing[slug]?.[2]||directDescriptions[slug]||`Use the ${label.toLowerCase()} to support ${cycle} revision.`,title);
 }
 const privateRoutes=new Map(Object.entries(workspaceRoutes).filter(([,item])=>!('lcOnly' in item)||variant==='lc')
  .filter(([slug])=>!publicRoutes.has('/'+slug)).map(([slug,item])=>['/'+slug,item.label]));
 privateRoutes.set('/mobile/','Mobile flashcards');
 const referenceRoutes=new Map(referenceModels(variant).map(model=>[model.path,{route:model.path,label:model.title,title:model.title+' | '+brand,description:model.description,canonical:origin+model.path,model}]));
 return {brand,origin,cycle,publicRoutes,privateRoutes,referenceRoutes};
}

export function candidateMetadata(html,route,catalogue,verification=''){
 const {brand,origin,publicRoutes,privateRoutes,referenceRoutes}=catalogue,item=publicRoutes.get(route)??referenceRoutes.get(route),label=item?.label??privateRoutes.get(route);
 if(!label)throw Error('Unknown release route: '+route);
 if(!/<meta name="robots" content="noindex, nofollow">/.test(html))throw Error('Candidate input must already prohibit indexing.');
 const title=item?.title??label+' | '+brand,description=item?.description??'Account workspace for '+brand+'.';
 const canonical=item?.canonical??origin+route;
 const meta=[
  '<meta name="description" content="'+esc(description)+'">',
  '<link rel="canonical" href="'+esc(canonical)+'">',
  '<link rel="icon" href="/favicon.svg" type="image/svg+xml">',
  '<meta property="og:site_name" content="'+esc(brand)+'">',
  '<meta property="og:title" content="'+esc(title)+'">',
  '<meta property="og:description" content="'+esc(description)+'">',
  '<meta property="og:url" content="'+esc(canonical)+'">',
  '<meta property="og:type" content="website">',
  '<meta property="og:image" content="'+origin+'/favicon.png">'
 ];
 if(route==='/'){
  meta.push('<script type="application/ld+json">'+json({'@context':'https://schema.org','@type':'WebSite',name:brand,url:origin+'/',alternateName:brand==='StudyLC'?'Study LC':'Study JC'})+'</script>');
  if(verification&&/^[A-Za-z0-9_-]+$/.test(verification))meta.push('<meta name="google-site-verification" content="'+esc(verification)+'">');
 }
 let next=html.replace(/<title>[\s\S]*?<\/title>/i,'<title>'+esc(title)+'</title>').replace('</head>',meta.join('\n')+'\n</head>');
 if(item){
  const links=[...publicRoutes.values(),...referenceRoutes.values()].filter(entry=>entry.route!==route&&(route==='/'||route==='/tools'||['/','/tools','/past-papers'].includes(entry.route)));
  // A crawlable initial shell; React replaces it after its bundle mounts.
  const content=item.model?renderToStaticMarkup(createElement(ReferencePage,{model:item.model,brand})):'<main><h1>'+esc(label)+'</h1><p>'+esc(description)+'</p><nav aria-label="Study resources">'+links.map(entry=>'<a href="'+esc(entry.route)+'">'+esc(entry.label)+'</a>').join(' · ')+'</nav></main>';
  next=next.replace('<div id="app"></div>','<div id="app">'+content+'</div>');
 }
 return next;
}
export function candidateSitemap(catalogue,references){
 const routes=[...catalogue.publicRoutes.keys(),...references.map(page=>page.path)];
 if(new Set(routes).size!==routes.length)throw Error('Duplicate public canonical route.');
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+routes.map(route=>'  <url><loc>'+esc(catalogue.origin+route)+'</loc></url>').join('\n')+'\n</urlset>\n';
}
