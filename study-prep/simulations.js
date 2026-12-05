import {escape as h, topicKey} from './model.js';
import {field,input,select,external} from './components.js';
import {format} from './math.js';
import {drawPlot} from './plots.js';

const num = (label,name,value,attrs='') => field(label,input(name,'number',`required value="${value}" ${attrs}`));
const sel = (label,name,values) => field(label,select(name,values));
const graph = label => `<canvas width="640" height="360" role="img" aria-label="${h(label)}"></canvas>`;
const details = rows => '<dl>'+rows.map(([label,value]) => '<dt><strong>'+h(label)+'</strong></dt><dd>'+h(value)+'</dd>').join('')+'</dl>';

export const simulationForms = {
    'economics-simulator': () => num('Demand intercept','a',18,'min="0" max="10000" step="any"') +
        num('Demand slope magnitude','b',1.5,'min=".001" max="10000" step="any"') +
        num('Supply intercept','c',3,'min="-10000" max="10000" step="any"') + num('Supply slope','d',.5,'min=".001" max="10000" step="any"') +
        num('Tax per unit (negative for subsidy)','tax',2,'min="-10000" max="10000" step="any"') +
        field('Predict equilibrium quantity before revealing',input('prediction','number','min="0" step="any"')) +
        '<p>Sketch demand, the original supply curve and the shifted supply curve. Predict the new equilibrium before checking.</p>',
    'physics-virtual-lab': () => sel('Experiment','model',[['projectile','Ball in flight'],['ohm','Ohm’s law']]) +
        num('Ball speed (m/s)','speed',12,'min=".1" max="100" step="any"') + num('Launch angle (degrees)','angle',45,'min="1" max="89" step="any"') +
        num('Resistance (Ω)','resistance',10,'min=".001" step="any"') + num('Test voltage (V)','voltage',6,'min=".001" step="any"') +
        '<p><a data-native-study-link href="/tools/circuit-simulator">Build a resistor circuit</a> · <a data-native-study-link href="/tools/ray-diagram-simulator">Draw lens rays</a></p>',
    'applied-maths-simulator': () => sel('Model','model',[['projectile','Projectile motion'],['collision','Head-on collision'],['pulley','Connected particles'],['euler','Euler method: decay']]) +
        num('Initial speed or value','speed',12,'min=".1" max="100" step="any"') + num('Launch angle (degrees)','angle',45,'min="1" max="89" step="any"') +
        num('First mass (kg)','m1',3,'min=".001" max="1000" step="any"') + num('Second mass (kg)','m2',2,'min=".001" max="1000" step="any"') +
        num('Second initial velocity (m/s)','u2',0,'min="-100" max="100" step="any"') + num('Restitution','e',.75,'min="0" max="1" step="any"') +
        num('Decay constant','rate',.5,'min=".01" max="10" step="any"') + num('Euler time step (s)','step',.2,'min=".001" max="2" step="any"')
};

const biology = {
    cell: ['Plant cell', [['Cell wall',55,65],['Nucleus',225,160],['Vacuole',370,164],['Chloroplast',490,103]]],
    dna: ['DNA base pairing', [['Sugar phosphate backbone',122,165],['Base pair',307,175],['Hydrogen bonds',320,243]]],
    osmosis: ['Osmosis experiment', [['Water',122,192],['Partially permeable membrane',294,248],['Sugar solution',334,190],['Capillary tube',383,86]]],
    cross: ['Monohybrid cross (Aa × Aa)', [['AA',240,150],['Aa',380,150],['Aa',240,245],['aa',380,245]]]
};

export function biologyFields(key) {
    const [label, items] = biology[key];
    return `<h2>${h(label)}</h2>${graph(label+' with '+items.length+' numbered targets')}`+
        items.map((item,index) => field('Label '+(index+1),input('label'+index,'text','required maxlength="60"'))).join('');
}
export const diagramOptions = Object.entries(biology).map(([id,[label]]) => [id,label]);

