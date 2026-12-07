function isArray(value: unknown): boolean { return Array.isArray(value); }
const ACCOUNTS = {"bank":"asset","receivables":"asset","inventory":"asset","equipment":"asset","payables":"liability","capital":"equity","drawings":"drawings","sales":"revenue","costOfSales":"expense","rent":"expense","utilities":"expense"} as const;
export type Account = keyof typeof ACCOUNTS;
export type Posting = {account: Account; side: 'debit' | 'credit'; amount: number};
export type JournalEntry = {id: string; description: string; lines: readonly Posting[]};
export type WorksheetDifficulty = 'basic' | 'extended';
function safeMoney(value: number,name: string): number {if(!Number.isSafeInteger(value))throw new RangeError(name+" must be safe integer minor units");return value}
function sumMoney(values: readonly number[]): number {return values.reduce((total,x)=>safeMoney(total+x,"total"),0)}
export function summariseJournal(journal: readonly JournalEntry[]) {
 if(!isArray(journal)||!journal.length||journal.length>1000)throw new RangeError("Use 1–1000 journal entries");
 const balances=Object.fromEntries(Object.keys(ACCOUNTS).map(a=>[a,0])) as Record<Account,number>;
 const ids=new Set();
 for(const entry of journal){
   if(typeof entry.id!=="string"||!entry.id.trim()||ids.has(entry.id))throw new RangeError("Entries need unique IDs");
   ids.add(entry.id);
   if(!isArray(entry.lines)||entry.lines.length<2||entry.lines.length>30)throw new RangeError("Each entry requires 2–30 lines");
   let debit=0,credit=0;
   for(const line of entry.lines){
     if(!Object.prototype.hasOwnProperty.call(ACCOUNTS,line.account))throw new RangeError("Unknown account");
     if(line.side!=="debit"&&line.side!=="credit")throw new RangeError("Unknown posting side");
     safeMoney(line.amount,"amount");if(line.amount<=0)throw new RangeError("Posting amount must be positive");
     if(line.side==="debit")debit=safeMoney(debit+line.amount,"debit");
     else credit=safeMoney(credit+line.amount,"credit");
     balances[line.account]=safeMoney(balances[line.account]+(line.side==="debit"?line.amount:-line.amount),"balance");
   }
   if(debit!==credit)throw new RangeError("Unbalanced journal entry "+entry.id);
 }
 const rows=(Object.keys(ACCOUNTS) as Account[]).map(account=>({account,kind:ACCOUNTS[account],debit:Math.max(0,balances[account]),credit:Math.max(0,-balances[account])}));
 const debits=sumMoney(rows.map(r=>r.debit)),credits=sumMoney(rows.map(r=>r.credit));
 if(debits!==credits)throw new Error("Trial balance does not reconcile");
 const normalDebitKinds=["asset","expense","drawings"];
 for(const row of rows){
   if(normalDebitKinds.includes(row.kind)?row.credit>0:row.debit>0)throw new RangeError("Abnormal closing balance outside this simple model: "+row.account);
 }
 const assets=sumMoney(rows.filter(r=>r.kind==="asset").map(r=>r.debit));
 const liabilities=sumMoney(rows.filter(r=>r.kind==="liability").map(r=>r.credit));
 const openingCapital=balances.capital*-1;
 const drawings=balances.drawings;
 const revenue=-balances.sales;
 const costOfSales=balances.costOfSales;
 const grossProfit=safeMoney(revenue-costOfSales,"gross profit");
 const operatingExpenses=sumMoney(rows.filter(r=>r.kind==="expense"&&r.account!=="costOfSales").map(r=>r.debit));
 const profit=safeMoney(grossProfit-operatingExpenses,"profit");
 const closingEquity=safeMoney(openingCapital+profit-drawings,"closing equity");
 if(assets!==safeMoney(liabilities+closingEquity,"liabilities and equity"))throw new Error("Accounting equation does not reconcile");
 return {trialBalance:{rows,debits,credits},incomeStatement:{revenue,costOfSales,grossProfit,operatingExpenses,profit},financialPosition:{assets,liabilities,openingCapital,drawings,closingEquity,liabilitiesAndEquity:liabilities+closingEquity}};
}
export function worksheet(seed: number,difficulty: WorksheetDifficulty = 'basic') {
 if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw new RangeError("Use an unsigned 32-bit seed");
 if(difficulty!=="basic"&&difficulty!=="extended")throw new RangeError("Unknown difficulty");
 let x=seed>>>0;
 const choose=(low: number,high: number)=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return low+Math.floor(x/4294967296*(high-low+1))};
 const euros=(low: number,high: number)=>choose(low,high)*100;
 const capital=euros(8000,10000),equipment=euros(1000,2000),cashStock=euros(1500,2000),creditStock=euros(500,1000),cashSales=euros(1300,1800),cashCost=euros(600,900),creditSales=euros(800,1200),creditCost=euros(350,550),rent=euros(250,500);
 const journal: JournalEntry[]=[];
 const post=(description: string,lines: readonly Posting[])=>journal.push({id:`tx-${journal.length+1}`,description,lines});
 const d=(account: Account,amount: number): Posting=>({account,side:"debit",amount});
 const c=(account: Account,amount: number): Posting=>({account,side:"credit",amount});
 post("Owner introduced capital into the bank",[d("bank",capital),c("capital",capital)]);
 post("Purchased equipment by bank transfer",[d("equipment",equipment),c("bank",equipment)]);
 post("Purchased inventory for cash",[d("inventory",cashStock),c("bank",cashStock)]);
 post("Purchased inventory on credit",[d("inventory",creditStock),c("payables",creditStock)]);
 post("Cash sale of inventory (including cost of sale)",[d("bank",cashSales),c("sales",cashSales),d("costOfSales",cashCost),c("inventory",cashCost)]);
 post("Paid rent",[d("rent",rent),c("bank",rent)]);
 if(difficulty==="extended"){
   post("Credit sale of inventory (including cost of sale)",[d("receivables",creditSales),c("sales",creditSales),d("costOfSales",creditCost),c("inventory",creditCost)]);
   const collected=Math.floor(creditSales/200)*100;
   const paid=Math.floor(creditStock/200)*100;
   post("Received part payment from debtor",[d("bank",collected),c("receivables",collected)]);
   post("Paid part of the amount owed to supplier",[d("payables",paid),c("bank",paid)]);
   const utilities=euros(80,150),drawings=euros(100,300);
   post("Paid utilities",[d("utilities",utilities),c("bank",utilities)]);
   post("Owner withdrew money for personal use",[d("drawings",drawings),c("bank",drawings)]);
 }
 const answers=summariseJournal(journal);
 return {seed,difficulty,currency:"EUR",minorUnitsPerMajorUnit:100,journal,answers,assumptions:["Original synthetic exercise","Perpetual inventory; cost of each sale is given","No VAT, depreciation, accruals or tax"]};
}
