import {curriculumTransitions,findCurriculumSubject,redevelopmentScheduleUrl,resolveCurriculum,resolveCurriculumAssessment} from '../../data/curriculum-cohorts.ts';
export const topics = {
    maths: ['Differentiation', 'Integration', 'Trigonometry', 'Probability', 'Complex numbers', 'Sequences', 'Statistics'],
    physics: ['Mechanics', 'Electricity', 'Waves', 'Light', 'Heat', 'Modern physics'],
    economics: ['Elasticity', 'Supply and demand', 'Market structures', 'National income', 'Inflation'],
    biology: ['Enzymes', 'Genetics', 'Ecology', 'Photosynthesis', 'Respiration', 'Cells'],
    chemistry: ['Chemical equilibrium', 'Organic chemistry', 'Bonding', 'Titration', 'Rates of reaction'],
    english: ['Comparative', 'Poetry', 'Comprehension', 'Composition']
};
export const topicAliases = {
    mechanics: ['acceleration', 'momentum', 'newton', 'velocity'], electricity: ['resistance', 'current', 'ohm', 'voltage'],
    differentiation: ['differentiate', 'derivative', 'rate of change', 'stationary point'],
    integration: ['integrate', 'integral', 'area under'], elasticity: ['elasticity', 'inelastic', 'elastic demand'],
    'chemical equilibrium': ['equilibrium constant', 'le chatelier'], enzymes: ['enzyme', 'enzymes']
};
export const cohortSource=redevelopmentScheduleUrl;
const referenceSubjectIds:Readonly<Record<string,string>>={'lc-mathematics':'maths','lc-construction-technology':'construction-studies'};
export const firstRevisedExam:Readonly<Record<string,number>>=Object.freeze(Object.fromEntries(curriculumTransitions.map(t=>[referenceSubjectIds[t.subjectId]??t.subjectId.slice(3),t.firstRevisedExamYear])));
export const courseworkSource = 'https://scoilpol.ie/Downloads/Examinations/2027/LeavingCertificateExaminationProvisionalSchedule_of_Examination-and_Completion_Dates_2026.2027.pdf';
export const courseworkDates: [string,string,string][] = [
    ['physics','Physics in Practice Investigation','2026-12-11'], ['economics','Economics Research Study','2026-12-18'],
    ['physical-education','Physical Activity Report','2026-12-18'], ['dcg','DCG Practical Coursework','2027-01-15'],
    ['classical-studies','Classical Studies Research Study','2027-01-15'], ['biology','Biology in Practice Investigation','2027-02-26'],
    ['lcvp','Link Modules Portfolio','2027-02-26'], ['engineering','Engineering Project','2027-03-05'],
    ['business','Business Alive Investigative Study','2027-03-12'], ['computer-science','Computer Science Project','2027-03-16'],
    ['physical-education','Performance Assessment','2027-03-19'], ['technology','Technology Coursework','2027-03-19'],
    ['applied-maths','Mathematical Modelling Project','2027-04-09'], ['art','Art Practical Coursework','2027-04-16'],
    ['chemistry','Chemistry in Practice Investigation','2027-04-23'], ['history','History Research Study','2027-04-30'],
    ['geography','Geographical Investigation','2027-04-30'], ['agricultural-science','Agricultural Science Investigation','2027-04-30'],
    ['politics-society','Citizenship Project','2027-04-30'], ['construction-studies','Construction Studies Project','2027-04-30']
];
export const examSources = {
    lc: 'https://www.examinations.ie/misc-doc/EN-EX-95475436.pdf',
    jc: 'https://www.examinations.ie/misc-doc/EN-EX-90634608.pdf'
};
type HistoricalExam=[number,string,string,string,string,string?];
type PublishedExam=[string,string,string,string,string,string?];
const pastLc:HistoricalExam[] = [
    [3,'english','English Paper 1','09:30','12:20'], [3,'home-economics','Home Economics','14:00','16:30'],
    [4,'english','English Paper 2','14:00','17:20'], [5,'geography','Geography','09:30','12:20'],
    [5,'maths','Mathematics Paper 1','14:00','16:30'], [8,'maths','Mathematics Paper 2','09:30','12:00'],
    [9,'biology','Biology','14:00','17:00'], [10,'history','History','14:00','16:50'],
    [12,'art','Art Visual Studies','14:00','16:30'], [15,'agricultural-science','Agricultural Science','14:00','16:30'],
    [16,'chemistry','Chemistry','14:00','17:00'], [17,'physics','Physics','09:30','12:30'],
    [17,'accounting','Accounting','14:00','17:00'], [18,'dcg','Design and Communication Graphics','09:30','12:30'],
    [19,'economics','Economics','09:30','12:00'], [19,'physical-education','Physical Education','14:00','16:30'],
    [4,'engineering','Engineering (Ordinary)','09:30','12:00','ordinary'], [4,'engineering','Engineering (Higher)','09:30','12:30','higher'],
    [5,'maths','Mathematics (Foundation)','14:00','16:30','foundation'],
    [8,'irish','Irish Paper 1 (Higher)','14:00','16:20','higher'], [8,'irish','Irish Paper 1 (Ordinary)','14:00','15:50','ordinary'],
    [8,'irish','Irish (Foundation)','14:00','16:20','foundation'], [9,'irish','Irish Paper 2 (Higher)','09:30','12:35','higher'],
    [9,'irish','Irish Paper 2 (Ordinary)','09:30','11:50','ordinary'],
    [10,'french','French Written','09:30','12:00'], [10,'french','French Aural','12:10','12:50'],
    [11,'business','Business (Ordinary)','09:30','12:00','ordinary'], [11,'business','Business (Higher)','09:30','12:30','higher'],
    [11,'construction-studies','Construction Studies (Ordinary)','14:00','16:30','ordinary'], [11,'construction-studies','Construction Studies (Higher)','14:00','17:00','higher'],
    [12,'german','German Written','09:30','12:00'], [12,'german','German Aural','12:10','12:50'],
    ...([['polish','Polish'],['lithuanian','Lithuanian'],['portuguese','Portuguese'],['mandarin-chinese','Mandarin Chinese']] as [string,string][]).flatMap(([subject,name]):HistoricalExam[] =>
        [[15,subject,name+' Written','09:30','12:00'],[15,subject,name+' Aural','12:10','12:50']]),
    [15,'hebrew','Hebrew Studies','09:30','12:30'], [15,'ancient-greek','Ancient Greek','09:30','12:30'],
    [16,'spanish','Spanish Written','09:30','12:00'], [16,'spanish','Spanish Aural','12:10','12:50'],
    [17,'physics-chemistry','Physics and Chemistry','09:30','12:30'], [18,'music','Music Listening (Core)','13:30','15:00'],
    [18,'music','Music Composing','15:15','16:45'], [18,'music','Music Listening (Higher elective)','17:00','17:45','higher'],
    [22,'italian','Italian Written','09:30','12:00'], [22,'italian','Italian Aural','12:10','12:50'],
    [22,'russian','Russian Written','09:30','12:00'], [22,'russian','Russian Aural','12:10','12:50'],
    [22,'classical-studies','Classical Studies','14:00','16:30'], [22,'latin','Latin','14:00','17:00'],
    [22,'technology','Technology (Ordinary)','14:00','16:00','ordinary'], [22,'technology','Technology (Higher)','14:00','16:30','higher'],
    [23,'japanese','Japanese Written','09:30','12:00'], [23,'japanese','Japanese Aural','12:10','12:50'],
    [23,'politics-society','Politics and Society','09:30','12:00'], [23,'arabic','Arabic','09:30','12:30'],
    [23,'religious-education','Religious Education (Ordinary)','14:00','16:00','ordinary'],
    [23,'religious-education','Religious Education (Higher)','14:00','16:30','higher'],
    [23,'applied-maths','Applied Mathematics','14:00','16:30']
];
const pastJc:HistoricalExam[] = [
    [3,'english','English','09:30','11:30'], [3,'religious-education','Religious Education','13:30','15:30'],
    [4,'irish','Irish T1 or T2 (including aural)','09:30','11:30'], [4,'geography','Geography','13:30','15:30'],
    [5,'history','History','09:30','11:30'], [5,'maths','Mathematics','13:30','15:30'],
    [8,'science','Science','09:30','11:30'], [8,'business','Business Studies','13:30','15:30'],
    [9,'dcg','Graphics','09:30','11:30'], [9,'italian','Italian (including aural)','09:30','11:30'],
    [9,'french','French (including aural)','13:30','15:30'], [10,'home-economics','Home Economics','09:30','11:00'],
    [10,'spanish','Spanish (including aural)','13:30','15:30'], [11,'german','German (including aural)','09:30','11:30'],
    [11,'construction-studies','Wood Technology','13:30','15:00'], [12,'jewish-studies','Jewish Studies','09:30','11:30'],
    [12,'music','Music','09:30','11:00'], [12,'engineering','Engineering','13:30','15:00'],
    [12,'classical-studies','Classics','13:30','15:30'], [15,'technology','Applied Technology','09:30','11:00']
];
const provisionalLc:PublishedExam[] = [
    ['lcvp','Link Modules Written Examination','2027-04-28','10:00','12:30'],
    ['computer-science','Computer Science Sections A and B','2027-05-19','09:30','11:00'],
    ['computer-science','Computer Science Section C','2027-05-19','11:30','12:30']
];
export function officialExams(cycle:'lc'|'jc', year:number) {
    const rows:PublishedExam[] = cycle === 'lc' && year === 2027 ? provisionalLc :
        year === 2026 ? (cycle === 'lc' ? pastLc : pastJc).map(([n,subject,title,start,end,level]) => [subject,title,'2026-06-' + String(n).padStart(2,'0'),start,end,...(level?[level]:[])] as PublishedExam) : [];
    return rows.map(([subject,title,date,start,end,level], index) => ({id: cycle + year + '-' + index,subject,title,date,start,end,level}));
}

