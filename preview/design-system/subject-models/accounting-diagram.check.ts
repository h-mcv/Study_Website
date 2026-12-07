import { worksheet, summariseJournal } from './accounting.js';
import { scoreDiagramLabels } from './diagram.js';
function checks(){
 let count=0;
 const equal=(a: unknown,b: unknown)=>{count++;if(a!==b)throw Error(`Expected ${b}, got ${a}`)};
 const rejects=(run: () => unknown)=>{count++;let threw=false;try{run()}catch{threw=true}if(!threw)throw Error("Expected rejection")};
 for(const difficulty of (["basic","extended"] as const)){
   for(let seed=0;seed<25;seed++){
     const a=worksheet(seed,difficulty).answers;
     equal(a.trialBalance.debits,a.trialBalance.credits);
     equal(a.financialPosition.assets,a.financialPosition.liabilitiesAndEquity);
     equal(a.incomeStatement.revenue-a.incomeStatement.costOfSales-a.incomeStatement.operatingExpenses,a.incomeStatement.profit);
   }
 }
 equal(JSON.stringify(worksheet(123,"extended")),JSON.stringify(worksheet(123,"extended")));
 const a=summariseJournal([{id:"a",description:"Capital",lines:[{account:"bank",side:"debit",amount:10000},{account:"capital",side:"credit",amount:10000}]}]);
 equal(a.financialPosition.assets,10000);equal(a.financialPosition.closingEquity,10000);equal(a.incomeStatement.profit,0);
 rejects(()=>summariseJournal([{id:"a",description:"Bad",lines:[{account:"bank",side:"debit",amount:100},{account:"capital",side:"credit",amount:99}]}]));
 rejects(()=>worksheet(-1));rejects(()=>summariseJournal([]));
 const nodes=[{id:"a",accepted:["Cell membrane","Plasma membrane"]},{id:"b",accepted:["Nucleus"]},{id:"c",accepted:["Café"]}];
 const labels=scoreDiagramLabels(nodes,[{id:"a",label:"  PLASMA   MEMBRANE  "},{id:"c",label:"Cafe\u0301"}]);
 equal(labels.correct,2);equal(labels.accuracy,2/3);equal(labels.feedback[1].status,"missing");
 equal(scoreDiagramLabels(nodes,[{id:"a",label:"wall"}]).feedback[0].status,"incorrect");
 rejects(()=>scoreDiagramLabels(nodes,[{id:"unknown",label:"nucleus"}]));rejects(()=>scoreDiagramLabels(nodes,[{id:"a",label:"wall"},{id:"a",label:"membrane"}]));rejects(()=>scoreDiagramLabels([{id:"a",accepted:[]}],[]));
 return count;
}
console.log('Accounting and diagram checks passed:', checks());
