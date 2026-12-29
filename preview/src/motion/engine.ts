import {duration,ease,stagger,springEasing} from './tokens';
import {motionEnabled,startMotionPreference} from './preference';
import {celebrateRow,flowAnswer,installFancy,justCompleted,landVerdict,openOrClose,revealPurchase,sendOff,sendOffHold} from './fancy';

/**
 * Site-wide choreography. It watches what React has just put on screen (before
 * the browser paints it) and animates the change, so screens need no animation
 * code of their own. It only ever uses the Web Animations API on React's nodes
 * and never edits their attributes or children. Exit animations use throwaway
 * copies placed directly under <body>.
 */

/** Areas that animate themselves or where movement would get in the way. */
const skip='[data-motion-ghost],[data-motion-skip],.parity-game-holder,.react-game-grid,.arcade-solitaire-tableau,.assoc-react-board,.arcade-crossword-board,.arcade-keyboard,.timetable-grid,.katex,math-field,.ML__keyboard,canvas,svg';
/** Sets of choices where one highlight should travel to the new selection. */
const selectionGroups='.sidebar .nav,.bank-tabs,.fc-chips,.fc-curriculum-tabs,.language-tabs,.mh-equation-tabs,.fc-quizlet-tabs,.legacy-admin-tabs,.legacy-chem-tabs,.type-picker,.tt-type-picker,[role="tablist"],.sl-segmented';
const selected='.active,.selected,[aria-current="page"],[aria-selected="true"],[aria-pressed="true"]';
/** Floating surfaces that deserve a short exit when React removes them. */
const overlays='dialog,.parity-search,.settings-help-content,.chat-mention-dropdown,.settings-school-dropdown';
/** Numbers that are worth noticing when they change. */
const counters='.class-tile-count,.fc-count,.stat strong,.nav-activity-badge';

type Box={x:number;y:number;width:number;height:number};
type Direction='up'|'down'|'forward'|'back';

const boxes=new WeakMap<Element,Box>();
const groupChoice=new WeakMap<Element,{element:Element;box:Box}>();
const recentRemovals=new Map<string,number>();
const lastTextChange=new WeakMap<Element,number>();
let intent:{direction:Direction;at:number}|null=null;

const animatable=(node:Node):node is HTMLElement=>node instanceof HTMLElement&&!node.closest(skip);
const visible=(element:HTMLElement)=>element.getClientRects().length>0;
const play=(element:Element,frames:Keyframe[],options:KeyframeAnimationOptions)=>element.animate(frames,{easing:ease.out,fill:'backwards',...options});

/** Position inside the parent, ignoring scrolling and running transforms. */
function boxOf(element:HTMLElement):Box{
 const parent=element.parentElement!;
 const own=element.offsetParent===parent;
 return {x:element.offsetLeft-(own?0:parent.offsetLeft),y:element.offsetTop-(own?0:parent.offsetTop),width:element.offsetWidth,height:element.offsetHeight};
}

/** Note where things are just before an interaction changes them. */
function remember(){
 if(!motionEnabled())return;
 const elements=document.querySelectorAll<HTMLElement>('#content *,.sidebar .nav>*,dialog[open] *');
 if(elements.length<=2500)elements.forEach(element=>{
  if(!(element instanceof HTMLElement)||!element.parentElement)return;
  // Hidden things have no place to glide from.
  if(element.offsetHeight>0&&element.offsetHeight<420)boxes.set(element,boxOf(element));else boxes.delete(element);
 });
 document.querySelectorAll<HTMLElement>(overlays).forEach(element=>{
  const rect=element.getBoundingClientRect();
  if(rect.width)boxes.set(element,{x:rect.left,y:rect.top,width:rect.width,height:rect.height});
 });
 document.querySelectorAll(selectionGroups).forEach(registerGroup);
}

// ---------------------------------------------------------------- Direction