export type TopicExample=[string,string,number,string,string];
export const topicExamples:Record<string,TopicExample[]> = {
    maths: [['Differentiation','2025 Paper 1, Higher Level, Question 2(a)',6,'lc/maths/2025/paper-paper-one-higher-level-ev.pdf','lc/maths/2025/marking-scheme-higher-level.pdf'],
        ['Differentiation','2025 Paper 1, Higher Level, Question 9(a)',22,'lc/maths/2025/paper-paper-one-higher-level-ev.pdf','lc/maths/2025/marking-scheme-higher-level.pdf']],
    physics: [['Mechanics','2025 Higher Level, Question 2',3,'lc/physics/2025/paper-higher-level-ev.pdf','lc/physics/2025/sec-marking-schemes/LC021ALP000EV.pdf']],
    economics: [['Elasticity','2025 Higher Level, price elasticity part (b)(ii)',27,'lc/economics/2025/paper-higher-level-ev.pdf','lc/economics/2025/sec-marking-schemes/LC034ALP000EV.pdf']]
};
const spanish = 'https://curriculumonline.ie/getmedia/07bbdb0e-e958-4eac-8629-31557e34bac0/SCSEC32_Spanish_syllabus_eng.pdf#page=25';
const french = 'https://curriculumonline.ie/getmedia/52ac0a4a-562b-410a-83f3-02fa2d666f9e/SCSEC15_French_syllabus_eng.pdf#page=25';
export type AssessmentPreset={written:number;other:[string,number][];source:string};
export function assessmentPreset(subject:string, year:number, level:string):AssessmentPreset|null {
    if(!Number.isInteger(year)||!['H','O','common'].includes(level))return null;
    const known=findCurriculumSubject('lc',subject);
    if(known){
        const resolution=resolveCurriculum('lc',known.id,year);
        const verified=resolveCurriculumAssessment(resolution,level);
        if(verified){
            const written=verified.components.filter(c=>c.kind==='written').reduce((n,c)=>n+c.weightPercent,0);
            return {written,other:verified.components.filter(c=>c.kind==='additional').map(c=>[c.label,c.weightPercent]),source:verified.sourceUrl};
        }
        // Never apply old assessment percentages to a revised or uncertain cohort.
        if(resolution.transition&&year>=resolution.transition.firstRevisedExamYear)return null;
        if(known.schedule&&year>=known.schedule.year+2)return null;
    }
    if(level==='common')return null;
    if (['spanish','french','german','italian','russian'].includes(subject) && year >= 2026 && year <= 2029) return {
        written: 55, other: [['Oral', level === 'H' ? 25 : 20], ['Aural', level === 'H' ? 20 : 25]], source: subject === 'spanish' ? spanish : subject === 'french' ? french : known?.officialUrl ?? french
    };
    // Weightings stated in the current syllabus or specification for each.
    const stated:Record<string,[number,string,number,number]> = {
        irish:[60,'Oral (Béaltriail)',40,2029],history:[80,'Research study',20,2028],dcg:[60,'Student assignment',40,2028],
        technology:[50,'Project',50,2029],'religious-education':[80,'Coursework',20,2029],'politics-society':[80,'Citizenship project',20,2029],
        'classical-studies':[80,'Research study',20,2029],'applied-maths':[80,'Modelling project',20,2029],'computer-science':[70,'Coursework',30,2028]
    };
    if (known && Object.hasOwn(stated,subject)) {
        const [written,label,weight,last] = stated[subject]!;
        return year >= 2026 && year <= last ? {written,other:[[label,weight]],source:known.officialUrl} : null;
    }
    const fullWritten = ['english','maths','accounting'];
    if (fullWritten.includes(subject) && year >= 2026 && year <= (subject === 'accounting' ? 2027 : 2028)) {
        const slug = subject === 'maths' ? 'mathematics' : subject;
        return {written:100,other:[],source:'https://www.curriculumonline.ie/senior-cycle/senior-cycle-subjects/'+slug+'/'};
    }
    const published:Record<string,[number,[string,number][],number,string]> = {
        art:[30,[['Practical coursework',50],['Invigilated exam',20]],2029,'https://www.curriculumonline.ie/senior-cycle/senior-cycle-subjects/art/assessment%20for%20certification/'],
        economics:[80,[['Research study',20]],2029,'https://www.curriculumonline.ie/getmedia/bb757072-78d6-46a2-bb06-ee8d66dc7ed8/LCEconomics_GL_1119.pdf#page=4'],
        'physical-education':[50,[['Physical activity project',20],['Performance assessment',30]],2027,'https://curriculumonline.ie/senior-cycle/senior-cycle-subjects/physical-education-specification/assessment/']
    };
    if (Object.hasOwn(published,subject)) {
        const [written,other,last,source] = published[subject]!;
        if (year >= 2026 && year <= last) return {written,other,source};
    }
    if (['physics','biology','chemistry','business'].includes(subject) && year === 2026) {
        return {written:100,other:[],source:'https://www.gov.ie/en/department-of-education/publications/information-for-schools-on-delivering-revised-and-new-specifications/'};
    }
    return null;
}

