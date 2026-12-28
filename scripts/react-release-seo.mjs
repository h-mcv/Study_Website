import sites from '../config/site-variants.json' with {type:'json'};
import { nativeTools } from '../study-prep/routes.js';
import { previewTools,previewToolPath,toolAvailable,directPreviewTools } from '../preview/src/tools.ts';
import { workspaceRoutes } from '../preview/src/workspace-routes.ts';
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const json=value=>JSON.stringify(value).replaceAll('<','\\u003c');

/** One exact legacy alias catalogue for preview, candidate and prebuilt routes.
 * The shared root preview config uses the LC superset; unavailable JC and hub
 * destinations do not exist. Per-brand production output excludes those aliases. */
export function releaseAliases(variant){
 if(variant==='hub')return [['/hub','/'],['/hub.html','/']];
 if(variant!=='lc'&&variant!=='jc')throw Error('Explicit release variant required.');
 const aliases=[
  ['/practice','/tools'],['/exam-timetable','/tests-and-exams?section=exams'],
  ['/exam-question-finder','/past-papers?section=questions'],['/mock-paper-builder','/past-papers?section=mock'],
  ['/oral-practice','/tools/oral-practice'],['/listening-practice','/tools/listening-practice']
 ];
 if(variant==='lc')aliases.push(['/marks-needed-calculator','/tools/marks-needed-calculator']);
 for(const slug of Object.keys(previewTools)){
  // The standalone eligibility checker was retired; preserve old LC links
  // by opening the subject-requirements filters in the current course explorer.
  if(slug==='cao-eligibility-checker'&&variant==='lc'){
   aliases.push(['/practice/'+slug,'/university-tools?tab=courses'],['/tools/'+slug,'/university-tools?tab=courses']);
   continue;
  }
  if(!toolAvailable(slug,variant))continue;
  const target=previewToolPath(slug),nested='/tools/'+slug;
  aliases.push(['/practice/'+slug,target]);
  if(nested!==target)aliases.push([nested,target]);
 }
 return aliases;
}

/** Vercel redirects for the aliases above. They are moved pages, so say so with
 * a permanent (308) redirect, as the original site did. University Tools is a
 * private destination for a retired tool, so that one stays temporary. */
export function releaseRedirects(variant){
 return releaseAliases(variant).map(([source,destination])=>({source,destination,permanent:!destination.startsWith('/university-tools')}));
}

/** speedystudy.vercel.app was the whole site before the brands were split. Send
 * the pages it used to publish to their StudyLC successor, and its old account
 * pages back to the chooser, instead of answering 404. These must precede the
 * shared redirects, which would otherwise send the chooser host to a 404. */
export function hubHostRedirects(){
 const has=[{type:'host',value:new URL(sites.hub.origin).hostname.replaceAll('.','\\.')}];
 const publicPages=['tools','past-papers','games','formula-book','maths-helper','practice','exam-timetable','exam-question-finder','mock-paper-builder','oral-practice','listening-practice','marks-needed-calculator',
  ...[...directPreviewTools].filter(slug=>toolAvailable(slug,'lc'))];
 const accountPages=['study-planner','tasks','study','classes','flashcards','tests-and-exams','sparky-closet','cao-planner','insights','timetable'];
 return [
  {source:'/:page('+publicPages.join('|')+')',destination:sites.lc.origin+'/:page'},
  {source:'/:section(tools|practice)/:tool',destination:sites.lc.origin+'/:section/:tool'},
  // Exact paths: an unused capture could be appended to the destination.
  ...accountPages.map(slug=>({source:'/'+slug,destination:'/'})),
  // The original chooser file. cleanUrls turns /hub.html into /hub first.
  {source:'/hub',destination:'/'}
 ].map(({source,destination})=>({source,has,destination,permanent:true}));
}

/** Public ownership token already published by the original three sites. The
 * GOOGLE_SITE_VERIFICATION build variable still overrides it. */
export const searchVerification='LxDH03B7hYA-PVNFn33_f95WMpF5aADzX3PTNl4C8b8';

/** Titles and descriptions the original site published. Google had indexed
 * these, so the React release keeps their wording. */
