import type {DiagramId} from './subject-practice-model.ts';
const biology:Record<DiagramId,[string,[string,number,number][]]> = {
    cell: ['Plant cell', [['Cell wall',55,65],['Nucleus',225,160],['Vacuole',370,164],['Chloroplast',490,103]]],
    dna: ['DNA base pairing', [['Sugar phosphate backbone',122,165],['Base pair',307,175],['Hydrogen bonds',320,243]]],
    osmosis: ['Osmosis experiment', [['Water',122,192],['Partially permeable membrane',294,248],['Sugar solution',334,190],['Capillary tube',383,86]]],
    cross: ['Monohybrid cross (Aa × Aa)', [['AA',240,150],['Aa',380,150],['Aa',240,245],['aa',380,245]]]
};

export function drawBiology(canvas:HTMLCanvasElement,key:DiagramId) {
    const ctx = canvas.getContext('2d');if(!ctx)return;
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,640,360);
    ctx.lineWidth = 3; ctx.strokeStyle = '#255d50';
    const box=(x:number,y:number,w:number,height:number,fill:string) => { ctx.fillStyle=fill; ctx.fillRect(x,y,w,height); ctx.strokeRect(x,y,w,height); };
    const blob=(x:number,y:number,w:number,height:number,fill:string) => { ctx.fillStyle=fill; ctx.beginPath(); ctx.ellipse(x,y,w,height,0,0,Math.PI*2); ctx.fill(); ctx.stroke(); };
    const line=(x:number,y:number,x2:number,y2:number) => { ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke(); };
    if (key === 'cell') {
        box(47,54,524,244,'#c7e4c4'); box(66,72,486,209,'#eff7e6');
        blob(390,178,101,70,'#cae8f3'); blob(220,162,37,29,'#ddccef');
        for (const [x,y] of [[491,104],[130,236],[483,244],[151,110]] as const) blob(x,y,25,11,'#8ed29e');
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

