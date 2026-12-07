import { assessmentScenario, rawMarkPercent, targetForComponent, type Component } from './assessment.js';
function checks(){
 let n=0;
 const eq=(a: unknown,b: unknown)=>{n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};
 const near=(a: number | null,b: number)=>{n++;if(a===null||Math.abs(a-b)>1e-8)throw Error(`Expected ${b}, got ${a}`)};
 const rejects=(fn: () => unknown)=>{n++;let threw=false;try{fn()}catch{threw=true}if(!threw)throw Error("Expected rejection")};
 const completed=(id: string,weight: number,percent: number): Component=>({id,weight,state:"completed",mark:{kind:"exact",percent}});
 const remaining=(id: string,weight: number): Component=>({id,weight,state:"remaining"});
 let result=assessmentScenario([completed("coursework",30,90),remaining("written",70)],80);
 near(result.centralCase!.requiredPercent,53/70*100);eq(result.centralCase!.status,"possible");
 near(result.earned.central,27);near(result.possibleOverall.high,97);
 eq(assessmentScenario([completed("a",90,100),remaining("b",10)],80).centralCase!.status,"achieved");
 result=assessmentScenario([completed("a",40,50),remaining("b",60)],90);eq(result.centralCase!.status,"impossible");near(result.centralCase!.requiredPercent,70/60*100);
 result=assessmentScenario([completed("a",100,80)],80);eq(result.centralCase!.status,"achieved");eq(result.centralCase!.requiredPercent,0);
 result=assessmentScenario([completed("a",100,70)],80);eq(result.centralCase!.status,"impossible");eq(result.centralCase!.requiredPercent,null);
 result=assessmentScenario([{id:"a",weight:40,state:"completed",mark:{kind:"estimate",low:50,central:60,high:70}},remaining("b",60)],80);
 near(result.bestCase.requiredPercent,52/60*100);near(result.centralCase!.requiredPercent,56/60*100);near(result.worstCase.requiredPercent,100);
 result=assessmentScenario([{id:"a",weight:50,state:"completed",mark:{kind:"unknown"}},remaining("b",50)],60);
 eq(result.centralCase,null);eq(result.bestCase.status,"possible");near(result.bestCase.requiredPercent,20);eq(result.worstCase.status,"impossible");
 result=assessmentScenario([remaining("a",40),remaining("b",60)],75);near(result.centralCase!.requiredPercent,75);
 result=targetForComponent([remaining("a",40),remaining("b",60)],75,"b",[{id:"a",mark:{kind:"exact",percent:90}}]);near(result.centralCase!.requiredPercent,65);
 result=assessmentScenario([remaining("a",33.33333333),remaining("b",66.66666667)],100);near(result.centralCase!.requiredPercent,100);
 near(rawMarkPercent(37,50),74);near(rawMarkPercent(0,100),0);
 rejects(()=>rawMarkPercent(51,50));rejects(()=>rawMarkPercent(0,0));rejects(()=>assessmentScenario([remaining("a",90)],80));rejects(()=>assessmentScenario([remaining("a",50),remaining("a",50)],80));rejects(()=>assessmentScenario([completed("a",100,101)],80));
 rejects(()=>assessmentScenario([{id:"a",weight:100,state:"completed",mark:{kind:"estimate",low:80,central:70,high:90}}],80));
 rejects(()=>targetForComponent([remaining("a",50),remaining("b",50)],80,"a",[]));rejects(()=>targetForComponent([remaining("a",50),remaining("b",50)],80,"a",[{id:"c",mark:{kind:"exact",percent:80}}]));
 return n;
}
console.log('Assessment checks passed:', checks());
