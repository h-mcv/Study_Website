import {tools} from './catalog.js';

export const sectionLinks = {
    today:'/study?section=today',
    mistakes:'/study?section=mistakes',
    syllabus:'/classes?section=syllabus',
    questions:'/past-papers?section=questions',
    mock:'/past-papers?section=mock',
    marking:'/past-papers?section=marking',
    coursework:'/tests-and-exams?section=coursework',
    exams:'/tests-and-exams?section=exams',
    readiness:'/insights?section=readiness',
    ideas:'/feature-requests',
    marks:'/tools/marks-needed-calculator',
    oral:'/tools/oral-practice',
    listening:'/tools/listening-practice',
    biology:'/tools/biology-diagram-trainer'
};

const integratedTools = {
    'marks-needed-calculator':['Marks-needed calculator','Organisation','Calculate the written mark you need after other assessments.','lc','marks'],
    'oral-practice':['Oral practice','Languages','Practise answering Irish and modern language oral questions.','','oral'],
    'listening-practice':['Listening practice','Languages','Replay clips, check your answers and save vocabulary.','','listening']
};

export function nativeTools(cycle) {
    return Object.fromEntries(Object.entries({
        ...tools,
        ...integratedTools,
        'biology-diagram-trainer':[...tools['biology-diagram-trainer'],'','biology']
    }).filter(([,tool]) => !tool[3] || tool[3] === cycle));
}

export function sectionLink(section, search = '') {
    const target = sectionLinks[section];
    return search ? target + (target.includes('?') ? '&' : '?') + search.replace(/^[?&]/, '') : target;
}
