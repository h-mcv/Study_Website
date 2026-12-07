import { balanceEquation } from './chemistry.js';
function chemistryChecks(){
 let count=0;
 function coefficients(input: string,expected: string){
   const result=balanceEquation(input);
   if(result.coefficients.join(",")!==expected||result.elementCounts.some(e=>e.reactants!==e.products))throw new Error(input+" failed: "+result.balanced);
   count++;
 }
 function rejects(input: string){let rejected=false;try{balanceEquation(input)}catch{rejected=true}if(!rejected)throw new Error("Expected rejection: "+input);count++;}
 coefficients("H2 + O2 -> H2O","2,1,2");
 coefficients("Fe + O2 → Fe2O3","4,3,2");
 coefficients("C3H8 + O2 -> CO2 + H2O","1,5,3,4");
 coefficients("Al + HCl -> AlCl3 + H2","2,6,2,3");
 coefficients("Ca(OH)2 + HCl -> CaCl2 + H2O","1,2,1,2");
 coefficients("Na2CO3 + HCl -> NaCl + H2O + CO2","1,2,2,1,1");
 coefficients("KMnO4 + HCl -> KCl + MnCl2 + Cl2 + H2O","2,16,2,2,5,8");
 coefficients("H2(g) + O2(g) -> H2O(l)","2,1,2");
 coefficients("K4[Fe(CN)6] + HCl -> KCl + H4Fe(CN)6","1,4,4,1");
 coefficients("AgNO3(aq) + NaCl(aq) -> AgCl(s) + NaNO3(aq)","1,1,1,1");
 rejects("H2 -> H2O");rejects("Xx + O2 -> XxO2");rejects("C + O2 -> CO + CO2");rejects("H2 + H2O -> H2O2");rejects("Fe(OH + O2 -> FeO");rejects("CuSO4·5H2O -> CuSO4 + H2O");rejects("H0 + O2 -> H2O");rejects("Na+ + Cl- -> NaCl");rejects("2H2 + O2 -> H2O");rejects("H2 + O2 ->");rejects("H2 -> H2");
 return count;
}
console.log('Chemistry checks passed:', chemistryChecks());
