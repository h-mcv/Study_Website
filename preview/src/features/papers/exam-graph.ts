// Deterministic quantitative figures: the model supplies data, never pixel positions.
type Point={x:number;y:number};
type Series={id:string;label:string;points:Point[]};
type Marker={label:string;point:Point;series?:string};
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)&&Math.abs(x)<=1e9;
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
const label=(v:unknown)=>typeof v==='string'&&v.trim().length>0&&v.length<=80?v.trim():null;
const escape=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const near=(a:number,b:number)=>Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b));
const fmt=(n:number)=>String(Number(n.toPrecision(5)));
function valueAt(points:Point[],x:number):number|undefined{
 for(let i=1;i<points.length;i++){const a=points[i-1]!,b=points[i]!;if(x>=a.x&&x<=b.x)return a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x);}
 return undefined;
}
export function examGraph(raw:unknown,fitData=false){
 if(!record(raw))throw Error('Graph needs a data object.');
 const xLabel=label(raw.xLabel),yLabel=label(raw.yLabel);
 const bounds=raw.bounds;
 if(!xLabel||!yLabel||!Array.isArray(bounds)||bounds.length!==4||!bounds.every(finite))throw Error('Graph requires axis labels and four numeric bounds.');
 let [xmin,xmax,ymin,ymax]=bounds as [number,number,number,number];
 if(xmax<=xmin||ymax<=ymin)throw Error('Graph axis ranges must be increasing.');
 if(!Array.isArray(raw.series)||!raw.series.length||raw.series.length>6)throw Error('Graph requires one to six curves.');
 const inside=(p:Point)=>p.x>=xmin&&p.x<=xmax&&p.y>=ymin&&p.y<=ymax;
 const series:Series[]=raw.series.map(s=>{
  if(!record(s))throw Error('Invalid graph curve.');
  const id=label(s.id),name=label(s.label);
  if(!id||!name||name.length>32||!Array.isArray(s.points)||s.points.length<2||s.points.length>120)throw Error('Each curve needs a unique ID, label and ordered numeric points.');
  const points=s.points.map(p=>{if(!Array.isArray(p)||p.length!==2||!p.every(finite))throw Error('Invalid plotted coordinate.');return {x:p[0]!,y:p[1]!};});
  // In an unticked sketch the bounds are framing hints. Expand the frame,
  // never clamp data or move an equilibrium. Numbered plots require explicit auto-fit.
  if(raw.showTicks===false||fitData){
   for(const {x,y} of points){
    xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);
    ymin=Math.min(ymin,y);ymax=Math.max(ymax,y);
   }
  }
  if(points.some((p,i)=>!inside(p)||(i>0&&p.x<=points[i-1]!.x)))throw Error('Curve coordinates must be within the axes and strictly ordered by x.');
  return {id,label:name,points};
 });
 if(new Set(series.map(s=>s.id)).size!==series.length)throw Error('Duplicate graph curve ID.');
 const markers:Marker[]=[];
 if(raw.markers!==undefined){
  if(!Array.isArray(raw.markers)||raw.markers.length>8)throw Error('Too many graph markers.');
  for(const m of raw.markers){
   if(!record(m)||!label(m.label))throw Error('Invalid graph marker.');
   const name=label(m.label)!;
   if(name.length>24)throw Error('Use a short point label (24 characters or fewer).');
   if(Array.isArray(m.intersection)&&m.intersection.length===2){
    const [first,second]=m.intersection;
    const a=series.find(s=>s.id===first),b=series.find(s=>s.id===second);
    if(!a||!b||a===b)throw Error('Intersection must identify two different curves.');
    const xs=[...new Set([...a.points,...b.points].map(p=>p.x))].sort((a,b)=>a-b);
    const roots:Point[]=[];
    for(let i=1;i<xs.length;i++){
     const l=xs[i-1]!,r=xs[i]!,al=valueAt(a.points,l),ar=valueAt(a.points,r),bl=valueAt(b.points,l),br=valueAt(b.points,r);
     if(al===undefined||ar===undefined||bl===undefined||br===undefined)continue;
     const dl=al-bl,dr=ar-br;
     if(near(dl,0)&&near(dr,0))throw Error('Intersection is not unique: curves overlap.');
     if(dl*dr<=0||near(dl,0)||near(dr,0)){
      const x=near(dl,0)?l:near(dr,0)?r:l+(r-l)*dl/(dl-dr),y=valueAt(a.points,x)!;
      if(!roots.some(p=>near(p.x,x)&&near(p.y,y)))roots.push({x,y});
     }
    }
    if(roots.length!==1)throw Error('An equilibrium label requires exactly one intersection.');
    const root=roots[0]!;
    if(m.series!==undefined){const curve=series.find(s=>s.id===m.series);const y=curve?valueAt(curve.points,root.x):undefined;if(!curve||y===undefined)throw Error('Projected marker is outside its identified curve.');markers.push({label:name,point:{x:root.x,y},series:curve.id});}
    else markers.push({label:name,point:root});
   }else{
    const curve=series.find(s=>s.id===m.series);
    if(!curve||!finite(m.x))throw Error('Point labels must identify a curve and x coordinate.');
    const y=valueAt(curve.points,m.x);
    if(y===undefined)throw Error('Label is outside its curve.');
    markers.push({label:name,point:{x:m.x,y},series:curve.id});
   }
  }
 }
 const W=540,H=380,L=70,R=500,T=30,B=280;
 const X=(x:number)=>L+(x-xmin)/(xmax-xmin)*(R-L),Y=(y:number)=>B-(y-ymin)/(ymax-ymin)*(B-T);
 const pos=(x:number)=>Number(x.toFixed(3));
 const line=(x1:number,y1:number,x2:number,y2:number,stroke='#222',extra='')=>'<line x1="'+pos(x1)+'" y1="'+pos(y1)+'" x2="'+pos(x2)+'" y2="'+pos(y2)+'" stroke="'+stroke+'" '+extra+'/>';
 const txt=(x:number,y:number,s:string,anchor='middle',size=13)=>'<text x="'+pos(x)+'" y="'+pos(y)+'" text-anchor="'+anchor+'" font-size="'+size+'" fill="#111">'+escape(s)+'</text>';
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" font-family="Arial,sans-serif"><rect width="'+W+'" height="'+H+'" fill="white"/>';
 for(let i=0;i<=5;i++){
  const x=xmin+(xmax-xmin)*i/5,y=ymin+(ymax-ymin)*i/5;
  if(raw.showTicks!==false)svg+=line(X(x),T,X(x),B,'#ddd')+line(L,Y(y),R,Y(y),'#ddd')+txt(X(x),B+19,fmt(x))+txt(L-9,Y(y)+4,fmt(y),'end');
 }
 svg+=line(L,T,L,B)+line(L,B,R,B)+txt((L+R)/2,B+42,xLabel)+txt(8,16,yLabel,'start');
 const colors=['#111111','#245b97','#a3452d','#437147','#725398','#666666'];
 series.forEach((s,i)=>{svg+='<polyline points="'+s.points.map(p=>pos(X(p.x))+','+pos(Y(p.y))).join(' ')+'" fill="none" stroke="'+colors[i]+'" stroke-width="2.4"'+(i%2?' stroke-dasharray="7 3"':'')+'/>';const column=i%2,row=Math.floor(i/2),x=70+column*230,y=338+row*16;svg+=line(x,y-4,x+23,y-4,colors[i],'stroke-width="2.4"'+(i%2?' stroke-dasharray="7 3"':''))+txt(x+29,y,s.label,'start',11);});
 const occupied:{x:number;y:number;w:number}[]=[];
 for(const m of markers){
  const px=X(m.point.x),py=Y(m.point.y),w=Math.min(240,m.label.length*7+6);
  svg+=line(L,py,px,py,'#777','stroke-dasharray="4 4"')+line(px,py,px,B,'#777','stroke-dasharray="4 4"')+'<circle cx="'+pos(px)+'" cy="'+pos(py)+'" r="4" fill="black"/>';
  const positions=[[px+10,py-10],[px-w-10,py-10],[px+10,py+20],[px-w-10,py+20],[px-w/2,py-25],[px-w/2,py+30]];
  let chosen=positions.find(([x,y])=>x!>=L&&x!+w<=R&&y!>=T+12&&y!<=B-4&&!occupied.some(o=>x!<o.x+o.w&&x!+w>o.x&&Math.abs(y!-o.y)<17));
  if(!chosen)chosen=[Math.max(L,Math.min(R-w,px+10)),Math.max(T+12,Math.min(B-4,py-12))];
  const [x,y]=chosen as [number,number];occupied.push({x,y,w});
  svg+='<rect x="'+pos(x-2)+'" y="'+pos(y-12)+'" width="'+w+'" height="16" fill="white"/>'+txt(x,y,m.label,'start');
 }
 return {svg:svg+'</svg>',ratio:W/H,markers,series};
}
