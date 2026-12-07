function isArray(value: unknown): boolean { return Array.isArray(value); }
export type ExamQuestion = {id: string; marks: number; multiplier?: number};
export type ChoiceGroup = {id: string; options: readonly string[]; required: number; selected: readonly string[]};
export type ExamTimeInput = {durationSeconds: number; readingSeconds: number; reviewSeconds: number; questions: readonly ExamQuestion[]; choices: readonly ChoiceGroup[]};
function integer(value: number,label: string,min: number,max: number): number {if(!Number.isSafeInteger(value)||value<min||value>max)throw new RangeError(label+" outside supported range");return value}
function id(value: string): string {if(typeof value!=="string"||!value.trim()||value.length>120)throw new RangeError("Invalid ID");return value}
function positive(value: number,label: string): number {if(!Number.isFinite(value)||value<=0||value>1000000)throw new RangeError(label+" must be positive and at most 1,000,000");return value}
export function allocateExamTime(input: ExamTimeInput) {
 const durationSeconds=integer(input.durationSeconds,"duration",1,86400);
 const readingSeconds=integer(input.readingSeconds,"reading",0,durationSeconds);
 const reviewSeconds=integer(input.reviewSeconds,"review",0,durationSeconds);
 const workingSeconds=durationSeconds-readingSeconds-reviewSeconds;
 if(workingSeconds<=0)throw new RangeError("Reserve must leave time for answers");
 if(!isArray(input.questions)||!input.questions.length||input.questions.length>500)throw new RangeError("Use 1–500 questions");
 if(!isArray(input.choices)||input.choices.length>100)throw new RangeError("Invalid choice groups");
 const questions=new Map<string,ExamQuestion>();
 for(const q of input.questions){
  id(q.id);
  if(questions.has(q.id))throw new RangeError("Duplicate question ID");
  positive(q.marks,"marks");if(q.multiplier!==undefined)positive(q.multiplier,"time preference");
  questions.set(q.id,q);
 }
 const groupIds=new Set<string>(), membership=new Set<string>(), selectedOptional=new Set<string>();
 for(const group of input.choices){
  id(group.id);
  if(groupIds.has(group.id))throw new RangeError("Duplicate choice group");
  groupIds.add(group.id);
  if(!isArray(group.options)||!group.options.length||!isArray(group.selected))throw new RangeError("Invalid choice options");
  integer(group.required,"required questions",0,group.options.length);
  const local=new Set<string>();
  for(const qid of group.options){
   if(!questions.has(qid)||local.has(qid)||membership.has(qid))throw new RangeError("Unknown, duplicate or overlapping choice option");
   local.add(qid);membership.add(qid);
  }
  if(group.selected.length!==group.required||new Set(group.selected).size!==group.selected.length)throw new RangeError("Select exactly the required number of questions");
  for(const qid of group.selected){
   if(!local.has(qid))throw new RangeError("Selection is not part of this choice group");
   selectedOptional.add(qid);
  }
 }
 const selected=input.questions.filter(q=>!membership.has(q.id)||selectedOptional.has(q.id));
 if(!selected.length||selected.length>workingSeconds)throw new RangeError("Allow at least one second per selected question");
 const totalMarks=selected.reduce((sum,q)=>sum+q.marks,0);
 const totalWeight=selected.reduce((sum,q)=>sum+q.marks*(q.multiplier??1),0);
 // Reserve one second each, then allocate the rest by weighted marks using largest remainders.
 const distributable=workingSeconds-selected.length;
 const items=selected.map((q,index)=>{
  const raw=distributable*(q.marks*(q.multiplier??1))/totalWeight;
  return {id:q.id,marks:q.marks,multiplier:q.multiplier??1,seconds:1+Math.floor(raw),fraction:raw-Math.floor(raw),index};
 });
 const missing=workingSeconds-items.reduce((sum,q)=>sum+q.seconds,0);
 const order=items.slice().sort((a,b)=>b.fraction-a.fraction||a.index-b.index);
 if(missing<0||missing>order.length)throw new Error("Allocation precision failure");
 for(let i=0;i<missing;i++)order[i]!.seconds++;
 let offset=readingSeconds;
 const allocations=items.map(q=>{
  const startSeconds=offset;
  offset+=q.seconds;
  return {id:q.id,marks:q.marks,multiplier:q.multiplier,seconds:q.seconds,startSeconds,endSeconds:offset};
 });
 if(offset+reviewSeconds!==durationSeconds)throw new Error("Time allocation failed to reconcile");
 return {durationSeconds,readingSeconds,reviewSeconds,workingSeconds,totalMarks,secondsPerMark:workingSeconds/totalMarks,allocations,excludedIds:input.questions.filter(q=>membership.has(q.id)&&!selectedOptional.has(q.id)).map(q=>q.id),reviewStartsAtSeconds:offset,assumption:"Suggested strategy, not an official examination rule"};
}
export function timingFeedback(allocation: {seconds: number},elapsedSeconds: number) {
 integer(elapsedSeconds,"elapsed",0,86400*7);
 integer(allocation.seconds,"allocation",1,86400);
 const differenceSeconds=elapsedSeconds-allocation.seconds;
 return {differenceSeconds,remainingSeconds:Math.max(0,-differenceSeconds),overBudget:differenceSeconds>0};
}
