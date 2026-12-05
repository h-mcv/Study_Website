import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist');
const variant = String(process.env.SITE_VARIANT || 'hub').trim().toLowerCase();
const allowed = new Set(['lc', 'jc', 'hub']);

if (!allowed.has(variant)) {
  throw new Error('Set SITE_VARIANT to exactly one of: lc, jc, hub.');
}

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
  if (['.git', '.vercel', 'node_modules', 'dist'].includes(entry.name)) continue;
  fs.cpSync(path.join(root, entry.name), path.join(out, entry.name), { recursive: true });
}

const originByVariant = {
  lc: 'https://studylc.vercel.app',
  jc: 'https://studyjc.vercel.app',
  hub: 'https://speedystudy.vercel.app'
};
const origin = originByVariant[variant];
const brand = variant === 'lc' ? 'StudyLC' : variant === 'jc' ? 'StudyJC' : 'SpeedyStudy';

if (variant === 'hub') {
  fs.copyFileSync(path.join(root, 'hub.html'), path.join(out, 'index.html'));
  fs.writeFileSync(path.join(out, 'robots.txt'),
    'User-agent: *\nAllow: /\n\nSitemap: ' + origin + '/sitemap.xml\n');
  fs.writeFileSync(path.join(out, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + origin + '/</loc></url></urlset>\n');
} else {
  const title = variant === 'lc'
    ? 'StudyLC | Free Leaving Certificate Study Planner, Flashcards & Exam Tools'
    : 'StudyJC | Free Junior Cycle Study Planner, Flashcards & Exam Tools';
  const description = variant === 'lc'
    ? 'StudyLC brings Leaving Certificate students a free study planner, timetable, flashcards, spaced-repetition tests, past papers and study tools.'
    : 'StudyJC brings Junior Cycle students a free study planner, timetable, flashcards, spaced-repetition tests, past papers and study tools.';

  let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  html = html.replace(/<title>[\s\S]*?<\/title>/i, '<title>' + title + '</title>');
  html = html.replace(/<meta name="description" content="[^"]*">/i, '<meta name="description" content="' + description + '">');
  html = html.replace(/<link rel="canonical" href="[^"]*">/i, '<link rel="canonical" href="' + origin + '/">');
  html = html.replace(/<meta property="og:site_name" content="[^"]*">/i, '<meta property="og:site_name" content="' + brand + '">');
  html = html.replace(/<meta property="og:title" content="[^"]*">/i, '<meta property="og:title" content="' + title + '">');
  html = html.replace(/<meta property="og:description" content="[^"]*">/i, '<meta property="og:description" content="' + description + '">');
  html = html.replace(/<meta property="og:url" content="[^"]*">/i, '<meta property="og:url" content="' + origin + '/">');
  html = html.replace(/<meta name="twitter:title" content="[^"]*">/i, '<meta name="twitter:title" content="' + title + '">');
  html = html.replace(/<meta name="twitter:description" content="[^"]*">/i, '<meta name="twitter:description" content="' + description + '">');
  const verification = String(process.env.GOOGLE_SITE_VERIFICATION || '').trim();
  if (verification) {
    const verificationTag = '<meta name="google-site-verification" content="' + verification.replace(/["&<>]/g, '') + '">';
    if (/<meta name="google-site-verification" content="[^"]*"\s*\/?>/i.test(html)) {
      html = html.replace(/<meta name="google-site-verification" content="[^"]*"\s*\/?>/i, verificationTag);
    } else {
      html = html.replace('</head>', '    ' + verificationTag + '\n</head>');
    }
  }

  const schemaMatch = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/i);
  if (schemaMatch) {
    const schema = JSON.parse(schemaMatch[1]);
    schema.name = brand;
    schema.url = origin + '/';
    schema.description = description;
    schema.featureList = variant === 'lc'
      ? ['Leaving Certificate study planner and timetable', 'Flashcards and spaced repetition tests', 'Leaving Certificate past papers', 'AI maths helper', 'Formulae and Tables book', 'CAO points calculator and grade explorer', 'Free revision and study tools']
      : ['Junior Cycle study planner and timetable', 'Flashcards and spaced repetition tests', 'Junior Cycle past papers', 'Junior Cycle maths and science support', 'Free revision and study tools'];
    html = html.replace(schemaMatch[0], '<script type="application/ld+json">\n' + JSON.stringify(schema, null, 2) + '\n</script>');
  }

  html = html.replaceAll('Simple Study', brand);
  const cycleName = variant === 'jc' ? 'Junior Cycle' : 'Leaving Certificate';
  html = html.replace('Free Study Planner, Flashcards & Leaving Cert Tools',
    'Free Study Planner, Flashcards & ' + cycleName + ' Tools');
  html = html.replace('Leaving Certificate and Junior Cycle Past Papers', cycleName + ' Past Papers');

  if (variant === 'jc') {
    // Keep Leaving-Certificate-only features out of the Junior Cycle experience.
    html = html.replace(/^\s*\$\{tile\('(formulas|cao|grades)'[^\n]*\}\n/gm, '');
    html = html.replace(/^\s*'\/formula-book': \{[^\n]*\},\n/m, '');
    html = html.replace(/^\s*'\/cao-planner': \{[^\n]*\},\n/m, '');
    html = html.replace(/^\s*'\/cao-points-calculator': \{[^\n]*\},\n/m, '');
    html = html.replace(/^\s*'\/leaving-cert-grade-explorer': \{[^\n]*\}\n/m, '');
    html = html.replace(/^\s*formulas: '[^']*',?\s*/m, '');
    html = html.replace(/^\s*cao: '[^']*',?\s*/m, '');
    html = html.replace(/^\s*grades: '[^']*',?\s*/m, '');
    html = html.replace("formulas: '/formula-book', ", '');
    html = html.replace("cao: '/cao-points-calculator', ", '');
    html = html.replace(", grades: '/leaving-cert-grade-explorer'", '');
    html = html.replace("${state.settings.yearGroup==='6th'?navButton('cao','target','CAO Planning'):''}",
      "${window.STUDY_SITE_VARIANT !== 'jc' && state.settings.yearGroup==='6th'?navButton('cao','target','CAO Planning'):''}");
  }
  html = html.replace('<head>', '<head>\n    <script>window.STUDY_SITE_VARIANT = "' + variant + '";</script>');
  html = html.replace("let examPaperLevel = null; // 'lc' | 'jc' | null while browsing",
    "let examPaperLevel = window.STUDY_SITE_VARIANT === 'jc' ? 'jc' : 'lc'; // site-specific default");
  html = html.replace("let mathHelperProgramme = 'lc';",
    "let mathHelperProgramme = window.STUDY_SITE_VARIANT === 'jc' ? 'jc' : 'lc';");
  html = html.replace("function examPaperBrowseHtml() {\n                if (!examPaperLevel) {",
    "function examPaperBrowseHtml() {\n                if (!examPaperLevel) examPaperLevel = window.STUDY_SITE_VARIANT === 'jc' ? 'jc' : 'lc';\n                if (!examPaperLevel) {");
  html = html.replace('<option value="lc" ${mathHelperProgramme===\'lc\'?\'selected\':\'\'}>Leaving Certificate</option><option value="jc" ${mathHelperProgramme===\'jc\'?\'selected\':\'\'}>Junior Cycle</option>',
    '<option value="${window.STUDY_SITE_VARIANT === \'jc\' ? \'jc\' : \'lc\'}" selected>${window.STUDY_SITE_VARIANT === \'jc\' ? \'Junior Cycle\' : \'Leaving Certificate\'}</option>');
  fs.writeFileSync(path.join(out, 'index.html'), html);

  const mobileIndexPath = path.join(out, 'mobile', 'index.html');
  if (fs.existsSync(mobileIndexPath)) {
    let mobileHtml = fs.readFileSync(mobileIndexPath, 'utf8');
    mobileHtml = mobileHtml.replaceAll('Simple Study', brand);
    fs.writeFileSync(mobileIndexPath, mobileHtml);
  }

  const manifestPath = path.join(out, 'manifest.json');
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    manifest.name = brand;
    manifest.short_name = brand;
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  }
  const mobileManifestPath = path.join(out, 'mobile', 'manifest.json');
  if (fs.existsSync(mobileManifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(mobileManifestPath, 'utf8'));
    manifest.name = brand;
    manifest.short_name = variant === 'lc' ? 'StudyLC' : 'StudyJC';
    fs.writeFileSync(mobileManifestPath, JSON.stringify(manifest, null, 2) + '\n');
  }

  const commonRoutes = [
    '/', '/study-planner', '/tasks', '/study', '/classes', '/flashcards',
    '/tests-and-exams', '/past-papers', '/sparky-closet', '/insights', '/timetable', '/tools',
    '/games', '/maths-helper', '/scientific-calculator', '/quadratic-solver', '/translate',
    '/suvat-calculator', '/statistics-calculator', '/periodic-table',
    '/unit-converter', '/word-counter', '/simultaneous-equation-solver',
    '/trigonometry-solver', '/chemistry-calculator', '/significant-figures-calculator'
  ];
  const lcOnlyRoutes = ['/cao-planner', '/formula-book',
    '/cao-points-calculator', '/leaving-cert-grade-explorer'];
  const routes = variant === 'lc' ? [...commonRoutes, ...lcOnlyRoutes] : commonRoutes;
  const lastmod = new Date().toISOString().slice(0, 10);
  const urls = routes.map(route => '  <url><loc>' + origin + route + '</loc><lastmod>' + lastmod + '</lastmod></url>').join('\n');
  fs.writeFileSync(path.join(out, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '\n</urlset>\n');
  fs.writeFileSync(path.join(out, 'robots.txt'),
    'User-agent: *\nAllow: /\n\nSitemap: ' + origin + '/sitemap.xml\n');
}

console.log('Built ' + brand + ' for ' + origin + ' into dist/');
