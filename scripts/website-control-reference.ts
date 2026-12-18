import {readdirSync,readFileSync} from 'node:fs';
import {join,relative} from 'node:path';

/** Build-only static UI inventory. Never ship TSX, handler source, tokens,
 * private state, runtime labels, external URLs, or admin-only controls. */
export type ControlRecord={label:string;kind:string;area:string;location:string;component:string;line:number;action:string;lcOnly?:boolean};
const areas:Record<string,[string,string]> = {
 account:['Settings and account','Settings / Account and recovery'],
 planner:['Planner, timetable, study and tasks','/timetable · /tasks · /study'],
 learning:['Learning and reviewed materials','Study / Classes'],
 flashcards:['Flashcards','/flashcards'],
 classes:['Classes and notebook','/classes'],
 cao:['University Tools','/university-tools'],
 papers:['Past Papers','/past-papers'],
 assessments:['Tests and Exams','/tests-and-exams'],
 'exam-prep':['Exam preparation','/exam-prep (availability varies)'],
 insights:['Insights','/insights'],
 assistant:['Sparky and Maths Helper','/sparky · /maths-helper'],
 games:['Fun and games','/games'],
 chat:['Chat','/chat-rooms'],
 tools:['Study tools','/tools (individual tool pages)'],
 formula:['Formula Book','/formula-book'],
 'formula-book':['Formula Book','/formula-book'],
 mobile:['Mobile workspace','/mobile/'],
 dashboard:['Dashboard','/'],
 community:['Community','/community'],
 parity:['Main navigation and workspace','Sidebar / current workspace'],
 ui:['Shared interface','Current dialog or page']
};
const controls=new Set(['button','Button','NativeButton','IconButton','a','Link','input','NativeInput','TextInput','textarea','NativeTextArea','TextArea','select','NativeSelect','SelectField','Checkbox','RadioGroup','Segmented','Slider','Switch','Toggle','summary','option','label']);
const ignored=/^(?:[×✕✖+\-−↑↓←→…]+|[0-9]+)$/;
function clean(value:string){
 const text=value.replace(/&amp;/g,'&').replace(/&gt;/g,'>').replace(/&lt;/g,'<').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g,' ').trim();
 return text.length>=2&&text.length<=100&&!ignored.test(text)&&/[\p{L}]/u.test(text)&&!/[{}<>]|https?:\/\/|@|(?:sb_secret_|service_role|Bearer\s)/i.test(text)?text:'';
}
function openingEnd(source:string,start:number){
 let brace=0,quote='',escaped=false;
 for(let i=start;i<Math.min(source.length,start+12000);i++){
  const ch=source[i]!;
  if(quote){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch===quote)quote='';continue;}
  if(ch==='"'||ch==="'"||ch==='\x60'){quote=ch;continue;}
  if(ch==='{')brace++;else if(ch==='}')brace=Math.max(0,brace-1);
  else if(ch==='>'&&brace===0)return i;
 }
 return -1;
}
const labelAttrs=['aria-label','label','title','placeholder','name'] as const;
function staticAttr(tag:string,attr:string){
 const re=new RegExp('(?:^|\\s)'+attr+'\\s*=\\s*(?:"([^"]*)"|\\x27([^\\x27]*)\\x27|\\{\\s*"([^"]*)"\\s*\\}|\\{\\s*\\x27([^\\x27]*)\\x27\\s*\\})');
 const m=re.exec(tag);return m?clean(m.slice(1).find(x=>x!==undefined)??''):'';
}
function actionFor(tag:string,kind:string,label:string){
 if(kind==='a'||kind==='Link')return 'Navigate or open the linked resource.';
 if(kind==='summary')return 'Expand or collapse the named section.';
 if(kind==='option')return 'Select this option in the surrounding dropdown.';
 if(kind==='label')return 'Identifies the adjacent form field or control.';
 if(/^(?:input|NativeInput|TextInput|textarea|NativeTextArea|TextArea)$/.test(kind))return 'Enter or edit '+label+'; saving depends on the surrounding form.';
 if(/^(?:select|NativeSelect|SelectField|Segmented|RadioGroup|Slider|Checkbox|Switch|Toggle)$/.test(kind))return 'Choose or change '+label+' in the surrounding form.';
 const handler=/\bonClick\s*=\s*\{\s*([A-Za-z_$][\w$]*)\s*\}/.exec(tag)?.[1];
 // A short human-readable action hint only, not the implementation body.
 const hint=handler?.replace(/^(?:handle|on)(?=[A-Z])/,'').replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/[_$]+/g,' ').trim();
 return hint&&hint.length<55?'Button action hint: '+hint.toLowerCase()+'. See feature guide for behaviour.':'Activates the named control in this component; see feature guide for effects.';
}
export function extractControls(source:string,path:string):ControlRecord[]{
 const parts=path.replaceAll('\\','/').split('/');
 const group=parts[0]==='features'?parts[1]??'':parts[0]??'';
 if(/(?:^|\/)(?:admin|design-system|fixtures|__tests__)(?:\/|$)|(?:\.test|\.spec)\.tsx$|(?:^|\/)Admin[^/]*\.tsx$/i.test(path)||!areas[group]&&path!=='App.tsx')return [];
 const [area,location]=areas[group]??['Website navigation','Main workspace'];
 const component=(parts.at(-1)??'').replace(/\.tsx$/,'');
 const lcOnly=group==='cao'||group==='formula'||group==='formula-book';
 const result:ControlRecord[]=[];
 const re=/<([A-Za-z][\w]*)\b/g;
 for(const m of source.matchAll(re)){
  const kind=m[1]??'';if(!controls.has(kind)||m.index===undefined)continue;
  const end=openingEnd(source,m.index+m[0].length);if(end<0)continue;
  const tag=source.slice(m.index,end+1);
  const labels=new Set<string>();
  for(const attr of labelAttrs){
   const label=staticAttr(tag,attr);if(label&&attr!=='name')labels.add(label);
   // Conditional accessible labels with literal alternatives only.
   const dynamic=new RegExp('(?:^|\\s)'+attr+'\\s*=\\s*\\{[^{}\\n]{0,100}\\?\\s*(["\\x27])([^"\\x27]+)\\1\\s*:\\s*(["\\x27])([^"\\x27]+)\\3\\s*\\}').exec(tag);
   if(dynamic)for(const text of [dynamic[2],dynamic[4]]){const value=clean(text??'');if(value)labels.add(value);}
  }
  if(!tag.endsWith('/>')){
   const after=source.slice(end+1,end+301);
   const closing=after.indexOf('</'+kind+'>');
   if(closing>=0){
    const body=after.slice(0,closing).trim();
    if(!/[{<]/.test(body)){const label=clean(body);if(label)labels.add(label);}
    else if(!body.includes('{')){const label=clean(body.replace(/<[^>]*>/g,' '));if(label)labels.add(label);}
    const choice=/^\{[^{}]{0,100}\?\s*(["'])([^"']+)\1\s*:\s*(["'])([^"']+)\3\s*\}$/.exec(body);
    if(choice)for(const text of [choice[2],choice[4]]){const value=clean(text??'');if(value)labels.add(value);}
   }
  }
  for(const label of labels){
   const line=source.slice(0,m.index).split('\n').length;
   result.push({label,kind,area,location,component,line,action:actionFor(tag,kind,label),...(lcOnly?{lcOnly:true}:{})});
  }
 }
 // Static option arrays used by mapped/segmented controls. Only public literal
 // labels, never their values or handlers. Some are headings; mark them as candidates.
 for(const m of source.matchAll(/\blabel\s*:\s*(?:"([^"\n]{2,100})"|'([^'\n]{2,100})')/g)){
  const label=clean(m[1]??m[2]??'');
  if(!label||m.index===undefined)continue;
  const line=source.slice(0,m.index).split('\n').length;
  result.push({label,kind:'choice',area,location,component,line,action:'Static option label from this component; may appear in a selector, tab or mapped control. Confirm the surrounding feature.',...(lcOnly?{lcOnly:true}:{})});
 }
 return result;
}
export function buildControlReference(root:string){
 const rows:ControlRecord[]=[];
 function walk(dir:string){
  for(const item of readdirSync(dir,{withFileTypes:true})){
   const path=join(dir,item.name);
   if(item.isDirectory()){if(!/^(?:admin|node_modules|__tests__|fixtures)$/i.test(item.name))walk(path);}
   else if(item.isFile()&&item.name.endsWith('.tsx'))rows.push(...extractControls(readFileSync(path,'utf8'),relative(root,path)));
  }
 }
 walk(root);
 const seen=new Set<string>();
 return rows.filter(r=>{const key=[r.component,r.label,r.kind,r.action].join('|');if(seen.has(key))return false;seen.add(key);return true;}).sort((a,b)=>a.area.localeCompare(b.area)||a.component.localeCompare(b.component)||a.line-b.line);
}

/** Human-readable output generated from exactly the same inventory as Sparky. */
export function renderControlReference(rows:readonly ControlRecord[]){
 const cell=(value:string)=>value.replaceAll('|','\\|').replaceAll('\n',' ');
 let result='# Source-generated website control index\n\n'+rows.length+' static labelled controls and options. Conditional, dynamic and icon-only controls may not be represented. Component location is a source anchor, not a guarantee of screen coordinates or visibility.\n\n';
 let area='';
 for(const row of rows){
  if(row.area!==area){area=row.area;result+='\n## '+area+'\n\n| Label | Type | Location | Source | Action |\n| --- | --- | --- | --- | --- | --- |\n';}
  result+='| '+[row.label,row.kind,row.location,row.component+'.tsx:'+row.line,row.action].map(cell).join(' | ')+' |\n';
 }
 return result;
}
