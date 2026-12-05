import {prepEvent, prepOpened} from './analytics.js';
import {escape as h, dateKey, daysTo, day, assessmentGrade, examCalendar} from './model.js';
import {courseworkDates, courseworkSource} from './content.js';
import {field, input, select, submit, download, external} from './components.js';
import {format, expression, polynomial, parseMatrix, matrixOperation, distribution, balanceEquation} from './math.js';
import {irishVerbs, irishForms, spanishForms} from './verbs.js';
import {drawPlot, circuitPlot, lensPlot} from './plots.js';
import {simulationForms, simulationHandlers, diagramOptions, biologyFields, drawBiology, checkBiology} from './simulations.js';

const text = (label,name,value='',attrs='') => field(label,input(name,'text',`required value="${h(value)}" ${attrs}`));
const num = (label,name,value,attrs='') => field(label,input(name,'number',`required value="${h(value)}" ${attrs}`));
const date = (label,name,value='') => field(label,input(name,'date',`required value="${h(value)}"`));
const choice = (label,name,values,selected) => field(label,select(name,values.map(item => Array.isArray(item) ? item : [item,item]),selected));
const area = (label,name,value='',required=true) => field(label,`<textarea rows="4" name="${name}" maxlength="3000" ${required ? 'required' : ''}>${h(value)}</textarea>`);
const act = (label, action) => `<button type="button" class="button" data-action="${action}">${h(label)}</button>`;
const setWorkPrompts = {
    bach:['Bach · BWV 78','Where does the upper voice introduce the chorale melody? Describe the texture in the surrounding parts.'],
    tchaikovsky:['Tchaikovsky · Romeo and Juliet','Compare the love theme with the conflict material. Identify one change in instrumentation and its effect.'],
    barry:['Gerald Barry · Piano Quartet','Choose an extract. Describe how two instruments share or pass a rhythmic idea.'],
    queen:['Queen · Bohemian Rhapsody','Identify a clear change in section. Compare the vocal texture and accompaniment on either side.'],
    mozart:['Mozart · Piano Concerto No. 23','Compare a piano entry with the preceding orchestral passage. Identify a melodic or textural feature in each.'],
    berlioz:['Berlioz · Symphonie Fantastique','Identify a moment where instrumentation establishes the character of the movement. Explain how it works.'],
    deane:['Raymond Deane · Seachanges','Identify a recurring figure. Compare its register, texture or instrumentation in two appearances.'],
    beatles:['The Beatles · Sgt. Pepper set songs','Identify one production or instrumentation choice and explain its effect on the song.']
};
const styleCanvas = (label, id = 'plot') => `<canvas width="640" height="360" id="${id}" role="img" aria-label="${h(label)}"></canvas>`;
const docLink = 'https://www.gov.ie/en/department-of-education/circulars/prescribed-material-for-the-leaving-certificate-irish-examination-in-june-2027-and-june-2028/';
const caoLink = 'https://www.cao.ie/index.php?page=courses';
const table = (heads, rows) => '<div class="practice-table"><table><thead><tr>' + heads.map(label => '<th scope="col">'+h(label)+'</th>').join('') +
    '</tr></thead><tbody>' + rows.map(row => '<tr>'+row.map(value => '<td>'+h(value)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const lineItems = text => String(text || '').split('\n').map(line => line.trim()).filter(Boolean);
const checkText = (message) => { throw new Error(message); };

const forms = {
    ...simulationForms,
    'biology-diagram-trainer': () => choice('Diagram','diagram',diagramOptions,'cell') + '<div data-biology></div>',
    'music-theory-trainer': () => choice('Exercise','exercise',[['melody','Melody dictation'],['rhythm','Rhythm dictation'],['cadence','Cadence recognition'],['set','Set-work listening']],'melody') +
        '<p data-theory-prompt>Enter scale degrees 1–8 separated by spaces. The first note is the tonic.</p>' +
        text('Your answer','answer','','maxlength="160"') + act('Play / replay','play') + act('New exercise','new') +
        '<div data-set-work hidden>' +
        choice('Prescribed work','work',Object.entries(setWorkPrompts).map(([id,[label]])=>[id,label]),'bach') +
        `<p data-work-prompt>${h(setWorkPrompts.bach[1])}</p>
         <p>${external('Check the prescribed works for your exam cohort','https://www.curriculumonline.ie/senior-cycle/senior-cycle-subjects/music/')}.</p>` +
        field('Local set-work audio',input('audio','file','accept="audio/*"')) + '<audio controls></audio><p>Identify the instrumentation, texture and one musical feature. Give the timestamps that support your answers.</p></div>',
    'exam-countdown': () => date('Exam date','exam') + '<p><a data-native-study-link href="/tests-and-exams?section=exams">Open the exam timetable</a></p>',
    'grade-boundaries': cycle => num('Percentage','score',75,'min="0" max="100" step="any"') + choice('Grade scale','level',[['H','Leaving Cert Higher'],['O','Leaving Cert Ordinary'],['jc','Junior Cycle']],cycle === 'jc' ? 'jc' : 'H'),
    'exam-time-allocation': () => num('Exam minutes','time',180,'min="1" max="600"') + num('Reading and review minutes','reserve',15,'min="0" max="599"') +
        text('Marks per question (comma-separated)','marks','30, 40, 50','maxlength="300"'),
    'printable-study-timetable': () => date('Week starting','start',dateKey()) + area('Topics or subjects, one per line','topics','Maths\nEnglish\nBiology') +
        choice('Study days','days',[[5,'Five days'],[6,'Six days'],[7,'Seven days']],5) + num('Blocks per day','blocks',2,'min="1" max="8"') +
        num('Minutes per block','minutes',25,'min="5" max="180"'),
    'study-catch-up-planner': () => date('Start date','start',dateKey()) + date('Finish by','end') + area('Topics in priority order, one per line','topics','Differentiation\nProbability\nTrigonometry') +
        num('Minutes per topic','minutes',25,'min="5" max="180"') + num('Available minutes per day','daily',45,'min="5" max="480"'),
    'essay-planner': () => area('Essay question','question') + area('Thesis','thesis') + area('Arguments and evidence, one point per line','points') +
        area('Conclusion','conclusion','',false),
    'pomodoro-timer': () => num('Focus length (minutes)','focus',25,'min="1" max="180"') + num('Break length (minutes)','rest',5,'min="1" max="60"') +
        act('Pause or resume','pause') + act('Reset','reset') + '<p class="timer-display" role="timer" aria-label="Time remaining">25:00</p>',
    'bibliography-generator': () => choice('Source type','type',['Book','Website'],'Book') + text('Author or organisation','author','', 'maxlength="150"') +
        text('Publication year or n.d.','year','', 'maxlength="12"') + text('Title','title','', 'maxlength="250"') +
        field('Publisher or website name',input('publisher','text','maxlength="180"')) + field('Website URL',input('url','url','maxlength="500"')) +
        field('Access date (website)',input('accessed','date',`value="${dateKey()}"`)),
    'coursework-deadlines': () => choice('Coursework subject','subject',[['all','All subjects'],...courseworkDates.map(([id]) => id).filter((id,i,all) => all.indexOf(id) === i).map(id => [id,id.replaceAll('-',' ')])],'all'),
    'subject-choice-adviser': () => area('Subject | interest (1–5) | confidence (1–5), one per line','subjects','Biology | 5 | 4\nChemistry | 4 | 4\nHistory | 3 | 2') +
        area('Subjects required for courses you are considering, one per line','required','',false) +
        '<p>Enter subjects your school offers. Use the relevant college course page to check entry requirements before choosing.</p>',
    'cao-eligibility-checker': () => area('My grades, one per line (subject | grade)','grades','Maths | H4\nEnglish | O3\nIrish | O4') +
        area('Accepted grades for each required subject (subject | grades separated by commas)','required','Maths | H1,H2,H3,H4,H5\nEnglish | O1,O2,O3,O4,H1,H2,H3,H4,H5,H6,H7') +
        `<p>Enter the subject requirements from the institution, including every accepted grade. ${external('Find courses on CAO',caoLink)}.</p>`,
    'irish-verb-conjugator': () => choice('Irregular verb','verb',irishVerbs,'bí') + '<p>Shows affirmative independent third-person singular forms.</p>',
    'spanish-verb-conjugator': () => text('Infinitive','verb','hablar','maxlength="40"') + choice('Tense','tense',['present','preterite','imperfect','future'],'present') +
        '<label><input type="checkbox" name="regular" checked> Apply regular endings to other verbs</label>',
    'sraith-pictiur-randomiser': () => num('Number of prescribed sequences in your pack','count',10,'min="2" max="30"') +
        `<p>${external('Official 2027 and 2028 Irish prescribed material',docLink)}. Use the order in your own exam-year pack.</p>`,
    'graph-plotter': () => text('f(x)','fn','x^2-3x+2','maxlength="200"') + num('Minimum x','xmin',-5,'step="any"') +
        num('Maximum x','xmax',5,'step="any"') + num('Minimum y','ymin',-10,'step="any"') + num('Maximum y','ymax',20,'step="any"') +
        '<p>Use radians for trigonometry. Examples include sin(x), 2x, sqrt(x) and 1/x.</p>',
    'differentiation-calculator': () => text('Polynomial','fn','3x^2 - 2x + 5','maxlength="350"'),
    'integration-calculator': () => text('Polynomial','fn','3x^2 - 2x + 5','maxlength="350"') +
        field('Lower bound (optional)',input('from','number','step="any"')) + field('Upper bound (optional)',input('to','number','step="any"')),
    'matrix-calculator': () => area('Matrix A, rows on separate lines','a','1 2\n3 4') + area('Matrix B (for two-matrix operations)','b','2 0\n1 2',false) +
        choice('Operation','op',['add','subtract','multiply','transpose','determinant','inverse'],'multiply'),
    'probability-distribution': () => choice('Distribution','dist',['binomial','poisson'],'binomial') +
        num('Trials n (binomial only)','n',10,'min="0" max="1000"') + num('Success probability p or Poisson mean λ','p',.3,'min="0" max="1000" step="any"') +
        num('Outcome k','k',3,'min="0" max="1000"'),
    'chemical-equation-balancer': () => text('Unbalanced equation','equation','Fe + O2 -> Fe2O3','maxlength="240"') +
        '<p>Use capitalised element symbols. Neutral compounds and bracketed groups are supported.</p>',
    'circuit-simulator': () => choice('Connection type','circuit',['series','parallel'],'series') + num('Battery voltage (V)','v',9,'min="0" max="1000" step="any"') +
        num('Resistor R₁ (Ω)','r1',100,'min="0.001" max="1000000" step="any"') + num('Resistor R₂ (Ω)','r2',200,'min="0.001" max="1000000" step="any"'),
    'ray-diagram-simulator': () => choice('Lens','lens',['converging','diverging'],'converging') +
        num('Object distance (cm)','d',18,'min="0.1" max="500" step="any"') + num('Focal length magnitude (cm)','f',10,'min="0.1" max="500" step="any"') +
        num('Object height (cm)','height',3,'min="0.1" max="100" step="any"'),
    'economics-graph-generator': () => num('Demand intercept a','a',18,'min="0" step="any"') +
        num('Demand slope magnitude b','b',1.5,'min="0.001" step="any"') + num('Supply intercept c','c',3,'step="any"') +
        num('Supply slope d','d',.5,'min="0.001" step="any"') + '<p>Demand P = a − bQ. Supply P = c + dQ.</p>',
    'accounting-worksheet': () => num('Transactions','count',6,'min="1" max="20"'),
    'music-interval-trainer': () => choice('Your answer','guess',['Minor second','Major second','Minor third','Major third','Perfect fourth','Tritone','Perfect fifth','Minor sixth','Major sixth','Minor seventh','Major seventh','Octave'],'Perfect fifth') +
        act('Play / replay','play') + act('New interval','new'),
    'music-chord-trainer': () => choice('Your answer','guess',['Major','Minor','Diminished','Augmented'],'Major') + act('Play / replay','play') + act('New chord','new')
};

const handlers = {
    ...simulationHandlers,
    'biology-diagram-trainer': (data,component) => checkBiology(data.diagram,data,Number(component.getAttribute('year')) || undefined),
    'music-theory-trainer': (data,component) => component.checkTheory(data.answer),
    'exam-countdown': data => {
        const days = daysTo(data.exam);
        return days < 0 ? `That date passed ${-days} days ago.` : days === 0 ? 'The exam is today.' : `${days} days until ${data.exam}.`;
    },
    'grade-boundaries': data => assessmentGrade(+data.score,data.level) + ' at ' + data.score + '%.',
    'exam-time-allocation': data => {
        const marks = data.marks.split(',').map(mark => Number(mark.trim()));
        if (marks.length > 50 || marks.some(mark => !Number.isFinite(mark) || mark <= 0)) checkText('Enter one positive mark value per question.');
        const available = +data.time - +data.reserve;
        if (available <= 0) checkText('Leave some exam time for answering questions.');
        const total = marks.reduce((a,b) => a+b,0);
        const exact = marks.map(mark => mark/total*available);
        const allocation = exact.map(Math.floor);
        const remaining = available-allocation.reduce((a,b) => a+b,0);
        exact.map((value,i) => [i,value-allocation[i]]).sort((a,b) => b[1]-a[1]).slice(0,remaining).forEach(([i]) => allocation[i]++);
        return {html:table(['Question','Marks','Minutes'],marks.map((mark,i) => [i+1,mark,allocation[i]]))};
    },
    'printable-study-timetable': data => {
        const topics = lineItems(data.topics);
        if (!topics.length) checkText('Enter at least one subject or topic.');
        return {html:table(['Date',...Array.from({length:+data.blocks},(_,i) => 'Block '+(i+1))],
            Array.from({length:+data.days},(_,d) => [dateAt(data.start,d),...Array.from({length:+data.blocks},(_,b) =>
                topics[(d*+data.blocks+b)%topics.length] + ' · ' + data.minutes + ' min')]))};
    },
    'study-catch-up-planner': data => {
        const days = daysTo(data.end,data.start) + 1;
        if (days < 1 || days > 365) checkText('Choose an end date within 365 days of the start.');
        const capacity = Math.floor(+data.daily/+data.minutes);
        if (!capacity) checkText('Daily time must fit at least one topic.');
        const topics = lineItems(data.topics);
        if (!topics.length) checkText('Enter at least one topic.');
        const rows = topics.slice(0,days*capacity).map((topic,i) => [dateAt(data.start,Math.floor(i/capacity)),topic,data.minutes]);
        return {html:table(['Date','Topic','Minutes'],rows) + (rows.length < topics.length ? `<p>${topics.length - rows.length} topics did not fit. Add study time or shorten each block.</p>` : '')};
    },
    'essay-planner': data => ({printable:['Essay question','Thesis','Arguments and evidence','Conclusion'].map((label,i) =>
        label+'\n'+[data.question,data.thesis,lineItems(data.points).map((point,n)=> (n+1)+'. '+point).join('\n'),data.conclusion][i]).join('\n\n')}),
    'bibliography-generator': data => {
        const head = `${data.author.trim()} (${data.year.trim()}) ${data.title.trim()}.`;
        const publisher = data.publisher.trim() ? ' ' + data.publisher.trim()+'.' : '';
        if (data.type === 'Book') return head + publisher;
        if (!data.url || !data.accessed || !/^https?:\/\//i.test(data.url)) checkText('Enter the website URL and access date.');
        return head + publisher + ' Available at: ' + data.url + ' (Accessed: ' +
            new Intl.DateTimeFormat('en-IE',{dateStyle:'long',timeZone:'UTC'}).format(new Date(data.accessed)) + ').';
    },
    'coursework-deadlines': data => {
        const rows = courseworkDates.filter(([subject]) => data.subject === 'all' || subject === data.subject);
        return {html:`<p>Provisional 2027 dates. Schools may set earlier submission dates. ${external('SEC schedule',courseworkSource)}.</p>` +
            table(['Component','Completion date'],rows.map(([,title,date]) => [title,date])),
            calendar:rows.map(([,title,date],i) => ({title,date,id:date+'-'+i+'-'+title}))};
    },
    'subject-choice-adviser': data => {
        const rows = lineItems(data.subjects).map(line => line.split('|').map(value => value.trim()));
        if (!rows.length || rows.some(([name,interest,confidence]) => !name || !/^[1-5]$/.test(interest) || !/^[1-5]$/.test(confidence))) {
            checkText('Enter Subject | interest from 1 to 5 | confidence from 1 to 5.');
        }
        const needs = new Set(lineItems(data.required).map(label => label.toLowerCase()));
        const listed = new Set(rows.map(([label]) => label.toLowerCase()));
        const missing = [...needs].filter(name => !listed.has(name));
        const score = ([name,interest,confidence]) => 20*Number(needs.has(name.toLowerCase())) + 2*+interest + +confidence;
        return {html:table(['Subject','Interest','Confidence','Course requirement'],rows.toSorted((a,b)=>score(b)-score(a)).map(row => [...row,needs.has(row[0].toLowerCase()) ? 'Required for a course you entered' : ''] )) +
            (missing.length ? '<p>Required subjects missing from your school list: '+h(missing.join(', '))+'.</p>' : '')};
    },
    'cao-eligibility-checker': data => {
        const grades = new Map(lineItems(data.grades).map(line => line.split('|').map(item => item.trim().toUpperCase())));
        const requirements = lineItems(data.required).map(line => line.split('|').map(item => item.trim()));
        if (!requirements.length || [...grades.entries()].some(([subject,grade]) => !subject || !/^[HO][1-8]$/.test(grade || '')) ||
            requirements.some(([subject,allowed]) => !subject || !allowed || allowed.split(',').some(g => !/^[HO][1-8]$/.test(g.trim().toUpperCase())))) {
            checkText('Use subject | grade for your grades, and subject | accepted grades for each requirement.');
        }
        const rows = requirements.map(([subject,allowed]) => {
            const grade = grades.get(subject.toUpperCase());
            const matched = allowed.split(',').map(item => item.trim().toUpperCase()).includes(grade);
            return [subject,grade || 'Missing',allowed,matched ? 'Meets entered requirement' : 'Check requirement'];
        });
        return {html:table(['Subject','Your grade','Accepted grades','Comparison'],rows) +
            `<p>Check matriculation, other entry conditions and points on the institution’s course page. ${external('CAO course search',caoLink)}.</p>`};
    },
    'irish-verb-conjugator': data => ({html:table(['Past','Present','Future'],[irishForms(data.verb)])}),
    'spanish-verb-conjugator': data => ({html:table(['Pronoun','Form'],
        ['yo','tú','él / ella / usted','nosotros','vosotros','ellos / ustedes'].map((pronoun,i) =>
            [pronoun, spanishForms(data.verb,data.tense,data.regular)[i]]))}),
    'sraith-pictiur-randomiser': (data,component) => {
        const count = +data.count;
        let number = 1+Math.floor(Math.random()*count);
        if (number === component.lastSequence) number = number%count+1;
        component.lastSequence = number;
        return `Practise sequence ${number}. Describe what happens in each picture, then connect the events in order.`;
    },
    'graph-plotter': data => {
        const axes = Object.fromEntries(['xmin','xmax','ymin','ymax'].map(key => [key,+data[key]]));
        if (axes.xmax <= axes.xmin || axes.ymax <= axes.ymin || Object.values(axes).some(n => Math.abs(n)>1e8)) checkText('Use increasing x and y bounds within ±100 million.');
        const fn = expression(data.fn);
        return {html:styleCanvas('Graph of f(x)') + table(['x','f(x)'],[0,.25,.5,.75,1].map(f => {
            const x = axes.xmin+(axes.xmax-axes.xmin)*f;
            return [format(x),format(fn(x))];
        })),draw:canvas => drawPlot(canvas,{...axes,series:[fn]})};
    },
    'differentiation-calculator': data => calculus(data,'differentiate'),
    'integration-calculator': data => calculus(data,'integrate'),
    'matrix-calculator': data => {
        const oneMatrix = ['transpose','determinant','inverse'].includes(data.op);
        const result = matrixOperation(parseMatrix(data.a),oneMatrix ? null : parseMatrix(data.b),data.op);
        return {html:table(result[0].map((_,i) => data.op === 'determinant' ? 'Determinant' : 'Column '+(i+1)),result.map(row => row.map(format)))};
    },
    'probability-distribution': data => {
        const result = distribution(data.dist,+data.n,+data.p,+data.k);
        return {html:table(['Measure','Value'],[['P(X = k)',result.exact],['P(X ≤ k)',result.cumulative],['Mean',result.mean],['Variance',result.variance]].map(([label,n]) => [label,format(n)]))};
    },
    'chemical-equation-balancer': data => balanceEquation(data.equation),
    'circuit-simulator': data => {
        const v=+data.v,r1=+data.r1,r2=+data.r2,parallel=data.circuit === 'parallel';
        const equivalent=parallel ? 1/(1/r1+1/r2) : r1+r2;
        const total=v/equivalent;
        const currents=parallel ? [v/r1,v/r2] : [total,total];
        return {html:styleCanvas(data.circuit+' resistor circuit') + table(['Measure','Value'],
            [['Equivalent resistance',format(equivalent)+' Ω'],['Total current',format(total)+' A'],
                ...currents.map((current,i) => ['R'+(i+1),format(current)+' A · '+format(current*[r1,r2][i])+' V'])]),
            draw:canvas => circuitPlot(canvas,parallel)};
    },
    'ray-diagram-simulator': data => {
        const d=+data.d,f=+data.f*(data.lens === 'diverging' ? -1 : 1),height=+data.height;
        const distance = d === f ? Infinity : 1/(1/f-1/d);
        const detail = Number.isFinite(distance) ? (distance > 0 ? 'Real and inverted' : 'Virtual and upright') +
            ' · image distance '+format(distance)+' cm · image height '+format(Math.abs(distance/d*height))+' cm.' : 'Outgoing rays are parallel. The image is at infinity.';
        return {html:styleCanvas('Thin-lens ray diagram')+'<p>'+h(detail)+'</p>',draw:canvas=>lensPlot(canvas,d,f,height)};
    },
    'economics-graph-generator': data => {
        const a=+data.a,b=+data.b,c=+data.c,d=+data.d;
        const q=(a-c)/(b+d),p=a-b*q;
        const xmax=Math.max(1,a/b,q*1.35),ymax=Math.max(1,a,c+d*xmax)*1.12,ymin=Math.min(0,c);
        return {html:styleCanvas('Demand in green, supply in orange') +
            `<p>Demand is green. Supply is orange. ${q>=0 && p>=0 ? 'Equilibrium quantity '+format(q)+' and price '+format(p)+'.' : 'No equilibrium at non-negative quantity and price.'}</p>`,
            draw:canvas=>drawPlot(canvas,{xmin:0,xmax,ymin,ymax,series:[x=>a-b*x,x=>c+d*x],xlabel:'Quantity',ylabel:'Price'})};
    },
    'accounting-worksheet': data => worksheet(+data.count),
    'music-interval-trainer': (data,component) => component.checkMusic(data.guess),
    'music-chord-trainer': (data,component) => component.checkMusic(data.guess)
};

function dateAt(start,index) { return new Date(Date.parse(start)+index*day).toISOString().slice(0,10); }
function calculus(data,mode) {
    const {answer,steps,terms} = polynomial(data.fn,mode);
    let definite = '';
    if (mode === 'integrate' && (data.from !== '' || data.to !== '')) {
        if (data.from === '' || data.to === '') checkText('Enter both bounds for a definite integral.');
        const integral = x => [...terms].reduce((sum,[power,coefficient])=>sum+coefficient*x**power,0);
        const result = integral(+data.to)-integral(+data.from);
        if (!Number.isFinite(result)) checkText('Use smaller bounds to calculate a finite result.');
        definite = '<p>Definite integral = '+h(format(result))+'</p>';
    }
    return {html:'<strong>'+h(answer)+'</strong><ol>'+steps.map(step=>'<li>'+h(step)+'</li>').join('')+'</ol>'+definite};
}

function worksheet(count) {
    const transactions = [
        ['Owner brings cash into the business','Cash','Capital'],['Paid rent in cash','Rent Expense','Cash'],
        ['Bought equipment on credit','Equipment','Trade Payables'],['Paid a supplier in cash','Trade Payables','Cash'],
        ['Made a cash sale','Cash','Sales'],['Sold goods on credit','Trade Receivables','Sales'],
        ['Customer settled an invoice by bank transfer','Bank','Trade Receivables'],['Paid wages by bank transfer','Wages Expense','Bank']
    ];
    const rows = Array.from({length:count},(_,i) => [i+1,...transactions[Math.floor(Math.random()*transactions.length)],(10+Math.floor(Math.random()*190))*5]);
    return {html:table(['#','Transaction','Amount (€)','Debit','Credit'],rows.map(([i,desc,,,amount])=>[i,desc,amount,'____________','____________'])) +
        '<details><summary>Answer key</summary>'+table(['#','Debit','Credit','Amount (€)'],rows.map(([i,,debit,credit,amount])=>[i,debit,credit,amount]))+'</details>'};
}

class StudyPractice extends HTMLElement {
    connectedCallback() {
        if (this.initialized) return;
        this.initialized = true;
        this.tool = this.getAttribute('tool');
        this.cycle = this.getAttribute('cycle') || 'lc';
        if (!Object.hasOwn(forms,this.tool)) return;
        prepOpened(this.tool);
        this.classList.add('prep-panel');
        this.innerHTML = `<form class="prep-form">${forms[this.tool](this.cycle)}${submit(this.actionLabel())}</form>
            <div class="practice-output" aria-live="polite"></div><p class="prep-status" role="status"></p>`;
        this.form = this.querySelector('form');
        this.output = this.querySelector('.practice-output');
        this.message = this.querySelector('.prep-status');
        this.addEventListener('submit', this.handleSubmit);
        this.addEventListener('click', this.handleClick);
        this.addEventListener('change', this.handleChange);
        if (this.tool === 'biology-diagram-trainer') this.updateDiagram();
        if (this.tool === 'coursework-deadlines') this.form.requestSubmit();
    }

    matchesAccountData() { return this.initialized; }

    disconnectedCallback() {
        queueMicrotask(() => {
            if (this.isConnected) return;
            this.removeEventListener('submit',this.handleSubmit);
            this.removeEventListener('click',this.handleClick);
            this.removeEventListener('change',this.handleChange);
            if (this.localAudio) URL.revokeObjectURL(this.localAudio);
            clearInterval(this.interval);
            this.audio?.close().catch(() => {});
            this.initialized = false;
        });
    }

    actionLabel() {
        const labels = {
            'pomodoro-timer':'Start focus','coursework-deadlines':'Show deadlines',
            'exam-countdown':'Show countdown','printable-study-timetable':'Build timetable',
            'study-catch-up-planner':'Build plan','essay-planner':'Build outline',
            'subject-choice-adviser':'Compare choices','cao-eligibility-checker':'Check requirements',
            'sraith-pictiur-randomiser':'Pick a sequence','graph-plotter':'Plot function',
            'circuit-simulator':'Draw circuit','ray-diagram-simulator':'Draw rays',
            'economics-graph-generator':'Plot curves','accounting-worksheet':'Generate worksheet',
            'music-interval-trainer':'Check answer','music-chord-trainer':'Check answer',
            'bibliography-generator':'Format reference','irish-verb-conjugator':'Show forms',
            'spanish-verb-conjugator':'Show conjugation','biology-diagram-trainer':'Check labels',
            'music-theory-trainer':'Check response','economics-simulator':'Reveal equilibrium',
            'physics-virtual-lab':'Run experiment','applied-maths-simulator':'Run simulation'
        };
        return labels[this.tool] || 'Calculate';
    }

    handleSubmit = event => {
        event.preventDefault();
        this.message.textContent = '';
        this.output.replaceChildren();
        const data = Object.fromEntries(new FormData(this.form));
        try {
            if (this.tool === 'pomodoro-timer') {
                this.beginTimer(+data.focus,+data.rest);
                prepEvent('completed',this.tool);
                return;
            }
            const result = handlers[this.tool](data,this);
            this.result = result;
            prepEvent('completed',this.tool);
            if (typeof result === 'string') this.output.textContent = result;
            else {
                this.output.innerHTML = result.html || '<pre>'+h(result.printable)+'</pre>';
                if (result.draw) result.draw(this.output.querySelector('canvas'));
            }
            if (['printable-study-timetable','study-catch-up-planner','essay-planner','accounting-worksheet','coursework-deadlines'].includes(this.tool)) {
                this.output.insertAdjacentHTML('beforeend',`<div class="prep-actions">${act('Print','print')}${result.calendar ? act('Export calendar','calendar') : ''}${result.printable ? act('Download outline','download') : ''}</div>`);
            }
        } catch (error) { this.message.textContent = error.message || 'Check the input and try again.'; }
    };

    handleClick = async event => {
        const btn = event.target.closest('button[data-action]');
        if (!btn) return;
        try {
            const action = btn.dataset.action;
            if (action === 'print') window.print();
            if (action === 'download') download('essay-outline.txt',this.result.printable,'text/plain;charset=utf-8');
            if (action === 'calendar') download('coursework-deadlines.ics',examCalendar(this.result.calendar),'text/calendar;charset=utf-8');
            if (action === 'pause') this.pauseTimer();
            if (action === 'reset') this.resetTimer();
            if (action === 'new') {
                this.challenge = null;
                this.output.replaceChildren();
            }
            if (action === 'new' || action === 'play') {
                if (this.tool === 'music-theory-trainer') await this.playTheory();
                else await this.playMusic();
            }
        } catch (error) { this.message.textContent = error.message; }
    };

    handleChange = event => {
        if (event.target.name === 'diagram') this.updateDiagram();
        if (event.target.name === 'exercise') {
            this.challenge = null;
            this.output.replaceChildren();
            const mode = event.target.value;
            this.querySelector('[data-set-work]').hidden = mode !== 'set';
            this.querySelector('[data-theory-prompt]').textContent = {
                melody:'Enter scale degrees 1–8 separated by spaces. The first note is the tonic.',
                rhythm:'Write q for a quarter note, e for an eighth note, or h for a half note. Separate notes with spaces.',
                cadence:'Enter perfect, imperfect, plagal or interrupted.',
                set:'Listen to the local audio and write an evidence-based response.'
            }[mode];
            for (const button of this.querySelectorAll('[data-action="play"],[data-action="new"]')) button.hidden = mode === 'set';
        }
        if (event.target.name === 'work') this.querySelector('[data-work-prompt]').textContent = setWorkPrompts[event.target.value][1];
        if (event.target.name === 'audio') {
            if (this.localAudio) URL.revokeObjectURL(this.localAudio);
            const player = this.querySelector('audio');
            const file = event.target.files[0];
            if (file) {
                this.localAudio = URL.createObjectURL(file);
                player.src = this.localAudio;
            } else player.removeAttribute('src');
        }
    };

    updateDiagram() {
        const key = this.form.elements.diagram.value;
        const area = this.querySelector('[data-biology]');
        area.innerHTML = biologyFields(key);
        drawBiology(area.querySelector('canvas'),key);
        this.output.replaceChildren();
    }

    async playTheory() {
        const mode = this.form.elements.exercise.value;
        if (mode === 'set') return;
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) throw new Error('Audio playback is unavailable in this browser.');
        if (!this.audio) this.audio = new Context();
        await this.audio.resume();
        if (!this.challenge) {
            const random = (options) => options[Math.floor(Math.random()*options.length)];
            if (mode === 'melody') {
                const scale = [0,2,4,5,7,9,11,12];
                const notes = [1,...Array.from({length:4},()=>random([1,2,3,4,5,6,7,8]))];
                this.challenge = {answer:notes.join(' '),groups:notes.map(degree => [[60+scale[degree-1]],.5])};
            } else if (mode === 'rhythm') {
                const phrases = [['q','e','e','h'],['e','e','q','q','q'],['h','e','e','q'],['q','q','e','e','q']];
                const notes = random(phrases);
                this.challenge = {answer:notes.join(' '),groups:notes.map(note=>[[66],{e:.25,q:.5,h:1}[note]]),metronome:true};
            } else {
                const [answer,ends] = random([['perfect',[7,0]],['imperfect',[0,7]],['plagal',[5,0]],['interrupted',[7,9]]]);
                const chord = root => [60+root,60+root+(root===9?3:4),67+root];
                this.challenge = {answer,groups:[[[60,64,67],.55],...ends.map(root=>[chord(root),.7])]};
            }
        }
        let start = this.audio.currentTime+.05;
        const sound = (midi, time, duration, volume) => {
            const oscillator = this.audio.createOscillator(), gain = this.audio.createGain();
            oscillator.frequency.value = 440*2**((midi-69)/12);
            gain.gain.setValueAtTime(.001,time);
            gain.gain.exponentialRampToValueAtTime(volume,time+.02);
            gain.gain.exponentialRampToValueAtTime(.001,time+duration*.90);
            oscillator.connect(gain); gain.connect(this.audio.destination);
            oscillator.start(time); oscillator.stop(time+duration);
        };
        if (this.challenge.metronome) {
            for(let beat=0;beat<4;beat++) sound(86,start+beat*.5,.1,.11);
            start+=2;
        }
        for(const [notes,length] of this.challenge.groups) {
            for(const note of notes) sound(note,start,length,.14/notes.length);
            start+=length;
        }
    }

    checkTheory(answer) {
        const mode = this.form.elements.exercise.value;
        if (mode === 'set') {
            if (!answer.trim()) throw new Error('Write an observation.');
            return {html:'<p>Compare your observation against the score or notes for your set work. Name the feature and cite where you heard it.</p><blockquote>'+h(answer)+'</blockquote>'};
        }
        if (!this.challenge) throw new Error('Play the exercise before checking your answer.');
        const normalized = answer.trim().toLowerCase().replace(/[,\s]+/g,' ');
        return normalized === this.challenge.answer ? 'Correct.' : 'Review your answer. Expected: '+this.challenge.answer+'.';
    }

    beginTimer(focus,rest) {
        clearInterval(this.interval);
        this.focusSeconds = focus*60;
        this.restSeconds = rest*60;
        this.timerPhase = 'Focus';
        this.timerEnd = Date.now()+this.focusSeconds*1000;
        this.paused = null;
        this.updateTimer();
        this.interval = setInterval(() => this.updateTimer(),250);
    }

    updateTimer() {
        if (!this.timerEnd) return;
        const remaining = Math.max(0,Math.ceil((this.timerEnd-Date.now())/1000));
        this.displayTimer(remaining);
        if (remaining > 0) return;
        if (this.timerPhase === 'Focus') {
            this.timerPhase = 'Break';
            this.timerEnd += this.restSeconds*1000;
            this.message.textContent = 'Focus interval complete. Take a break.';
        } else {
            this.timerEnd = 0;
            this.message.textContent = 'Break complete.';
            clearInterval(this.interval);
        }
    }

    displayTimer(seconds) {
        this.querySelector('.timer-display').textContent = this.timerPhase+' · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    }

    pauseTimer() {
        if (this.paused !== null && this.paused !== undefined) {
            this.timerEnd = Date.now()+this.paused*1000;
            this.paused = null;
            this.message.textContent = 'Timer resumed.';
        } else if (this.timerEnd) {
            this.paused = Math.max(0,Math.ceil((this.timerEnd-Date.now())/1000));
            this.timerEnd = 0;
            this.displayTimer(this.paused);
            this.message.textContent = 'Timer paused.';
        }
    }

    resetTimer() {
        clearInterval(this.interval);
        this.timerEnd = 0;
        this.paused = null;
        this.timerPhase = 'Focus';
        this.displayTimer((Number(this.form.elements.focus.value)||25)*60);
        this.message.textContent = '';
    }

    async playMusic() {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) throw new Error('Audio playback is unavailable in this browser.');
        if (!this.audio) this.audio = new Context();
        await this.audio.resume();
        const interval = this.tool === 'music-interval-trainer';
        const names = [...this.form.elements.guess.options].map(option => option.value);
        if (!this.challenge) {
            const index = Math.floor(Math.random()*names.length);
            this.challenge = {answer:names[index],root:55+Math.floor(Math.random()*12),
                offsets:interval ? [0,index+1] : [[0,4,7],[0,3,7],[0,3,6],[0,4,8]][index],scored:false};
        }
        const start = this.audio.currentTime+.03;
        this.challenge.offsets.forEach((offset,index) => {
            const tone = this.audio.createOscillator(), gain = this.audio.createGain();
            const time = start+(interval ? index*.55 : 0);
            tone.frequency.value = 440*2**((this.challenge.root+offset-69)/12);
            gain.gain.setValueAtTime(.001,time);
            gain.gain.exponentialRampToValueAtTime(interval ? .22 : .1,time+.02);
            gain.gain.exponentialRampToValueAtTime(.001,time+(interval ? .5 : 1));
            tone.connect(gain); gain.connect(this.audio.destination);
            tone.start(time); tone.stop(time+(interval ? .51 : 1.01));
        });
        this.message.textContent = '';
    }

    checkMusic(guess) {
        if (!this.challenge) throw new Error('Play a question before checking your answer.');
        if (!this.challenge.scored) {
            this.tries = (this.tries || 0)+1;
            this.correct = (this.correct || 0)+Number(guess === this.challenge.answer);
            this.challenge.scored = true;
        }
        return 'Answer: '+this.challenge.answer+'. Score '+this.correct+' / '+this.tries+'. Choose a new question to keep practising.';
    }
}
customElements.define('study-practice',StudyPractice);