export function checkBiology(key,data,year) {
    const [label,items] = biology[key];
    const aliases = {'partially permeable membrane':['semi permeable membrane','semipermeable membrane','selectively permeable membrane'],
        'sugar phosphate backbone':['sugar and phosphate backbone','backbone'],'chloroplast':['chloroplasts'],'hydrogen bonds':['hydrogen bond']};
    const feedback = items.map(([answer],i) => {
        const original = String(data['label'+i] || '').trim();
        const correct = key === 'cross' ? (original === answer || answer === 'Aa' && original === 'aA') :
            [topicKey(answer),...(aliases[topicKey(answer)] || [])].includes(topicKey(original));
        window.studyPrepCapture?.({subject:'biology',topic:label,score:correct?1:0,source:'diagnostic',year,
            mistake:correct ? null : {prompt:label+' · label '+(i+1),answer,type:'recall'}});
        return {answer,correct};
    });
    window.studyPrepBridge?.save();
    return {html:'<ol>'+feedback.map(({answer,correct}) => '<li>'+h((correct ? 'Correct — ' : 'Review — ')+answer)+'</li>').join('')+'</ol>'};
}

export function drawBiology(canvas,key) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,640,360);
    ctx.lineWidth = 3; ctx.strokeStyle = '#255d50';
    const box=(x,y,w,height,fill) => { ctx.fillStyle=fill; ctx.fillRect(x,y,w,height); ctx.strokeRect(x,y,w,height); };
    const blob=(x,y,w,height,fill) => { ctx.fillStyle=fill; ctx.beginPath(); ctx.ellipse(x,y,w,height,0,0,Math.PI*2); ctx.fill(); ctx.stroke(); };
    const line=(x,y,x2,y2) => { ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke(); };
    if (key === 'cell') {
        box(47,54,524,244,'#c7e4c4'); box(66,72,486,209,'#eff7e6');
        blob(390,178,101,70,'#cae8f3'); blob(220,162,37,29,'#ddccef');
        for (const [x,y] of [[491,104],[130,236],[483,244],[151,110]]) blob(x,y,25,11,'#8ed29e');
    } else if (key === 'dna') {
        line(122,63,122,298); line(524,63,524,298);
        for (const [i,y] of [95,150,205,260].entries()) {
            box(123,y-22,176,44,i%2 ? '#f5e1b5' : '#cbe5ee'); box(348,y-22,176,44,i%2 ? '#cce9d5' : '#ead6ed');
            ctx.setLineDash([6,5]); line(300,y,347,y); ctx.setLineDash([]);
        }
    } else if (key === 'osmosis') {
        box(85,139,446,150,'#d7effb'); box(271,145,124,111,'#f2dfbe');
        box(312,68,46,87,'#f2dfbe'); line(335,69,335,118); line(358,88,382,88);
    } else {
        for (const x of [180,320]) for (const y of [106,201]) box(x,y,140,95,'#edf6ec');
        ctx.font='25px system-ui'; ctx.fillStyle='#15372e';
        ctx.fillText('A',235,85); ctx.fillText('a',373,85); ctx.fillText('A',140,155); ctx.fillText('a',140,251);
    }
    for (const [i,[,x,y]] of biology[key][1].entries()) {
        ctx.strokeStyle='#9b431e'; blob(x,y,15,15,'#914223');
        ctx.fillStyle='#fff'; ctx.font='bold 14px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';ctx.fillText(String(i+1),x,y);
    }
}