export type LanguageLesson=[string,string,string,string,string,string[],string,string];
export const languages:Record<string,[string,string,LanguageLesson[]]> = {
    irish: ['Irish','ga-IE', [
        ['School','Cén t-ábhar is fearr leat ar scoil agus cén fáth?','Tá an leabharlann ar oscailt óna naoi go dtí a cúig.','The library is open from nine until five.','What time does the library close?',['five','5','5 pm'],'ar oscailt','open'],
        ['Free time','Cad a dhéanann tú i do chuid ama saor?','Imrím peil le mo chairde gach Satharn.','I play football with my friends every Saturday.','On which day do they play?',['saturday'],'gach Satharn','every Saturday']]],
    spanish: ['Spanish','es-ES', [
        ['School','¿Qué asignatura te gusta más y por qué?','La biblioteca abre a las nueve y cierra a las cinco.','The library opens at nine and closes at five.','What time does the library close?',['five','5','5 pm'],'cierra','closes'],
        ['Free time','¿Qué sueles hacer los fines de semana?','El sábado juego al fútbol con mis amigos.','On Saturday I play football with my friends.','On which day do they play?',['saturday'],'el sábado','on Saturday']]],
    french: ['French','fr-FR', [
        ['School','Quelle est ta matière préférée et pourquoi ?', 'La bibliothèque ouvre à neuf heures et ferme à dix-sept heures.','The library opens at nine and closes at five in the afternoon.','What time does the library close?',['five','5','5 pm','17 00'],'ferme','closes'],
        ['Free time','Que fais-tu pendant le week-end ?', 'Le samedi, je joue au football avec mes amis.','On Saturday I play football with my friends.','On which day do they play?',['saturday'],'le samedi','on Saturday']]],
    german: ['German','de-DE', [
        ['School','Was ist dein Lieblingsfach und warum?', 'Die Bibliothek öffnet um neun und schließt um siebzehn Uhr.','The library opens at nine and closes at five in the afternoon.','What time does the library close?',['five','5','5 pm','17 00'],'schließt','closes'],
        ['Free time','Was machst du am Wochenende?', 'Am Samstag spiele ich Fußball mit meinen Freunden.','On Saturday I play football with my friends.','On which day do they play?',['saturday'],'am Samstag','on Saturday']]],
    italian: ['Italian','it-IT', [
        ['School','Qual è la tua materia preferita e perché?', 'La biblioteca apre alle nove e chiude alle cinque.','The library opens at nine and closes at five.','What time does the library close?',['five','5','5 pm'],'chiude','closes'],
        ['Free time','Che cosa fai nel fine settimana?', 'Il sabato gioco a calcio con i miei amici.','On Saturday I play football with my friends.','On which day do they play?',['saturday'],'il sabato','on Saturday']]]
};
