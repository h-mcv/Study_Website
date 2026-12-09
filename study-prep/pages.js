import {sectionLink} from './routes.js';
import {escape as h} from './model.js';
import {topicExamples,officialExams,courseworkSource,examSources} from './content.js';

export const topicPages = [
    ['maths','differentiation','Differentiation','Use derivatives to find gradients, stationary points, and rates of change.',
        ['Differentiate the function before substituting the given x-coordinate.','Solve f′(x) = 0 for stationary points, then use a sign change or second derivative to classify them.','Label the units of any rate of change.']],
    ['physics','mechanics','Mechanics','Practise motion, force and momentum using past Leaving Certificate Physics papers.',
        ['Choose a positive direction before applying the equations of motion.','Draw the forces acting on the body before using Newton’s second law.','Check that momentum is conserved only when the net external impulse is zero.']],
    ['economics','elasticity','Elasticity','Practise interpreting price, income and cross elasticity using past Leaving Certificate Economics papers.',
        ['Name the variables involved before calculating a percentage change.','Use the sign to distinguish substitutes and complements or normal and inferior goods.','Explain the size of the response in context after calculating the elasticity.']]
];
const shell = (brand,origin,route,title,intro,body,script='') => `<!doctype html>
<html lang="en-IE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${h(title)} | ${brand}</title><meta name="description" content="${h(intro)}">
<link rel="canonical" href="${h(origin + route)}"><link rel="icon" href="/favicon.svg">
<link rel="stylesheet" href="/study-prep/style.css">${script}</head>
<body class="practice-body"><main class="practice-shell"><nav class="practice-nav" aria-label="Study navigation">
<a class="practice-brand" href="/">${brand}</a><a href="/past-papers">Past Papers</a><a href="/tools">Tools</a>
</nav><h1>${h(title)}</h1><p class="practice-lead">${h(intro)}</p>${body}</main></body></html>\n`;

export function referencePages(cycle,brand,origin) {
    const pages = [];
    const topics = cycle === 'lc' ? topicPages : [];
    const add = (path,title,intro,body) => pages.push({path,html:shell(brand,origin,path,title,intro,body)});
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
            `<p><a href="${h(source)}">SEC schedule source</a></p><p><a href="${h(sectionLink('exams','year='+year))}">Personalise my timetable</a></p>`);
    }
    for (const [subject,slug,title,intro,tips] of topics) {
        const archive = 'https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@main/';
        const examples = (topicExamples[subject] || []).map(([,label,page,paper,scheme]) =>
            `<li><a href="${h(archive+paper+'#page='+page)}">${h(label)}</a> · <a href="${h(archive+scheme)}">Marking scheme</a></li>`).join('');
        add('/leaving-cert/'+subject+'/'+slug+'/','Leaving Cert '+title+' questions',intro,
            `<h2>What to practise</h2><ul>${tips.map(tip => '<li>'+h(tip)+'</li>').join('')}</ul>
            <h2>Official past questions</h2><ul>${examples}</ul>
            <p><a href="${h(sectionLink('questions','subject='+subject+'&topic='+encodeURIComponent(title)))}">Find past papers and marking schemes</a></p>`);
    }
    return pages;
}
