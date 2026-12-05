const colors = ['#156b57','#a4452f','#5062b6'];
export function drawPlot(canvas, {xmin,xmax,ymin,ymax,series,xlabel='x',ylabel='y',segments=[]}) {
    const ctx = canvas.getContext('2d');
    const w=canvas.width, h=canvas.height, m=38;
    const px = x => m+(x-xmin)/(xmax-xmin)*(w-2*m);
    const py = y => h-m-(y-ymin)/(ymax-ymin)*(h-2*m);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0,0,w,h);
    ctx.strokeStyle = '#d7e2e0';
    ctx.lineWidth = 1;
    ctx.font = '12px system-ui';
    ctx.fillStyle = '#173331';
    for (let i=0;i<=5;i++) {
        const x = xmin+(xmax-xmin)*i/5, y=ymin+(ymax-ymin)*i/5;
        ctx.beginPath();
        ctx.moveTo(px(x),m); ctx.lineTo(px(x),h-m);
        ctx.moveTo(m,py(y)); ctx.lineTo(w-m,py(y));
        ctx.stroke();
        ctx.fillText(Number(x.toPrecision(3)),px(x)-8,h-m+16);
        ctx.fillText(Number(y.toPrecision(3)),2,py(y)+4);
    }
    ctx.fillText(xlabel,w-2*m,h-4);
    ctx.fillText(ylabel,m,14);
    ctx.save();
    ctx.beginPath(); ctx.rect(m,m,w-2*m,h-2*m); ctx.clip();
    ctx.strokeStyle = '#557371';
    ctx.beginPath();
    ctx.moveTo(px(0),m); ctx.lineTo(px(0),h-m);
    ctx.moveTo(m,py(0)); ctx.lineTo(w-m,py(0));
    ctx.stroke();
    ctx.lineWidth = 2.4;
    series.forEach((fn,index) => {
        let last = null;
        ctx.strokeStyle = colors[index%colors.length];
        ctx.beginPath();
        for (let i=0;i<=620;i++) {
            const x=xmin+(xmax-xmin)*i/620, y=fn(x);
            const valid = Number.isFinite(y) && Math.abs(y) < Math.max(Math.abs(ymin),Math.abs(ymax),1)*8;
            if (valid && last !== null && Math.abs(y-last) < (ymax-ymin)*.9) ctx.lineTo(px(x),py(y));
            else if (valid) ctx.moveTo(px(x),py(y));
            last = valid ? y : null;
        }
        ctx.stroke();
    });
    for (const [x1,y1,x2,y2,color,dashed] of segments) {
        ctx.strokeStyle = color;
        ctx.setLineDash(dashed ? [5,4] : []);
        ctx.beginPath(); ctx.moveTo(px(x1),py(y1)); ctx.lineTo(px(x2),py(y2)); ctx.stroke();
    }
    ctx.restore();
}

export function lensPlot(canvas,distance,focal,height) {
    const image = distance === focal ? Infinity : 1/(1/focal-1/distance);
    const imageHeight = -image/distance*height;
    const extent = Math.max(distance*1.35,Math.abs(focal)*2.1,Number.isFinite(image) ? Math.min(distance*4,Math.abs(image)*1.2) : distance*2);
    const edges = Math.max(height*2.7,Number.isFinite(imageHeight) ? Math.min(height*8,Math.abs(imageHeight)*1.2) : height*4);
    const segments = [[0,-edges,0,edges,'#5062b6'],[-distance,0,-distance,height,'#156b57'],
        [-distance,height,0,height,'#a4452f'],[0,height,extent,height*(1-extent/focal),'#a4452f'],
        [-distance,height,extent,-extent/distance*height,'#ec7925'],
        [-Math.abs(focal),-.15*height,-Math.abs(focal),.15*height,'#5062b6'],
        [Math.abs(focal),-.15*height,Math.abs(focal),.15*height,'#5062b6']];
    if (!Number.isFinite(image)) {
        drawPlot(canvas,{xmin:-extent,xmax:extent,ymin:-edges,ymax:edges,series:[],segments,xlabel:'Distance',ylabel:'Height'});
        return {image,imageHeight};
    }
    if (image < 0) segments.push([0,height,image,imageHeight,'#a4452f',true],[0,0,image,imageHeight,'#ec7925',true]);
    segments.push([image,0,image,imageHeight,'#5062b6',image < 0]);
    drawPlot(canvas,{xmin:-extent,xmax:extent,ymin:-edges,ymax:edges,series:[],segments,xlabel:'Distance',ylabel:'Height'});
    return {image,imageHeight};
}

export function circuitPlot(canvas,parallel) {
    const ctx = canvas.getContext('2d');
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.strokeStyle='#22665a'; ctx.fillStyle='#163830'; ctx.lineWidth=3; ctx.font='18px system-ui';
    const line=(x,y,x2,y2) => { ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x2,y2); ctx.stroke(); };
    const resistor=(x,y,name) => { ctx.strokeRect(x-35,y-12,70,24); ctx.fillText(name,x-10,y-19); };
    const left=100,right=540,bottom=260;
    line(left,bottom,302,bottom); line(338,bottom,right,bottom);
    line(302,bottom-22,302,bottom+22); line(338,bottom-12,338,bottom+12);
    ctx.fillText('+',279,bottom+38); ctx.fillText('−',346,bottom+38);
    if (parallel) {
        line(left,65,left,bottom); line(right,65,right,bottom);
        for (const [y,name] of [[65,'R₁'],[155,'R₂']]) {
            line(left,y,285,y); resistor(320,y,name); line(355,y,right,y);
        }
    } else {
        line(left,90,left,bottom); line(right,90,right,bottom);
        line(left,90,195,90); resistor(230,90,'R₁'); line(265,90,375,90); resistor(410,90,'R₂'); line(445,90,right,90);
    }
}