/** Which way the person is going, so that the new screen arrives from there. */
function readIntent(target:Element){
 let direction:Direction|null=null;
 const navLink=target.closest('.sidebar .nav a,.sidebar-footer button');
 if(navLink){
  const items=[...document.querySelectorAll('.sidebar .nav a,.sidebar-footer button')];
  const from=items.findIndex(item=>item.matches('[aria-current="page"]'));
  direction=from>items.indexOf(navLink)?'down':'up';
 }else if(target.closest('.subject-page-back'))direction='back';
 else if(target.closest('.class-tile,.fc-deck,.app-tool-tile'))direction='forward';
 else{
  const choice=target.closest('button,a');
  const group=choice?.closest(selectionGroups);
  if(choice&&group){
   const items=[...group.children];
   const to=items.findIndex(item=>item.contains(choice)),from=items.findIndex(item=>item.matches(selected));
   if(to>=0&&from>=0&&to!==from)direction=to>from?'forward':'back';
  }
 }
 if(direction)intent={direction,at:performance.now()};
}

/** Where arriving content starts from. "up" means it rises into place. */
function offset():string{
 const direction=intent&&performance.now()-intent.at<1500?intent.direction:'up';
 return direction==='forward'?'14px 0':direction==='back'?'-14px 0':direction==='down'?'0 -10px':'0 10px';
}

// ---------------------------------------------------------------- Arrivals

const signature=(element:Element)=>element.tagName+'|'+element.className+'|'+(element.querySelector('h1,h2,h3')?.textContent??'');

/** Bring in a new screen or panel as a short cascade of its main parts. */
function reveal(surface:HTMLElement){
 let container=surface;
 // Step through single-child wrappers to reach the parts a person sees.
 for(let depth=0;depth<4;depth++){
  const children=[...container.children].filter((child):child is HTMLElement=>child instanceof HTMLElement&&visible(child));
  if(children.length!==1||!children[0]!.childElementCount)break;
  container=children[0]!;
 }
 let parts=[...container.children].filter((child):child is HTMLElement=>animatable(child)&&visible(child)&&child.getBoundingClientRect().top<innerHeight);
 if(parts.length<2)parts=[surface];
 const from=offset();
 parts.forEach((part,index)=>{
  // Embedded frames and screen-filling views only fade: sliding them shows a gap at the edge.
  const still=part.matches('iframe')||!!part.querySelector('iframe')||part.offsetHeight>=innerHeight*.75&&part.getBoundingClientRect().bottom<=innerHeight+8;
  play(part,still?[{opacity:0},{opacity:1}]:[{opacity:0,translate:from},{opacity:1,translate:'0 0'}],{duration:duration.enter,delay:Math.min(index*stagger.step,stagger.max)});
  // Tile and card grids cascade one level further, so a page assembles rather than blinks in.
  if(part.matches('.class-grid,.closet-grid,.arcade-catalogue,.tests-exams-columns,.task-page-grid')){
   [...part.children].slice(0,12).forEach((child,position)=>{
    if(child instanceof HTMLElement)play(child,[{opacity:0,scale:.97,translate:'0 8px'},{opacity:1,scale:1,translate:'0 0'}],{duration:duration.enter,delay:Math.min(index*stagger.step,stagger.max)+Math.min(position*28,250)});
   });
  }
 });
 surface.querySelectorAll<HTMLElement>('.fc-progressbar>i').forEach(bar=>play(bar,[{scale:'0 1',transformOrigin:'left'},{scale:'1 1',transformOrigin:'left'}],{duration:600,delay:150}));
 surface.querySelectorAll(selectionGroups).forEach(registerGroup);
}

/** A large block inside the main column counts as a screen rather than a row. */
function isSurface(element:HTMLElement,main:HTMLElement){
 // A pop-up arrives as one piece, with its own entrance.
 if(!main.contains(element)||!visible(element)||element.closest('dialog'))return false;
 const rect=element.getBoundingClientRect();
 return rect.height>=90&&rect.width>=main.clientWidth*.55;
}

