import {tools} from './catalog.js';
import {escape as h} from './model.js';
import {topicExamples,officialExams,courseworkSource,examSources} from './content.js';

const topicPages = [
    ['maths','differentiation','Differentiation','Use derivatives to find gradients, stationary points, and rates of change.',
        ['Differentiate the function before substituting the given x-coordinate.','Solve f′(x) = 0 for stationary points, then use a sign change or second derivative to classify them.','Label the units of any rate of change.']],
    ['physics','mechanics','Mechanics','Practise motion, force and momentum using past Leaving Certificate Physics papers.',
        ['Choose a positive direction before applying the equations of motion.','Draw the forces acting on the body before using Newton’s second law.','Check that momentum is conserved only when the net external impulse is zero.']],
    ['economics','elasticity','Elasticity','Practise interpreting price, income and cross elasticity using past Leaving Certificate Economics papers.',
        ['Name the variables involved before calculating a percentage change.','Use the sign to distinguish substitutes and complements or normal and inferior goods.','Explain the size of the response in context after calculating the elasticity.']]
];
const prepPages = [
    ['exam-timetable','Exam timetable','Filter exam dates by subject, export your schedule and plan revision.','exams'],
    ['marks-needed-calculator','Leaving Cert marks-needed calculator','Calculate the written mark you need after coursework, oral and aural results.','marks','lc'],
    ['exam-question-finder','Exam question finder','Find topic matches in Irish State exam papers and open the corresponding marking schemes.','questions'],
    ['oral-practice','Oral exam practice','Listen to oral questions and practise answering aloud in Irish, Spanish, French, German and Italian.','oral'],
    ['listening-practice','Listening comprehension practice','Listen to short clips and check your understanding with translations and vocabulary.','listening'],
    ['feature-requests','Feature requests','Suggest tools for the site and vote on published ideas.','ideas'],
    ['mock-paper-builder','Custom mock paper builder','Build a timed mock from past exam questions and keep track of the results.','mock']
];
const shell = (brand,origin,route,title,intro,body,script='') => `<!doctype html>
<html lang="en-IE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${h(title)} | ${brand}</title><meta name="description" content="${h(intro)}">
<link rel="canonical" href="${h(origin + route)}"><link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="/study-prep/style.css">${script}</head>
<body class="practice-body"><main class="practice-shell"><nav class="practice-nav" aria-label="Study navigation">
<a class="practice-brand" href="/">${brand}</a><a href="/practice/">Practice tools</a><a href="/exam-prep">Exam preparation</a><a href="/tools">All tools</a>
</nav><h1>${h(title)}</h1><p class="practice-lead">${h(intro)}</p>${body}</main></body></html>\n`;

export function practicePages(cycle,brand,origin,analyticsToken = '') {
    const pages = [];
    const subjects = Object.entries(tools).filter(([,item]) => !item[3] || item[3] === cycle);
    const groups = [...new Set(subjects.map(([,item]) => item[1]))];
    const titles = entries => '<div class="practice-grid">'+entries.map(([url,label]) => `<a href="${h(url)}">${h(label)}</a>`).join('')+'</div>';
    const included = prepPages.filter(([, , , , only]) => !only || only === cycle);
    const topics = cycle === 'lc' ? topicPages : [];
    const hub = '<h2>Exam preparation</h2>'+titles(included.map(([path,title]) => ['/'+path+'/',title])) +
        (topics.length ? '<h2>Past exam topics</h2>'+titles(topics.map(([subject,slug,title]) => ['/leaving-cert/'+subject+'/'+slug+'/',title])) : '') +
        groups.map(group => '<h2>'+h(group)+'</h2>'+titles(subjects.filter(([,item]) => item[1] === group).map(([id,[label]]) => ['/practice/'+id+'/',label]))).join('');
    const analytics = analyticsToken ? `<meta name="study-prep-analytics" content="${h(analyticsToken)}">` : '';
    const add = (path,title,intro,body,script='') => pages.push({path,html:shell(brand,origin,path,title,intro,body,analytics+script)});
    add('/practice/','Practice tools','Calculators, subject practice and printable revision resources for Irish secondary-school students.',hub);
    for (const [id,[title,,intro]] of subjects) {
        add('/practice/'+id+'/',title,intro,`<study-practice tool="${h(id)}" cycle="${cycle}"></study-practice>`,
            '<script type="module" src="/study-prep/practice.js"></script>');
    }
    for (const [path,title,intro,section] of included) {
        const route = '/'+path+'/';
        const cycleName = cycle === 'jc' ? 'Junior Cycle' : 'Leaving Certificate';
        const body = section === 'exams' ? `<p>Dates and previous-year examples are labelled in the timetable. Add any papers from your published ${cycleName} timetable, then export them to your phone calendar.</p>
            <p><a href="/${cycle === 'jc' ? 'junior-cycle' : 'leaving-cert'}/exam-timetable/2027/">2027 timetable</a> ·
            <a href="/${cycle === 'jc' ? 'junior-cycle' : 'leaving-cert'}/exam-timetable/2026/">2026 timetable</a></p>` : '';
        add(route,section === 'exams' ? cycleName+' exam timetable' : title,intro,body +
            `<p><a href="/exam-prep?section=${section}">Open ${h(title.toLowerCase())}</a></p>`);
    }
    const examCycle = cycle === 'lc' ? 'leaving-cert' : 'junior-cycle';
    const examName = cycle === 'lc' ? 'Leaving Certificate' : 'Junior Cycle';
    for (const year of [2026,2027]) {
        const rows = officialExams(cycle,year);
        const description = year === 2026 ? 'View the historical SEC written timetable and export selected exams.' :
            rows.length ? 'View selected provisional SEC dates and add dates from the final timetable when released.' :
            'Open the SEC timetable and create a calendar from your confirmed exam dates.';
        const source = year === 2026 ? examSources[cycle] : rows.length ? courseworkSource : 'https://www.examinations.ie/';
        add('/'+examCycle+'/exam-timetable/'+year+'/',examName+' exam timetable '+year,description,
            (rows.length ? '<ul>'+rows.map(row=>`<li><time datetime="${row.date}">${row.date}</time> · ${h(row.title)} · ${row.start}–${row.end}</li>`).join('')+'</ul>' : '')+
            `<p><a href="${h(source)}">SEC schedule source</a></p><p><a href="/exam-prep?section=exams&amp;year=${year}">Personalise my timetable</a></p>`);
    }
    for (const [subject,slug,title,intro,tips] of topics) {
        const archive = 'https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
        const examples = (topicExamples[subject] || []).map(([,label,page,paper,scheme]) =>
            `<li><a href="${h(archive+paper+'#page='+page)}">${h(label)}</a> · <a href="${h(archive+scheme)}">Marking scheme</a></li>`).join('');
        add('/leaving-cert/'+subject+'/'+slug+'/','Leaving Cert '+title+' questions',intro,
            `<h2>What to practise</h2><ul>${tips.map(tip => '<li>'+h(tip)+'</li>').join('')}</ul>
            <h2>Official past questions</h2><ul>${examples}</ul>
            <p><a href="/exam-prep?section=questions&amp;subject=${subject}&amp;topic=${encodeURIComponent(title)}">Find past papers and marking schemes</a></p>`);
    }
    return pages;
}