export const simulationHandlers = {
    'economics-simulator': data => {
        const a=+data.a,b=+data.b,c=+data.c,d=+data.d,t=+data.tax;
        const initial=(a-c)/(b+d),q=(a-c-t)/(b+d),price=a-b*q,seller=c+d*q;
        const maximum=Math.max(1,a/b,Math.max(initial,q)*1.25);
        const low=Math.min(0,c,c+t,price), high=Math.max(1,a,c+d*maximum+t,c+d*maximum)*1.08;
        const rows=[['Original quantity',format(initial)],['New quantity',format(q)],['Buyer price',format(price)],['Seller price',format(seller)]];
        if (q>0 && price>=0 && seller>=0) {
            rows.push(['Demand elasticity at new equilibrium',format(-price/(b*q))]);
            if (data.prediction) rows.push(['Prediction difference',format(+data.prediction-q)]);
        }
        const valid = q >= 0 && price >= 0 && seller >= 0;
        return {html:graph('Demand curve and two supply curves')+'<p>Green: demand. Orange: supply before policy. Blue: supply after policy.</p>'+
            (valid ? details(rows) : '<p>No post-policy equilibrium at non-negative prices and quantity.</p>'),
            draw:canvas=>drawPlot(canvas,{xmin:0,xmax:maximum,ymin:low,ymax:high,series:[x=>a-b*x,x=>c+d*x,x=>c+t+d*x],xlabel:'Quantity',ylabel:'Price'})};
    },
    'physics-virtual-lab': data => {
        if (data.model === 'projectile') return projectile(data);
        const r=+data.resistance,v=+data.voltage;
        return {html:graph('Current is proportional to voltage')+details([['Ohm’s law','I = V / R'],['Current at selected voltage',format(v/r)+' A']]),
            draw:canvas=>drawPlot(canvas,{xmin:0,xmax:v*1.25,ymin:0,ymax:v*1.25/r,series:[x=>x/r],xlabel:'Voltage (V)',ylabel:'Current (A)'})};
    },
    'applied-maths-simulator': data => {
        if (data.model === 'projectile') return projectile(data);
        const u1=+data.speed,u2=+data.u2,m1=+data.m1,m2=+data.m2;
        if (data.model === 'collision') {
            if (u1 <= u2) throw new Error('The trailing particle must move faster than the leading particle.');
            const relative=+data.e*(u1-u2),momentum=m1*u1+m2*u2;
            const v1=(momentum-m2*relative)/(m1+m2),v2=v1+relative;
            const loss=(m1*(u1*u1-v1*v1)+m2*(u2*u2-v2*v2))/2;
            return {html:details([['First final velocity',format(v1)+' m/s'],['Second final velocity',format(v2)+' m/s'],['Total momentum',format(momentum)+' kg·m/s'],['Kinetic energy lost',format(Math.max(0,loss))+' J']])};
        }
        if (data.model === 'pulley') {
            const a=9.81*(m1-m2)/(m1+m2),tension=m1*(9.81-a);
            return {html:details([['Ideal pulley acceleration',format(a)+' m/s² (positive for first mass down)'],['String tension',format(tension)+' N'],['Displacement after 2 seconds from rest',format(2*a)+' m']])};
        }
        const step=+data.step,k=+data.rate;
        if (step*k > 1) throw new Error('Use a smaller time step so the numerical solution stays non-negative.');
        const yEuler = x => u1*(1-k*step)**Math.round(x/step);
        const yExact = x => u1*Math.exp(-k*x);
        const end = 20*step;
        return {html:graph('Euler approximation and exact exponential decay')+'<p>Green: Euler approximation. Orange: exact decay.</p>'+
            details([['Approximation at t = '+format(end),format(yEuler(end))],['Exact value',format(yExact(end))],['Absolute error',format(Math.abs(yEuler(end)-yExact(end)))]]),
            draw:canvas=>drawPlot(canvas,{xmin:0,xmax:end,ymin:0,ymax:u1*1.1,series:[yEuler,yExact],xlabel:'Seconds',ylabel:'y(t)'})};
    }
};

function projectile(data) {
    const theta=+data.angle*Math.PI/180,u=+data.speed,g=9.81, horizontal=u*Math.cos(theta),vertical=u*Math.sin(theta);
    const flight=2*vertical/g, distance=horizontal*flight, peak=vertical**2/(2*g);
    return {html:graph('Ball trajectory without air resistance')+
        details([['Flight time',format(flight)+' s'],['Peak height',format(peak)+' m'],['Horizontal distance',format(distance)+' m']]),
        draw:canvas=>drawPlot(canvas,{xmin:0,xmax:distance*1.05,ymin:0,ymax:peak*1.15,
            series:[x=>x<=distance ? vertical*x/horizontal-g*(x/horizontal)**2/2 : NaN],xlabel:'Distance (m)',ylabel:'Height (m)'})};
}
