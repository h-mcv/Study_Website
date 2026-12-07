export type MistakeRecord={id:string;subject:string;topic:string;skill:string;category:string;classification:'verified'|'student'|'suggested';status:'open'|'resolved'|'dismissed';activityId:string;questionId:string;at:number};
type Group={subject:string;topic:string;skill:string;category:string;activities:Set<string>;questions:Set<string>;days:Set<number>;ids:string[];lastAt:number};
function isArray(v:unknown):boolean{return Array.isArray(v);}
export function mistakePatterns(records:readonly MistakeRecord[],now:number){
 if(!Number.isSafeInteger(now)||now<0||!isArray(records)||records.length>20000)throw RangeError("Invalid mistake history");
 const ids=new Set(),groups=new Map<string,Group>();
 const cutoff=now-60*86400000;
 for(const r of records){
  if(typeof r.id!=="string"||!r.id||ids.has(r.id)||!Number.isSafeInteger(r.at)||r.at<0||r.at>now||!["verified","student","suggested"].includes(r.classification)||!["open","resolved","dismissed"].includes(r.status)||[r.subject,r.topic,r.skill,r.category,r.activityId,r.questionId].some(s=>typeof s!=="string"||!s.trim()||s.length>200))throw RangeError("Invalid mistake record");
  ids.add(r.id);
  if(r.at<cutoff||r.status!=="open"||r.classification==="suggested")continue;
  const key=JSON.stringify([r.subject,r.topic,r.skill,r.category]);
  let g=groups.get(key);
  if(!g){g={subject:r.subject,topic:r.topic,skill:r.skill,category:r.category,activities:new Set(),questions:new Set(),days:new Set(),ids:[],lastAt:0};groups.set(key,g);}
  g.activities.add(r.activityId);g.questions.add(r.questionId);g.days.add(Math.floor(r.at/86400000));g.ids.push(r.id);g.lastAt=Math.max(g.lastAt,r.at);
 }
 return [...groups.values()].filter(g=>g.activities.size>=2&&g.questions.size>=2).map(g=>({subject:g.subject,topic:g.topic,skill:g.skill,category:g.category,distinctActivities:g.activities.size,distinctQuestions:g.questions.size,distinctDays:g.days.size,mistakeIds:g.ids.sort(),lastAt:g.lastAt,evidence:g.activities.size>=3&&g.questions.size>=3&&g.days.size>=2?"repeated":"emerging",recommendedAction:["forgotten-fact","forgotten-definition","vocabulary"].includes(g.category)?"retrieval": ["formula-selection","misunderstood-concept"].includes(g.category)?"worked-example-then-transfer": ["units","arithmetic","algebra"].includes(g.category)?"targeted-skill-practice":g.category==="misread-question"?"command-word-practice":"review-feedback-then-reattempt"})).sort((a,b)=>b.distinctActivities-a.distinctActivities||b.distinctQuestions-a.distinctQuestions||b.lastAt-a.lastAt||JSON.stringify([a.subject,a.topic,a.skill,a.category]).localeCompare(JSON.stringify([b.subject,b.topic,b.skill,b.category])));
}
