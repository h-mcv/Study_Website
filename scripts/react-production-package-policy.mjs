import sites from '../config/site-variants.json' with {type:'json'};
const noindex='<meta name="robots" content="noindex, nofollow">';
const index='<meta name="robots" content="index, follow, max-image-preview:large">';
const esc=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export function releasePolicy(env){
 const variant=env.SITE_VARIANT,mode=env.STUDY_REACT_RELEASE_MODE;
 if(!['lc','jc','hub'].includes(variant)||!['synthetic','approved'].includes(mode))throw Error('Explicit release variant and release mode required.');
 if(env.VITE_STUDY_STAGING_PUBLIC_KEY||env.STUDY_DESIGN_PREVIEW==='1')throw Error('Staging/design configuration cannot be used for a release package.');
 if(mode==='approved'&&(env.VERCEL_ENV!=='production'||env.VERCEL_GIT_COMMIT_REF!=='main'||env.STUDY_REACT_RELEASE_APPROVAL!=='reviewed-react-cutover'))throw Error('Approved packaging is restricted to the explicitly reviewed main production deployment.');
 if(variant!=='hub'){
  const key=env.STUDY_REACT_PRODUCTION_PUBLIC_KEY;
  if(mode==='synthetic'?key!=='sb_publishable_synthetic_candidate':!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key||'')||key==='sb_publishable_synthetic_candidate')throw Error('Correct publishable production or synthetic fixture key required.');
 }else if(env.STUDY_REACT_PRODUCTION_PUBLIC_KEY||env.STUDY_REACT_PRODUCTION_CANDIDATE==='1')throw Error('Hub does not use account credentials.');
 return {variant,mode,...sites[variant]};
}
export function productionMetadata(html,publicPage,origin,route){
 if(html.split(noindex).length!==2)throw Error('Expected exactly one candidate robots declaration: '+route);
 if(!html.includes('rel="canonical" href="'+origin+route+'"'))throw Error('Wrong canonical URL: '+route);
 if(!/<script[^>]+type="module"[^>]+src="\/assets\//.test(html))throw Error('Expected compiled React entry: '+route);
 return publicPage?html.replace(noindex,index):html;
}
export function productionRobots(origin){return ['User-agent: *','Allow: /','','User-agent: OAI-SearchBot','Allow: /','','User-agent: ChatGPT-User','Allow: /','','User-agent: Claude-SearchBot','Allow: /','','User-agent: Claude-User','Allow: /','','User-agent: PerplexityBot','Allow: /','','User-agent: Perplexity-User','Allow: /','','User-agent: GPTBot','Disallow: /','','User-agent: ClaudeBot','Disallow: /','','Sitemap: '+origin+'/sitemap.xml',''].join('\n');}
export function productionLlms(policy,catalogue){
 if(policy.variant==='hub')return '# SpeedyStudy\n\n> Study resources for Irish secondary-school students.\n\n- [StudyLC](https://studylc.vercel.app/): Leaving Certificate.\n- [StudyJC](https://studyjc.vercel.app/): Junior Cycle.\n';
 return ['# '+policy.brand,'','> Free browser-based '+catalogue.cycle+' revision tools, study planning and flashcards for students in Ireland. Some features require an account.','','## Public tools and resources',...[...catalogue.publicRoutes.values()].map(item=>'- ['+item.label+']('+item.canonical+'): '+item.description),'','Use only the relevant exam-cycle website. Account data is not a public resource.',''].join('\n');
}
export function hubMetadata(html,policy,verification=''){
 if(html.split(noindex).length!==2||!html.includes('<div id="app"></div>'))throw Error('Invalid compiled hub shell.');
 const title='SpeedyStudy | StudyLC and StudyJC';
 const tags=['<meta name="description" content="Free study tools for Leaving Certificate and Junior Cycle students in Ireland.">','<link rel="canonical" href="'+policy.origin+'/">','<link rel="icon" href="/favicon.svg">','<meta property="og:site_name" content="SpeedyStudy">','<meta property="og:title" content="'+title+'">','<meta property="og:url" content="'+policy.origin+'/">','<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@type':'WebSite',name:'SpeedyStudy',url:policy.origin+'/'})+'</script>'];
 if(verification&&/^[A-Za-z0-9_-]+$/.test(verification))tags.push('<meta name="google-site-verification" content="'+esc(verification)+'">');
 return html.replace(/<title>[\s\S]*?<\/title>/, '<title>'+title+'</title>').replace('</head>',tags.join('\n')+'\n</head>').replace('<div id="app"></div>','<div id="app"><main><h1>SpeedyStudy</h1><p>Choose your exam cycle.</p><a href="'+sites.lc.origin+'/">StudyLC – Leaving Certificate</a> <a href="'+sites.jc.origin+'/">StudyJC – Junior Cycle</a></main></div>');
}
