function isArray(value: unknown): boolean { return Array.isArray(value); }
export type Mark = {kind: 'exact'; percent: number} | {kind: 'estimate'; low: number; central: number; high: number} | {kind: 'unknown'};
export type Component = {id: string; weight: number; state: 'remaining'} | {id: string; weight: number; state: 'completed'; mark: Mark};
export type Requirement = {status: 'achieved' | 'possible' | 'impossible'; requiredPercent: number | null};
function pct(value: number,label: string): number {if(!Number.isFinite(value)||value<0||value>100)throw new RangeError(label+" must be 0–100");return value}
function cleanId(value: string): string {if(typeof value!=="string"||!value.trim()||value.length>120)throw new RangeError("Invalid component ID");return value}
function interval(mark: Mark): {low: number; high: number; central: number | null} {
 if(mark===null||typeof mark!=="object")throw new RangeError("Invalid assessment mark");
 if(mark.kind==="exact"){const p=pct(mark.percent,"mark");return {low:p,high:p,central:p};}
 if(mark.kind==="estimate"){
  const low=pct(mark.low,"lower estimate"),high=pct(mark.high,"upper estimate"),central=pct(mark.central,"central estimate");
  if(low>central||central>high)throw new RangeError("Estimate must be ordered");
  return {low,high,central};
 }
 if(mark.kind==="unknown")return {low:0,high:100,central:null};
 throw new RangeError("Unknown mark type");
}
function needed(target: number,earned: number,weight: number): Requirement {
 const remaining=target-earned;
 const epsilon=1e-8;
 if(remaining<=epsilon)return {status:"achieved",requiredPercent:0};
 if(weight===0||remaining>weight+epsilon)return {status:"impossible",requiredPercent:weight===0?null:remaining/weight*100};
 return {status:"possible",requiredPercent:Math.min(100,remaining/weight*100)};
}
export function assessmentScenario(components: readonly Component[],target: number) {
 pct(target,"target");
 if(!isArray(components)||components.length===0||components.length>50)throw new RangeError("Use 1–50 components");
 const ids=new Set();
 let total=0,remainingWeight=0,earnedLow=0,earnedHigh=0,earnedCentral=0,centralAvailable=true;
 const remainingIds: string[]=[];
 for(const component of components){
  const id=cleanId(component.id);
  if(ids.has(id))throw new RangeError("Duplicate component ID");
  ids.add(id);
  const weight=pct(component.weight,"weight");
  if(weight===0)throw new RangeError("Weights must be positive");
  total+=weight;
  if(component.state==="remaining"){
   remainingWeight+=weight;remainingIds.push(id);continue;
  }
  if(component.state!=="completed")throw new RangeError("Unknown component state");
  const mark=interval(component.mark);
  earnedLow+=weight*mark.low/100;
  earnedHigh+=weight*mark.high/100;
  if(mark.central===null)centralAvailable=false;
  else earnedCentral+=weight*mark.central/100;
 }
 if(Math.abs(total-100)>1e-8)throw new RangeError("Component weights must sum to 100%");
 return {target,remainingWeight,remainingIds,earned:{low:earnedLow,high:earnedHigh,central:centralAvailable?earnedCentral:null},possibleOverall:{low:earnedLow,high:Math.min(100,earnedHigh+remainingWeight)},bestCase:needed(target,earnedHigh,remainingWeight),worstCase:needed(target,earnedLow,remainingWeight),centralCase:centralAvailable?needed(target,earnedCentral,remainingWeight):null,assumption:"Required percentage is the weighted mean across remaining components; no official grade rounding applied"};
}
export function rawMarkPercent(earned: number,maximum: number): number {
 if(!Number.isFinite(maximum)||maximum<=0||!Number.isFinite(earned)||earned<0||earned>maximum)throw new RangeError("Invalid raw marks");
 return earned/maximum*100;
}
export function targetForComponent(components: readonly Component[],target: number,componentId: string,remainingAssumptions: readonly {id: string; mark: Mark}[]) {
 if(!isArray(components)||!isArray(remainingAssumptions))throw new RangeError("Invalid assumptions");
 assessmentScenario(components,target);
 const wanted=components.find(c=>c.id===componentId);
 if(!wanted||wanted.state!=="remaining")throw new RangeError("Target component must be remaining");
 const assumed=new Map<string,Mark>();
 for(const a of remainingAssumptions){
  if(assumed.has(a.id)||a.id===componentId||!components.some(c=>c.id===a.id&&c.state==="remaining"))throw new RangeError("Unknown or duplicate assumed component");
  assumed.set(a.id,a.mark);
 }
 const replaced=components.map((c): Component=>{
  if(c.state!=="remaining"||c.id===componentId)return c;
  const mark=assumed.get(c.id);
  if(mark===undefined)throw new RangeError("Supply an assumption for every other remaining component");
  return {id:c.id,weight:c.weight,state:"completed",mark};
 });
 return assessmentScenario(replaced,target);
}