function originalSearchText(brand,cycle){
 return {
  '/':[null,brand+' brings '+cycle+' students a free study planner, timetable, flashcards, spaced-repetition tests, past papers and study tools.'],
  '/tools':[brand+' Free Study Tools | Calculators, Converters & Revision','Explore free online study tools from '+brand+', including a scientific calculator, maths solvers, unit converter, periodic table and more.'],
  '/games':['Free Study Games & Revision Activities | '+brand,'Practise and revise with free educational games and interactive activities from '+brand+'.'],
  '/maths-helper':['Free AI Maths Helper for '+cycle+' | '+brand,'Get help working through maths problems with the '+brand+' AI maths helper, designed for '+cycle+' students.'],
  '/past-papers':[null,'Find '+cycle+' exam past papers and marking schemes to practise questions and prepare for exams.'],
  '/formula-book':[null,'Browse the Leaving Certificate Formulae and Tables reference to support maths and science revision.'],
  '/scientific-calculator':['Free Online Scientific Calculator | '+brand,'Use this free online scientific calculator for scientific notation, powers, roots, trigonometry and other calculations. No download required.'],
  '/quadratic-solver':['Free Quadratic Equation Solver | '+brand,'Solve quadratic equations online. Enter a, b and c to find the roots as exact fractions or decimals.'],
  '/translate':['Free Online Translator for Students | '+brand,'Translate words and phrases with this free online translation tool, useful for language learning and revision.'],
  '/suvat-calculator':['Free SUVAT Calculator | '+brand,'Calculate motion quantities using the SUVAT equations. A free physics calculator for secondary-school students.'],
  '/statistics-calculator':['Free Statistics Calculator | '+brand,'Calculate common statistical measures with this free online statistics calculator for students.'],
  '/periodic-table':['Interactive Periodic Table | '+brand,'Explore the elements with this interactive periodic table, including element symbols and key information.'],
  '/unit-converter':['Free Online Unit Converter | '+brand,'Convert common units quickly with this free online unit converter for study, maths and science.'],
  '/word-counter':['Free Online Word Counter | '+brand,'Count words and characters in your writing with this free online word counter.'],
  '/simultaneous-equation-solver':['Simultaneous Equations Solver | '+brand,'Solve simultaneous equations online with this free maths tool for secondary-school students.'],
  '/trigonometry-solver':['Free Trigonometry Solver | '+brand,'Work through trigonometry calculations with this free online solver for students.'],
  '/chemistry-calculator':['Free Chemistry Calculator | '+brand,'Use free chemistry calculation tools to support secondary-school chemistry study and revision.'],
  '/significant-figures-calculator':['Significant Figures Calculator | '+brand,'Round numbers to the correct number of significant figures with this free online calculator.'],
  '/cao-points-calculator':['Free CAO Points Calculator | '+brand,'Calculate estimated Leaving Certificate CAO points using the current grading scale.'],
  '/leaving-cert-grade-explorer':['Leaving Certificate Grade Explorer | '+brand,'Explore Leaving Certificate grades and points with this free interactive grade tool.']
 };
}

