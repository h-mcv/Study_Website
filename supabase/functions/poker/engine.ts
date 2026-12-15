// Shared, deterministic Texas Hold'em rules. No network or account dependencies.
export type Card = number; // 0..51; rank 2..A, suits clubs/diamonds/hearts/spades
export type Seat = {id:string;name:string;stack:number;hole:Card[];street:number;total:number;folded:boolean;actedAt:number|null;last:string};
export type Hand = {seats:Seat[];deck:Card[];board:Card[];dealer:number;turn:number;street:'preflop'|'flop'|'turn'|'river'|'showdown';bet:number;lastRaise:number;smallBlind:number;bigBlind:number;message:string;winners:string[];revealed:string[];payouts:Record<string,number>;deadline:number};
export type Action = 'fold'|'check'|'call'|'raise'|'all-in';
export type Legal = {fold:boolean;check:boolean;call:number;minRaise:number|null;maxRaise:number;allIn:boolean};
export const rank=(c:Card)=>c%13+2;
export const suit=(c:Card)=>Math.floor(c/13);
export const handNames=['High card','One pair','Two pair','Three of a kind','Straight','Flush','Full house','Four of a kind','Straight flush'] as const;
function randomIndex(max:number){const a=new Uint32Array(1),limit=2**32-(2**32%max);do{crypto.getRandomValues(a);}while(a[0]!>=limit);return a[0]!%max;}
export function shuffledDeck(pick=randomIndex):Card[]{const d=Array.from({length:52},(_,i)=>i);for(let i=51;i>0;i--){const j=pick(i+1);if(!Number.isInteger(j)||j<0||j>i)throw Error('Invalid shuffle');[d[i],d[j]]=[d[j]!,d[i]!];}return d;}
function scoreParts(parts:number[]){return parts.concat(Array<number>(6).fill(0)).slice(0,6).reduce((a,b)=>a*15+b,0);}
export function scoreFive(cards:Card[]):number{
 if(cards.length!==5||new Set(cards).size!==5||cards.some(c=>!Number.isInteger(c)||c<0||c>51))throw Error('Invalid cards');
 const ranks=cards.map(rank).sort((a,b)=>b-a),counts=new Map<number,number>();for(const r of ranks)counts.set(r,(counts.get(r)??0)+1);
 const groups=[...counts].sort((a,b)=>b[1]-a[1]||b[0]-a[0]);
 const flush=cards.every(c=>suit(c)===suit(cards[0]!));
 const straight=counts.size===5?(ranks[0]! - ranks[4]! === 4?ranks[0]!:ranks.join(',')==='14,5,4,3,2'?5:0):0;
 const r=groups.map(g=>g[0]),n=groups.map(g=>g[1]);
 if(flush&&straight)return scoreParts([8,straight]);
 if(n[0]===4)return scoreParts([7,...r]);
 if(n[0]===3&&n[1]===2)return scoreParts([6,...r]);
 if(flush)return scoreParts([5,...ranks]);
 if(straight)return scoreParts([4,straight]);
 if(n[0]===3)return scoreParts([3,...r]);
 if(n[0]===2&&n[1]===2)return scoreParts([2,...r]);
 if(n[0]===2)return scoreParts([1,...r]);
 return scoreParts([0,...ranks]);
}
export function bestHand(cards:Card[]):number{
 if(cards.length<5||cards.length>7||new Set(cards).size!==cards.length)throw Error('Invalid hand');
 let best=0;
 for(let a=0;a<cards.length-4;a++)for(let b=a+1;b<cards.length-3;b++)for(let c=b+1;c<cards.length-2;c++)for(let d=c+1;d<cards.length-1;d++)for(let e=d+1;e<cards.length;e++)best=Math.max(best,scoreFive([cards[a]!,cards[b]!,cards[c]!,cards[d]!,cards[e]!]));
 return best;
}
export function handLabel(score:number){return handNames[Math.floor(score/15**5)]??'High card';}
export const pot=(h:Hand)=>h.seats.reduce((sum,s)=>sum+s.total,0);
function nextSeat(h:Hand,from:number,predicate:(s:Seat)=>boolean){for(let n=1;n<=h.seats.length;n++){const i=(from+n+h.seats.length)%h.seats.length;if(predicate(h.seats[i]!))return i;}return -1;}
const live=(s:Seat)=>!s.folded&&s.hole.length===2;
const canAct=(s:Seat)=>live(s)&&s.stack>0;
const needsAction=(h:Hand,s:Seat)=>canAct(s)&&(s.actedAt===null||s.street<h.bet);
function pay(s:Seat,n:number){const amount=Math.min(n,s.stack);s.stack-=amount;s.street+=amount;s.total+=amount;return amount;}
function draw(h:Hand){const c=h.deck.pop();if(c===undefined)throw Error('Deck empty');return c;}
function dealStreet(h:Hand,n:number){draw(h);for(let i=0;i<n;i++)h.board.push(draw(h));}
function turn(h:Hand,index:number,now:number){h.turn=index;h.deadline=now+30000;}
function finish(h:Hand){
 const active=h.seats.filter(live);
 if(active.length>1){while(h.board.length<5)dealStreet(h,h.board.length===0?3:1);h.revealed=active.map(s=>s.id);}
 const scores=new Map(active.map(s=>[s.id,active.length===1?0:bestHand([...s.hole,...h.board])]));
 const amounts=[...new Set(h.seats.map(s=>s.total).filter(n=>n>0))].sort((a,b)=>a-b);
 let lower=0;
 for(const cap of amounts){
  const contributors=h.seats.filter(s=>s.total>=cap),eligible=contributors.filter(live),size=(cap-lower)*contributors.length;lower=cap;
  // An unmatched contribution is returned; folded seats cannot win a contested pot.
  if(contributors.length===1){const s=contributors[0]!;s.stack+=size;continue;}
  if(!eligible.length)throw Error('Invalid pot eligibility');
  const top=Math.max(...eligible.map(s=>scores.get(s.id)!));
  const winners=eligible.filter(s=>scores.get(s.id)===top).sort((a,b)=>(h.seats.indexOf(a)-h.dealer+h.seats.length-1+h.seats.length)%h.seats.length-(h.seats.indexOf(b)-h.dealer+h.seats.length-1+h.seats.length)%h.seats.length);
  const share=Math.floor(size/winners.length),extra=size%winners.length;
  winners.forEach((s,i)=>{const amount=share+(i<extra?1:0);s.stack+=amount;h.payouts[s.id]=(h.payouts[s.id]??0)+amount;});
 }
 h.winners=Object.keys(h.payouts);h.street='showdown';h.turn=-1;h.deadline=0;
 h.message=h.winners.map(id=>{const s=h.seats.find(x=>x.id===id)!;return s.name+' wins '+h.payouts[id]+(active.length>1?' · '+handLabel(scores.get(id)!):'');}).join(' | ')||'Hand finished';
}
function advance(h:Hand,after:number,now:number){
 if(h.seats.filter(live).length<=1){finish(h);return;}
 const able=h.seats.filter(canAct);
 const pending=(s:Seat)=>needsAction(h,s)&&(able.length>1||s.street<h.bet);
 const next=nextSeat(h,after,pending);
 if(next>=0){turn(h,next,now);return;}
 if(able.length<2||h.street==='river'){finish(h);return;}
 h.street=h.street==='preflop'?'flop':h.street==='flop'?'turn':'river';dealStreet(h,h.street==='flop'?3:1);h.bet=0;h.lastRaise=h.bigBlind;
 for(const s of h.seats){s.street=0;s.actedAt=null;s.last=s.folded?'Folded':s.stack===0?'All-in':'';}
 turn(h,nextSeat(h,h.dealer,canAct),now);
}
export function newHand(players:Pick<Seat,'id'|'name'|'stack'>[],previousDealer=-1,now=Date.now(),deck=shuffledDeck()):Hand{
 if(players.length<2||players.length>6||players.filter(p=>p.stack>0).length<2||new Set(players.map(p=>p.id)).size!==players.length||players.some(p=>!Number.isSafeInteger(p.stack)||p.stack<0)||deck.length!==52||new Set(deck).size!==52||deck.some(c=>!Number.isInteger(c)||c<0||c>51))throw Error('Invalid table');
 const h:Hand={seats:players.map(p=>({...p,hole:[],street:0,total:0,folded:p.stack===0,actedAt:null,last:p.stack===0?'Out':''})),deck:[...deck],board:[],dealer:-1,turn:-1,street:'preflop',bet:20,lastRaise:20,smallBlind:10,bigBlind:20,message:'',winners:[],revealed:[],payouts:{},deadline:0};
 h.dealer=nextSeat(h,previousDealer,s=>s.stack>0);
 const headsUp=players.filter(p=>p.stack>0).length===2;
 const sb=headsUp?h.dealer:nextSeat(h,h.dealer,s=>s.stack>0),bb=nextSeat(h,sb,s=>s.stack>0);
 for(let round=0;round<2;round++)for(let i=1;i<=h.seats.length;i++){const s=h.seats[(h.dealer+i)%h.seats.length]!;if(s.stack>0)s.hole.push(draw(h));}
 pay(h.seats[sb]!,h.smallBlind);h.seats[sb]!.last='Small blind';pay(h.seats[bb]!,h.bigBlind);h.seats[bb]!.last='Big blind';
 advance(h,bb,now);return h;
}
export function legal(h:Hand,id:string):Legal{
 const s=h.seats[h.turn],none={fold:false,check:false,call:0,minRaise:null,maxRaise:0,allIn:false};
 if(h.street==='showdown'||!s||s.id!==id||!canAct(s))return none;
 const owed=Math.max(0,h.bet-s.street),max=s.street+s.stack;
 const reopened=s.actedAt===null||h.bet-s.actedAt>=h.lastRaise;
 const opponentCanAct=h.seats.some(other=>other.id!==s.id&&canAct(other));
 const canRaise=reopened&&opponentCanAct&&max>h.bet;
 return {fold:true,check:owed===0,call:Math.min(owed,s.stack),minRaise:canRaise&&max>=h.bet+h.lastRaise?h.bet+h.lastRaise:null,maxRaise:canRaise?max:0,allIn:max<=h.bet||canRaise};
}
export function play(hand:Hand,id:string,action:Action,amount=0,now=Date.now()):Hand{
 const opts=legal(hand,id);if(!opts.fold)throw Error('Not your turn');
 const h=structuredClone(hand),s=h.seats[h.turn]!,before=h.turn;
 if(action==='fold'){s.folded=true;s.last='Folded';}
 else if(action==='check'&&opts.check){s.actedAt=h.bet;s.last='Checked';}
 else if(action==='call'&&opts.call>0){pay(s,opts.call);s.actedAt=h.bet;s.last=s.stack===0?'All-in':'Called '+opts.call;}
 else if((action==='raise'&&opts.minRaise!==null&&Number.isSafeInteger(amount)&&amount>=opts.minRaise&&amount<=opts.maxRaise)||(action==='all-in'&&opts.allIn)){
  const target=action==='all-in'?s.street+s.stack:amount,prior=h.bet;
  pay(s,target-s.street);
  if(s.street>prior){const increase=s.street-prior;if(increase>=h.lastRaise)h.lastRaise=increase;h.bet=s.street;}
  s.actedAt=h.bet;s.last=s.stack===0?'All-in':(prior===0?'Bet ':'Raised to ')+s.street;
 }else throw Error('Illegal action');
 advance(h,before,now);return h;
}
export function expire(h:Hand,now=Date.now()){if(h.street==='showdown'||now<h.deadline)return h;const s=h.seats[h.turn]!;return play(h,s.id,legal(h,s.id).check?'check':'fold',0,now);}
export type PublicHand=Omit<Hand,'deck'|'seats'>&{seats:Seat[];legal:Legal};
export function publicHand(h:Hand,id:string):PublicHand{
 const {deck: _deck,...visible}=h;
 return {...visible,seats:h.seats.map(s=>({...s,hole:s.id===id||h.revealed.includes(s.id)?[...s.hole]:[]})),legal:legal(h,id)};
}
// Bots sample unseen cards; actual opponent hole cards and deck are never inputs.
export function botAction(h:Hand,id:string,random=Math.random):{action:Action;amount?:number}{
 const s=h.seats.find(p=>p.id===id)!,opts=legal(h,id);if(!opts.fold)throw Error('Not bot turn');
 const known=[...s.hole,...h.board],unseen=Array.from({length:52},(_,i)=>i).filter(c=>!known.includes(c));
 const others=h.seats.filter(p=>p.id!==id&&live(p)).length;let equity=0;
 for(let i=0;i<80;i++){
  const pool=[...unseen];const sample=()=>pool.splice(Math.min(pool.length-1,Math.floor(random()*pool.length)),1)[0]!;
  const board=[...h.board];while(board.length<5)board.push(sample());
  const own=bestHand([...s.hole,...board]);let best=own,ties=1;
  for(let j=0;j<others;j++){const v=bestHand([sample(),sample(),...board]);if(v>best){best=v;ties=1;}else if(v===best)ties++;}
  if(own===best)equity+=1/ties;
 }
 equity/=80;
 const odds=opts.call/(pot(h)+opts.call||1);
 if(opts.minRaise!==null&&equity>Math.max(0.54,1/(others+1)+0.23)&&random()<0.65)return {action:'raise',amount:Math.min(opts.maxRaise,Math.max(opts.minRaise,h.bet+Math.floor(pot(h)*0.55)))};
 if(opts.check)return {action:'check'};
 if(equity+0.07>=odds||opts.call<=h.bigBlind&&equity>0.15)return {action:'call'};
 return {action:'fold'};
}
