function isArray(value: unknown): boolean { return Array.isArray(value); }
export type ExpectedLabel = {id: string; accepted: readonly string[]};
export type SubmittedLabel = {id: string; label: string};
function normalLabel(text: string): string {
 if(typeof text!=="string"||text.length>160)throw new RangeError("Labels must be strings of up to 160 characters");
 return text.normalize("NFC").trim().replace(/\s+/g," ").toLowerCase();
}
export function scoreDiagramLabels(expected: readonly ExpectedLabel[],submitted: readonly SubmittedLabel[]) {
 if(!isArray(expected)||!expected.length||expected.length>200||!isArray(submitted)||submitted.length>200)throw new RangeError("Use 1–200 expected labels and at most 200 answers");
 const expectedIds=new Set();
 for(const node of expected){
   if(typeof node.id!=="string"||!node.id.trim()||node.id.length>120||expectedIds.has(node.id))throw new RangeError("Expected labels require unique stable IDs");
   expectedIds.add(node.id);
   if(!isArray(node.accepted)||!node.accepted.length||node.accepted.length>20||node.accepted.some((label: string)=>!normalLabel(label)))throw new RangeError("Each label needs accepted answers");
 }
 const answers=new Map<string,string>();
 for(const answer of submitted){
   if(!expectedIds.has(answer.id)||answers.has(answer.id))throw new RangeError("Unknown or duplicate submitted ID");
   answers.set(answer.id,normalLabel(answer.label));
 }
 let correct=0;
 const feedback=expected.map(node=>{
   const answer=answers.get(node.id)??"";
   const status=!answer?"missing":node.accepted.some((label: string)=>normalLabel(label)===answer)?"correct":"incorrect";
   if(status==="correct")correct++;
   return {id:node.id,status,accepted:node.accepted.slice()};
 });
 return {correct,total:expected.length,accuracy:correct/expected.length,feedback};
}