// ---------------------------------------------------------------- Departures

/**
 * Leave a short-lived copy where something was. The copy sits outside React's
 * tree, cannot be clicked or focused, and is hidden from assistive technology.
 */
function ghost(source:HTMLElement,parent:Element|null,rect:{left:number;top:number;width:number;height:number},frames:Keyframe[],time:number){
 // Copying a frame, player or custom element would start a second one.
 const live='iframe,video,audio,study-revision,study-practice';
 if(source.matches(live)||source.querySelector(live)||source.getElementsByTagName('*').length>400)return null;
 let copy=source.cloneNode(true) as HTMLElement;
 // A copy must be a plain box: the app must never mistake it for a pop-up that is still open.
 if(copy instanceof HTMLDialogElement){
  const box=document.createElement('div');
  for(const {name,value} of copy.attributes)if(name!=='open')box.setAttribute(name,value);
  box.append(...copy.childNodes);copy=box;
 }
 [copy,...copy.querySelectorAll<HTMLElement>('*')].forEach(node=>{for(const name of ['id','name','autofocus','role','aria-modal'])node.removeAttribute(name);});
 copy.querySelectorAll('dialog[open]').forEach(nested=>nested.removeAttribute('open'));
 // Recreate the ancestors' classes without their boxes, so the copy is styled the same.
 const root=document.createElement('div');
 root.setAttribute('data-motion-ghost','');root.setAttribute('aria-hidden','true');root.inert=true;
 const chain:Element[]=[];
 for(let node=parent;node&&node!==document.body&&node!==document.documentElement;node=node.parentElement)chain.unshift(node);
 let inner:HTMLElement=root;
 for(const node of chain){
  const shell=document.createElement('div');
  shell.className=node.className;
  const theme=node.getAttribute('data-theme'),style=node.classList.contains('preview-shell')?node.getAttribute('style'):null;
  if(theme)shell.setAttribute('data-theme',theme);
  if(style)shell.setAttribute('style',style);
  shell.style.setProperty('display','contents','important');
  inner.append(shell);inner=shell;
 }
 Object.assign(copy.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',right:'auto',bottom:'auto',margin:'0',boxSizing:'border-box',pointerEvents:'none',zIndex:'2147483000',animation:'none'});
 inner.append(copy);document.body.append(root);
 const done=()=>root.remove();
 play(copy,frames,{duration:time,easing:ease.in,fill:'forwards'}).finished.then(done,done);
 return copy;
}

function closeOverlay(element:HTMLElement,parent:Element){
 const box=boxes.get(element);
 if(!box)return;
 const sheet=element.matches('dialog')&&innerWidth<600&&box.y+box.height>=innerHeight-4;
 if(element.matches('dialog,.parity-search')){
  const shade=document.createElement('div');
  shade.setAttribute('data-motion-ghost','');shade.setAttribute('aria-hidden','true');
  Object.assign(shade.style,{position:'fixed',inset:'0',background:element.matches('dialog')?'#12122888':'transparent',pointerEvents:'none',zIndex:'2147482999'});
  document.body.append(shade);
  const done=()=>shade.remove();
  play(shade,[{opacity:1},{opacity:0}],{duration:duration.exit,fill:'forwards'}).finished.then(done,done);
 }
 ghost(element,parent,{left:box.x,top:box.y,width:box.width,height:box.height},
  sheet?[{translate:'0 0'},{translate:'0 100%'}]:[{opacity:1,scale:1,translate:'0 0'},{opacity:0,scale:.97,translate:'0 4px'}],
  sheet?duration.fast:duration.exit);
}

// ---------------------------------------------------------------- Lists

const itemName=/(^|[-_ ])(row|card|item|tile|deck|chip|message|msg|entry)s?($|[-_ ])/;
const sameKind=(a:Element,b:Element)=>a.tagName===b.tagName&&a.className===b.className;
/** A list item: named like one, or one of several alike. Layout pieces such as headers and footers are not. */
function isItem(element:HTMLElement,siblings:HTMLElement[]){
 return /^(LI|TR|ARTICLE)$/.test(element.tagName)||itemName.test(element.className)||siblings.some(other=>other!==element&&sameKind(other,element));
}

/**
 * A finished task is shown ticked off before anything closes up over it, so its
 * card keeps its height until the row goes. Returns how long others should wait.
 */
function holdForSendOff(removedByParent:Map<HTMLElement,HTMLElement[]>){
 for(const [parent,removed] of removedByParent){
  if(!removed.some(justCompleted))continue;
  const card=parent.closest<HTMLElement>('.card'),before=card&&boxes.get(card);
  if(card&&before&&before.height>card.offsetHeight){
   const time=sendOffHold+duration.enter;
   card.animate([{height:before.height+'px'},{height:before.height+'px',offset:sendOffHold/time},{height:card.offsetHeight+'px'}],{duration:time,easing:'ease-out'});
  }
  return sendOffHold;
 }
 return 0;
}

/** Rows that stay glide to their new place, new ones grow in, old ones shrink away. */
function settleList(parent:HTMLElement,added:Set<Node>,removed:HTMLElement[],hold:number){
 const children=[...parent.children].filter((child):child is HTMLElement=>animatable(child)&&visible(child));
 if(children.length>150||parent.matches('main,.preview-shell,.app-body,body'))return;
 // Only things that are repeated count as a list.
 const known=children.filter(child=>!added.has(child)&&boxes.has(child));
 // The first row of an empty list still counts, if it is named like one.
 if(!known.length&&!removed.some(child=>boxes.has(child))&&!children.some(child=>added.has(child)&&itemName.test(child.className)))return;
 let arriving=0;
 for(const child of children){
  const before=boxes.get(child),now=boxOf(child);
  if(added.has(child)){
   if(isItem(child,children)&&child.offsetHeight<420&&!child.matches('dialog,p[role="status"]'))play(child,[{opacity:0,scale:.97,translate:'0 6px'},{opacity:1,scale:1,translate:'0 0'}],{duration:duration.enter,delay:Math.min(arriving++*25,150)});
  }else if(before&&isItem(child,children)){
   const x=before.x-now.x,y=before.y-now.y;
   if((Math.abs(x)>1||Math.abs(y)>1)&&Math.abs(y)<innerHeight)play(child,[{translate:x+'px '+y+'px'},{translate:'0 0'}],{duration:duration.enter,delay:hold});
  }
  boxes.set(child,now);
 }
 if(removed.length>12)return;
 const frame=parent.getBoundingClientRect();
 for(const child of removed){
  const box=boxes.get(child);
  // Only a row leaving a list that stays gets a send-off. Cleared or swapped content goes at once.
  const finished=justCompleted(child);
  if(!box||child.matches(overlays+',p,[role="status"],[role="alert"]')||!finished&&!children.some(other=>!added.has(other)&&sameKind(other,child)))continue;
  const at={left:frame.left+box.x,top:frame.top+box.y,width:box.width,height:box.height};
  if(finished){
   const time=sendOffHold+240;
   const copy=ghost(child,parent,at,[{opacity:1,translate:'0 0'},{opacity:1,translate:'0 0',offset:sendOffHold/time},{opacity:0,translate:'70px 0'}],time);
   if(copy)sendOff(copy);
  }else ghost(child,parent,at,[{opacity:1,scale:1},{opacity:0,scale:.96}],duration.exit);
 }
}

// ---------------------------------------------------------------- Selection

function registerGroup(group:Element){
 const current=[...group.children].filter(child=>child.matches(selected));
 if(current.length===1&&current[0] instanceof HTMLElement)groupChoice.set(group,{element:current[0],box:boxOf(current[0])});
}

/** Skip a choice's own colour fade, so its final colours can be read. */
function settleColours(element:Element){
 void getComputedStyle(element).backgroundColor;
 for(const animation of element.getAnimations())if('transitionProperty' in animation)animation.finish();
}

/** Move one highlight from the old choice to the new one. */
function glide(group:Element){
 const previous=groupChoice.get(group);
 const current=[...group.children].filter(child=>child.matches(selected));
 if(current.length!==1||!(current[0] instanceof HTMLElement)){groupChoice.delete(group);return;}
 const next=current[0],box=boxOf(next);
 groupChoice.set(group,{element:next,box});
 if(!previous||previous.element===next||!previous.element.isConnected||!box.width)return;
 settleColours(next);settleColours(previous.element);
 const style=getComputedStyle(next);
 const fill=style.backgroundColor;
 if(fill==='transparent'||fill==='rgba(0, 0, 0, 0)')return;
 const from=previous.box,time=380,easing=springEasing();
 next.animate([
  {opacity:1,background:fill,transformOrigin:'0 0',transform:`translate(${from.x-box.x}px,${from.y-box.y}px) scale(${from.width/box.width},${from.height/box.height})`},
  {opacity:1,background:fill,transformOrigin:'0 0',transform:'none'}
 ],{pseudoElement:'::before',duration:time,easing});
 // The real background waits for the travelling one to land.
 next.animate([{backgroundColor:'transparent',borderColor:'transparent'},{backgroundColor:'transparent',borderColor:'transparent'}],{duration:time-40});
 // Choices it passes clear their fill for a moment, so it slides under their labels.
 const items=[...group.children],start=items.indexOf(previous.element),end=items.indexOf(next);
 for(const item of items.slice(Math.min(start,end),Math.max(start,end)+1)){
  if(item===next)continue;
  const own=getComputedStyle(item),clear={backgroundColor:'transparent',borderColor:'transparent'};
  item.animate([clear,{...clear,offset:.55},{backgroundColor:own.backgroundColor,borderColor:own.borderColor}],{duration:time});
 }
 next.animate([{color:getComputedStyle(previous.element).color},{color:style.color}],{duration:duration.exit,delay:80,easing:'ease-out',fill:'backwards'});
}

// ---------------------------------------------------------------- Text

function textChanged(element:Element){
 if(!(element instanceof HTMLElement)||!animatable(element))return;
 const now=performance.now(),previous=lastTextChange.get(element)??-Infinity;
 lastTextChange.set(element,now);
 // Clocks and live progress tick constantly; leave those still.
 if(now-previous<1500)return;
 if(element.matches(counters))play(element,[{opacity:0,translate:'0 .45em',filter:'blur(2px)'},{opacity:1,translate:'0 0',filter:'blur(0)'}],{duration:duration.enter});
 else if(element.matches('[role="status"]'))play(element,[{opacity:.25,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:duration.fast});
}

// ---------------------------------------------------------------- Theme

let themeTimer:ReturnType<typeof setTimeout>|undefined;
/** Cross-fade colours when the appearance changes, instead of flashing. */
function blendTheme(){
 const root=document.documentElement;
 if(root.classList.contains('motion-sweeping'))return;
 root.classList.add('motion-theming');
 clearTimeout(themeTimer);
 themeTimer=setTimeout(()=>root.classList.remove('motion-theming'),360);
}

// ---------------------------------------------------------------- Observer

function observe(records:MutationRecord[]){
 if(!motionEnabled())return;
 const added=new Set<Node>(),shown:HTMLElement[]=[],removedByParent=new Map<HTMLElement,HTMLElement[]>(),changedParents=new Set<HTMLElement>(),groups=new Set<Element>(),texts=new Set<Element>();
 const now=performance.now();
 for(const record of records){
  const target=record.target;
  if(target instanceof Element&&target.closest('[data-motion-ghost]'))continue;
  if(record.type==='characterData'){if(target.parentElement)texts.add(target.parentElement);continue;}
  if(record.type==='attributes'){
   const element=target as HTMLElement;
   if(record.attributeName==='hidden'){if(!element.hidden&&record.oldValue!==null&&animatable(element))shown.push(element);}
   else if(record.attributeName==='data-theme'){if(record.oldValue!==element.getAttribute('data-theme'))blendTheme();}
   else{
    const group=element.parentElement;if(group?.matches(selectionGroups))groups.add(group);
    if(element.matches('.task-row.done')&&record.oldValue&&!record.oldValue.split(' ').includes('done')&&justCompleted(element))celebrateRow(element);
   }
   continue;
  }
  const parent=target instanceof HTMLElement?target:null;
  let textOnly=false;
  record.addedNodes.forEach(node=>{
   if(node.nodeType===Node.TEXT_NODE)textOnly=true;
   else if(animatable(node)){added.add(node);if(parent)changedParents.add(parent);}
  });
  record.removedNodes.forEach(node=>{
   if(!(node instanceof HTMLElement)||node.hasAttribute('data-motion-ghost'))return;
   recentRemovals.set(signature(node),now);
   if(!parent||!parent.isConnected||parent.closest(skip))return;
   changedParents.add(parent);
   (removedByParent.get(parent)??removedByParent.set(parent,[]).get(parent)!).push(node);
  });
  if(textOnly&&parent)texts.add(parent);
 }
 for(const [signed,at] of recentRemovals)if(now-at>500)recentRemovals.delete(signed);

 for(const [parent,removed] of removedByParent)for(const node of removed)if(node.matches(overlays))closeOverlay(node,parent);

 const main=document.getElementById('content');
 // New screens: the outermost large blocks among what just appeared.
 const revealed:HTMLElement[]=[];
 if(main){
  const candidates=[...shown,...[...added].filter((node):node is HTMLElement=>node instanceof HTMLElement&&node.isConnected)];
  // On first load the whole shell arrives at once: bring in what is inside the column.
  if([...added].some(node=>node!==main&&node.contains(main)))candidates.push(...[...main.children].filter((child):child is HTMLElement=>child instanceof HTMLElement));
  const surfaces=candidates.filter(element=>isSurface(element,main));
  for(const surface of surfaces){
   if(surfaces.some(other=>other!==surface&&other.contains(surface)))continue;
   // A like-for-like replacement is a refresh, not a new screen.
   if(!shown.includes(surface)&&recentRemovals.has(signature(surface)))continue;
   revealed.push(surface);reveal(surface);
  }
 }
 if(main&&revealed.length)openOrClose(main);
 const inRevealed=(element:Element)=>revealed.some(surface=>surface===element||surface.contains(element));

 const hold=holdForSendOff(removedByParent);
 for(const parent of changedParents){
  if(!parent.isConnected||inRevealed(parent))continue;
  const fresh=[...parent.children].some(child=>revealed.includes(child as HTMLElement));
  if(!fresh)settleList(parent,added,removedByParent.get(parent)??[],hold);
 }
 for(const node of added)if(node instanceof HTMLElement&&node.isConnected){
  node.querySelectorAll(selectionGroups).forEach(registerGroup);
  revealPurchase(node);
  if(!inRevealed(node))flowAnswer(node);
  // A verdict card is large enough to count as a screen, and still deserves its own landing.
  landVerdict(node);
 }
 groups.forEach(glide);
 texts.forEach(textChanged);
}

// ---------------------------------------------------------------- Disclosures

const running=new WeakMap<HTMLDetailsElement,Animation>();
/** Open and close <details> by height, reversing cleanly if clicked mid-way. */
function toggleDetails(event:MouseEvent,summary:Element){
 const details=summary.parentElement;
 if(!(details instanceof HTMLDetailsElement)||details.querySelector(':scope>summary')!==summary||details.closest(skip)||event.defaultPrevented)return;
 event.preventDefault();
 const closing=details.open&&details.dataset.motionClosing===undefined;
 const from=details.offsetHeight;
 running.get(details)?.cancel();
 delete details.dataset.motionClosing;
 details.open=true;
 const full=details.offsetHeight;
 const style=getComputedStyle(details);
 const shut=(summary as HTMLElement).offsetHeight+parseFloat(style.paddingTop)+parseFloat(style.paddingBottom)+parseFloat(style.borderTopWidth)+parseFloat(style.borderBottomWidth);
 const to=closing?shut:full;
 if(closing)details.dataset.motionClosing='';
 const animation=details.animate([{height:from+'px',overflow:'hidden'},{height:to+'px',overflow:'hidden'}],{duration:closing?duration.fast:duration.enter,easing:ease.out});
 running.set(details,animation);
 animation.onfinish=()=>{
  if(running.get(details)!==animation)return;
  running.delete(details);delete details.dataset.motionClosing;
  if(closing)details.open=false;
 };
 if(!closing)for(const child of details.children)if(child!==summary&&child instanceof HTMLElement)play(child,[{opacity:0,translate:'0 -6px'},{opacity:1,translate:'0 0'}],{duration:duration.enter,delay:40});
}

// ---------------------------------------------------------------- Start

export function installMotion(){
 if(typeof document==='undefined'||typeof Element.prototype.animate!=='function')return;
 startMotionPreference();
 // A thrown flashcard leaves from where the finger let it go.
 installFancy((scene,from,to)=>{
  const rect=scene.getBoundingClientRect();
  ghost(scene,scene.parentElement,rect,[{transform:from,opacity:1},{transform:to,opacity:0}],duration.sheet);
 });
 new MutationObserver(observe).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true,attributeFilter:['hidden','class','aria-current','aria-selected','aria-pressed','data-theme']});

 document.addEventListener('pointerdown',remember,{capture:true,passive:true});
 for(const type of ['keydown','input','change'] as const)document.addEventListener(type,remember,{capture:true});
 document.addEventListener('click',event=>{if(motionEnabled()&&event.target instanceof Element){readIntent(event.target);remember();}},{capture:true});
 window.addEventListener('popstate',()=>{intent={direction:'back',at:performance.now()};});

 // Bubble phase, so that a screen that handles the click itself keeps control.
 document.addEventListener('click',event=>{
  const summary=event.target instanceof Element?event.target.closest('summary'):null;
  // A link or control inside the heading keeps its own behaviour.
  if(summary&&motionEnabled()&&!(event.target as Element).closest('a,button,input,select,textarea,label'))toggleDetails(event,summary);
 });

 // A ticked box or chosen option gives a small pop, only when the person does it.
 document.addEventListener('change',event=>{
  const input=event.target;
  if(motionEnabled()&&input instanceof HTMLInputElement&&(input.type==='checkbox'||input.type==='radio')&&input.checked&&!input.closest('.sl-switch'))
   play(input,[{scale:.7},{scale:1.18,offset:.55},{scale:1}],{duration:duration.enter});
 });
 // A rejected field shakes once, so the eye finds it.
 document.addEventListener('invalid',event=>{
  if(motionEnabled()&&event.target instanceof HTMLElement)
   play(event.target,[{translate:'0'},{translate:'-6px'},{translate:'5px'},{translate:'-3px'},{translate:'0'}],{duration:320,easing:'ease-out'});
 },{capture:true});
 // Pictures fade up when they arrive rather than popping in.
 document.addEventListener('load',event=>{
  const image=event.target;
  if(motionEnabled()&&image instanceof HTMLImageElement&&animatable(image)&&image.closest('#content,dialog'))play(image,[{opacity:0},{opacity:1}],{duration:duration.enter});
 },{capture:true});
}
