import { buildPracticeSet, type PracticeQuestion, type PracticeConstraints } from './practice-set.js';
function checks(){
 let n=0;const eq=(a:unknown,b:unknown)=>{n++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};const reject=(f:()=>unknown)=>{n++;let failed=false;try{f()}catch{failed=true}if(!failed)throw Error("Expected rejection")};
 const q=(id:string,patch:Partial<PracticeQuestion>={}):PracticeQuestion=>({id,subject:"maths",level:"HL",topics:["algebra"],year:2024,marks:20,minutes:12,origin:"sec",metadataStatus:"verified",usable:true,weak:false,previousMistake:false,...patch});
 const base:PracticeConstraints={questions:[q("a"),q("b",{topics:["calculus"],weak:true}),q("c",{previousMistake:true}),q("d",{metadataStatus:"unreviewed"}),q("e",{level:"OL"}),q("f",{usable:false}),q("g",{origin:"generated",year:null,topics:["geometry"]})],subject:"maths",level:"HL",topics:[],years:[],maxQuestions:2,maxMarks:40,maxMinutes:24,preferWeak:true,preferMistakes:true,seed:42};
 const r=buildPracticeSet(base);eq(r.questionIds.join(","),"c,b");eq(r.marks,40);eq(r.minutes,24);eq(r.eligibleCount,4);eq(r.originCounts.sec,2);
 eq(JSON.stringify(r),JSON.stringify(buildPracticeSet({...base,questions:[...base.questions].reverse()})));
 eq(buildPracticeSet({...base,years:[2024]}).eligibleCount,3);
 eq(buildPracticeSet({...base,topics:["geometry"]}).originCounts.generated,1);
 eq(buildPracticeSet({...base,maxMinutes:1}).questionIds.length,0);
 eq(buildPracticeSet({...base,maxMarks:19}).unusedMarks,19);
 eq(buildPracticeSet({...base,topics:["trig"]}).uncoveredTopics.join(","),"trig");
 const alternatives=buildPracticeSet({...base,questions:[q("a",{alternativeGroup:"g"}),q("b",{alternativeGroup:"g"}),q("c")]});eq(alternatives.questionIds.length,2);eq(alternatives.questionIds.includes("a")&&alternatives.questionIds.includes("b"),false);
 reject(()=>buildPracticeSet({...base,questions:[q("a"),q("a")]}));reject(()=>buildPracticeSet({...base,maxMarks:0}));
 for(let i=0;i<50;i++){
  const result=buildPracticeSet({...base,seed:i,maxQuestions:1+i%3,maxMarks:20+i,maxMinutes:12+i});
  eq(result.marks<=20+i,true);eq(result.minutes<=12+i,true);eq(result.questionIds.length<=1+i%3,true);eq(new Set(result.questionIds).size,result.questionIds.length);
 }
 return n;
}
console.log('Practice selection assertions:',checks());