export function releaseCatalogue(variant){
 if(variant!=='lc'&&variant!=='jc')throw Error('Explicit LC or JC release variant required.');
 const {brand,origin}=sites[variant],cycle=variant==='lc'?'Leaving Certificate':'Junior Cycle';
 const publicRoutes=new Map();
 const original=originalSearchText(brand,cycle);
 function add(route,label,description,title=label+' | '+brand){
  const [keptTitle,keptDescription]=original[route]??[];
  publicRoutes.set(route,{route,label,description:keptDescription??description,title:keptTitle??title,canonical:origin+route});
 }
 add('/',brand,`Free study planning, flashcards, past papers and revision tools for ${cycle} students in Ireland.`,brand+' | Free '+cycle+' Study Planner, Flashcards & Exam Tools');
 add('/tools','Free study tools',`Explore calculators, interactive simulations and revision tools for ${cycle} study.`);
 add('/past-papers',cycle+' Past Papers & Marking Schemes',`Find ${cycle} exam papers and marking schemes by subject, year, level and language.`);
 add('/exam-prep','Exam preparation',`Explore exam timetable references, past questions and revision tools for ${cycle} students.`);
 add('/openkrillion/','OpenKrillion','Play the independent daily and practice trivia game. Seven prompts, 25 seconds each, with local scores and answer review.');
 add('/games','Free study games','Practise maths, language and other study skills with interactive revision games.');
 add('/maths-helper','AI Maths Helper',`Work through ${cycle} maths problems with the account-based Maths Helper.`);
 if(variant==='lc')add('/formula-book','Leaving Certificate Formulae & Tables','Browse the Formulae and Tables reference for Leaving Certificate mathematics and science.');
 const existing=nativeTools(variant);
 for(const [slug,label] of Object.entries(previewTools)){
  if(!toolAvailable(slug,variant))continue;
  add(previewToolPath(slug),label,existing[slug]?.[2]||`Use the ${label.toLowerCase()} to support ${cycle} revision.`);
 }
 const privateRoutes=new Map(Object.entries(workspaceRoutes).filter(([,item])=>!('lcOnly' in item)||variant==='lc')
  .filter(([slug])=>!publicRoutes.has('/'+slug)).map(([slug,item])=>['/'+slug,item.label]));
 privateRoutes.set('/mobile/','Mobile flashcards');
 return {brand,origin,cycle,publicRoutes,privateRoutes};
}

export function candidateMetadata(html,route,catalogue,verification=''){
 const {brand,origin,publicRoutes,privateRoutes}=catalogue,item=publicRoutes.get(route),label=item?.label??privateRoutes.get(route);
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
  const links=[...publicRoutes.values()].filter(entry=>entry.route!==route&&(route==='/'||route==='/tools'||['/','/tools','/past-papers'].includes(entry.route)));
  // A crawlable initial shell; React replaces it after its bundle mounts.
  const content='<main><h1>'+esc(label)+'</h1><p>'+esc(description)+'</p><nav aria-label="Study resources">'+links.map(entry=>'<a href="'+esc(entry.route)+'">'+esc(entry.label)+'</a>').join(' · ')+'</nav></main>';
  next=next.replace('<div id="app"></div>','<div id="app">'+content+'</div>');
 }
 return next;
}
export function candidateSitemap(catalogue,references){
 const routes=[...catalogue.publicRoutes.keys(),...references.map(page=>page.path)];
 if(new Set(routes).size!==routes.length)throw Error('Duplicate public canonical route.');
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+routes.map(route=>'  <url><loc>'+esc(catalogue.origin+route)+'</loc></url>').join('\n')+'\n</urlset>\n';
}

/** Keep the original crawlable reference content and canonical metadata while
 * mounting the same compiled React application on the existing nested URL. */
export function reactReferenceHtml(shell,reference){
 if(!shell.includes('<div id="app"></div>')||!/<meta name="robots" content="noindex, nofollow">/.test(shell)||!/<script[^>]+type="module"[^>]+src="\/assets\//.test(shell))throw Error('Invalid compiled reference shell.');
 const title=reference.html.match(/<title>[^<]*<\/title>/)?.[0];
 const description=reference.html.match(/<meta name="description" content="[^"]*">/)?.[0];
 const canonical=reference.html.match(/<link rel="canonical" href="[^"]*">/)?.[0];
 const main=reference.html.match(/<main\b[\s\S]*?<\/main>/)?.[0];
 if(!title||!description||!canonical||!main)throw Error('Invalid original reference content: '+reference.path);
 return shell.replace(/<html(?=\s|>)/,'<html data-reference="true"').replace(/<title>[\s\S]*?<\/title>/,title).replace('</head>',description+'\n'+canonical+'\n<link rel="icon" href="/favicon.svg">\n</head>').replace('<div id="app"></div>',()=>'<div id="app">'+main+'</div>');
}

export function reactOpenKrillionHtml(shell,catalogue){
 if(!shell.includes('<div id="app"></div>')||!/<script[^>]+type="module"[^>]+src="\/assets\//.test(shell))throw Error('Invalid compiled game shell.');
 return candidateMetadata(shell.replace(/<html(?=\s|>)/,'<html data-game="openkrillion"'),'/openkrillion/',catalogue);
}
