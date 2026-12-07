import { pieSegments, lineSegments, stackBars, exportCsv } from './chart-data.js';
function checks(){
 let n=0;
 const eq=(a: unknown,b: unknown)=>{n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};
 const near=(a: number | null,b: number)=>{n++;if(a===null||!Number.isFinite(a)||Math.abs(a-b)>1e-8)throw Error(`Expected ${b}, got ${a}`)};
 const rejects=(fn: () => unknown)=>{n++;let threw=false;try{fn()}catch{threw=true}if(!threw)throw Error("Expected rejection")};
 const pie=pieSegments([{id:"a",value:1},{id:"b",value:2},{id:"c",value:0}]);
 near(pie.segments[0].fraction,1/3);eq(pie.segments[2].startFraction,1);eq(pie.segments[1].endFraction,1);eq(pie.total,3);eq(pie.empty,false);
 eq(pieSegments([{id:"a",value:0}]).empty,true);eq(pieSegments([]).total,0);
 rejects(()=>pieSegments([{id:"a",value:-1}]));rejects(()=>pieSegments([{id:"a",value:1},{id:"a",value:2}]));
 const segments=lineSegments([{x:0,y:null},{x:1,y:0},{x:2,y:1},{x:3,y:null},{x:4,y:2},{x:5,y:null}]);
 eq(segments.length,2);eq(segments[0][0].y,0);eq(segments[1].length,1);eq(lineSegments([{x:1,y:null}]).length,0);rejects(()=>lineSegments([{x:1,y:2},{x:1,y:3}]));
 const categories=[{id:"a",values:[{id:"x",value:20},{id:"y",value:30},{id:"z",value:-10},{id:"w",value:-30},{id:"missing",value:null}]}];
 const abs=stackBars(categories);eq(abs.domain!.join(","),"-40,50");eq(abs.rows[0].segments[1].start,20);eq(abs.rows[0].segments[3].end,-40);eq(abs.rows[0].missing,1);eq(abs.rows[0].segments[4].displayValue,null);
 const pct=stackBars(categories,"percent");near(pct.rows[0].segments[0].displayValue,40);near(pct.rows[0].segments[1].end,100);near(pct.rows[0].segments[2].displayValue,-25);near(pct.rows[0].segments[3].end,-100);
 eq(stackBars([{id:"a",values:[{id:"x",value:null}]}]).domain,null);eq(stackBars([{id:"a",values:[{id:"x",value:0}]}]).domain!.join(","),"0,0");
 rejects(()=>stackBars([{id:"a",values:[{id:"x",value:1},{id:"x",value:2}]}]));rejects(()=>stackBars([{id:"a",values:[{id:"x",value:Infinity}]}]));
 eq(exportCsv(["A","B"],[[1,null],[-3,true]]),'"A","B"\r\n1,\r\n-3,true\r\n');
 eq(exportCsv(["=SUM(1)","B"],[["  =1+1",'a,"b"'],["-3","line\nbreak"]]),'"\'=SUM(1)","B"\r\n"\'  =1+1","a,""b"""\r\n"\'-3","line\nbreak"\r\n');
 eq(exportCsv(["A"],[["@x"],["\ttext"]]),'"A"\r\n"\'@x"\r\n"\'\ttext"\r\n');
 rejects(()=>exportCsv(["A","B"],[[1]]));rejects(()=>exportCsv(["A"],[[NaN]]));
 return n;
}
console.log('Chart and CSV checks passed:', checks());
