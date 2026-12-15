// Shared, deterministic Texas Hold'em rules. No network or account dependencies.
export type Card = number; // 0..51; rank 2..A, suits clubs/diamonds/hearts/spades
export type Seat = {id:string;name:string;stack:number;hole:Card[];street:number;total:number;folded:boolean;actedAt:number|null;last:string};
export type Hand = {seats:Seat[];deck:Card[];board:Card[];dealer:number;turn:number;street:'preflop'|'flop'|'turn'|'river'|'showdown';bet:number;lastRaise:number;smallBlind:number;bigBlind:number;message:string;winners:string[];revealed:string[];payouts:Record<string,number>;returned?:Record<string,number>;deadline:number};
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
function straightHigh(ranks:number[]){
 const set=new Set(ranks);if(set.has(14))set.add(1);
 for(let high=14;high>=5;high--){let ok=true;for(let i=0;i<5;i++)if(!set.has(high-i)){ok=false;break;}if(ok)return high;}
 return 0;
}
/** Direct five-to-seven card evaluator. Avoids 21 five-card allocations per
 * river simulation while retaining exact category and kicker ordering. */
export function bestHand(cards:Card[]):number{
 if(cards.length<5||cards.length>7||new Set(cards).size!==cards.length||cards.some(c=>!Number.isInteger(c)||c<0||c>51))throw Error('Invalid hand');
 const counts=Array<number>(15).fill(0),suits:number[][]=[[],[],[],[]];
 for(const c of cards){const r=rank(c);counts[r]=counts[r]!+1;suits[suit(c)]!.push(r);}
 const ranks=Array.from({length:13},(_,i)=>14-i).filter(r=>counts[r]!>0);
 const flush=suits.find(s=>s.length>=5)?.sort((a,b)=>b-a);
 const sf=flush?straightHigh(flush):0;if(sf)return scoreParts([8,sf]);
 const quad=ranks.find(r=>counts[r]===4);if(quad)return scoreParts([7,quad,ranks.find(r=>r!==quad)!]);
 const trip=ranks.find(r=>counts[r]!>=3),pair=ranks.find(r=>r!==trip&&counts[r]!>=2);
 if(trip&&pair)return scoreParts([6,trip,pair]);
 if(flush)return scoreParts([5,...flush.slice(0,5)]);
 const straight=straightHigh(ranks);if(straight)return scoreParts([4,straight]);
 if(trip)return scoreParts([3,trip,...ranks.filter(r=>r!==trip).slice(0,2)]);
 const pairs=ranks.filter(r=>counts[r]===2);
 if(pairs.length>=2)return scoreParts([2,pairs[0]!,pairs[1]!,ranks.find(r=>r!==pairs[0]&&r!==pairs[1])!]);
 if(pairs.length===1)return scoreParts([1,pairs[0]!,...ranks.filter(r=>r!==pairs[0]).slice(0,3)]);
 return scoreParts([0,...ranks.slice(0,5)]);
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
  if(contributors.length===1){const s=contributors[0]!;s.stack+=size;(h.returned??={})[s.id]=((h.returned??{})[s.id]??0)+size;continue;}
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
 // A short forced blind must not require the last solvent player to call phantom chips.
 if(able.length===1)h.bet=Math.min(h.bet,Math.max(...h.seats.filter(live).map(s=>s.street)));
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
 const h:Hand={seats:players.map(p=>({...p,hole:[],street:0,total:0,folded:p.stack===0,actedAt:null,last:p.stack===0?'Out':''})),deck:[...deck],board:[],dealer:-1,turn:-1,street:'preflop',bet:20,lastRaise:20,smallBlind:10,bigBlind:20,message:'',winners:[],revealed:[],payouts:{},returned:{},deadline:0};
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
// The AI receives an explicit observation with no opponent hole cards or deck.
type BotSeat=Pick<Seat,'id'|'stack'|'street'|'total'|'last'|'folded'> & {active:boolean};
export type BotObservation={id:string;hole:Card[];board:Card[];seats:BotSeat[];dealer:number;turn:number;street:Hand['street'];bet:number;bigBlind:number;legal:Legal};
export function observeBot(h:Hand,id:string):BotObservation{
 const s=h.seats.find(p=>p.id===id),opts=legal(h,id);if(!s||!opts.fold)throw Error('Not bot turn');
 return {id,hole:[...s.hole],board:[...h.board],seats:h.seats.map(p=>({id:p.id,stack:p.stack,street:p.street,total:p.total,last:p.last,folded:p.folded,active:live(p)})),dealer:h.dealer,turn:h.turn,street:h.street,bet:h.bet,bigBlind:h.bigBlind,legal:opts};
}
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
function startingStrength(a:Card,b:Card){
 const hi=Math.max(rank(a),rank(b)),lo=Math.min(rank(a),rank(b)),gap=hi-lo;
 if(gap===0)return 0.48+(hi-2)*0.043;
 return clamp((hi-2)*0.035+(lo-2)*0.022+(suit(a)===suit(b)?0.09:0)+(gap===1?0.08:gap===2?0.04:0),0,1);
}
function rangeWeight(a:Card,b:Card,board:Card[],opponent:BotSeat,blind:number){
 const strength=board.length>=3?clamp(bestHand([a,b,...board])/(15**5*8),0,1):startingStrength(a,b);
 const aggressive=/^(Raised|Bet)/.test(opponent.last)||opponent.last==='All-in'&&opponent.street>=blind*3;
 const called=/^Called/.test(opponent.last)&&opponent.street>=blind*2;
 // Broad imperfect ranges: an aggressive player can still have any two cards.
 const bias=aggressive?3.5:called?1.3:0;
 return 1+bias*strength*strength;
}
type Layer={size:number;opponents:string[];contested:boolean};
function callLayers(o:BotObservation):Layer[]{
 const own=o.seats.find(p=>p.id===o.id)!;
 const total=own.total+o.legal.call;
 const rows=o.seats.map(p=>({...p,contribution:p.id===o.id?total:p.total}));
 const caps=[...new Set(rows.map(p=>Math.min(p.contribution,total)).filter(n=>n>0))].sort((a,b)=>a-b);
 let lower=0;
 return caps.map(cap=>{const contributors=rows.filter(p=>p.contribution>=cap),size=(cap-lower)*contributors.length;lower=cap;
  return {size,opponents:contributors.filter(p=>p.id!==o.id&&p.active).map(p=>p.id),contested:contributors.length>1};
 });
}
export type BotEstimate={equity:number;nonLossRate:number;callReturn:number;contestablePot:number;samples:number};
export function estimateBot(o:BotObservation,random=Math.random,samples=384):BotEstimate{
 if(!o.legal.fold||o.hole.length!==2)throw Error('Not bot turn');
 samples=Math.max(1,Math.min(1500,Math.floor(samples)));
 const known=[...o.hole,...o.board],unseen=Array.from({length:52},(_,i)=>i).filter(c=>!known.includes(c));
 const others=o.seats.filter(p=>p.id!==o.id&&p.active),layers=callLayers(o);
 const pick=(max:number)=>Math.min(max-1,Math.max(0,Math.floor(random()*max)));
 let equity=0,expected=0,nonLoss=0;
 for(let i=0;i<samples;i++){
  const pool=[...unseen],hands=new Map<string,Card[]>();
  // Sample broad opponent ranges from publicly observed actions before drawing
  // the unknown community cards. Actual hidden cards are never consulted.
  for(const p of others){
   const pair=()=>{const first=pick(pool.length),second=pick(pool.length-1);return [pool[first]!,pool[second>=first?second+1:second]!] as const;};
   let [a,b]=pair();const weight=rangeWeight(a,b,o.board,p,o.bigBlind);
   if(/^(Raised|Bet|Called|All-in)/.test(p.last)){
    const [x,y]=pair();
    const alternative=rangeWeight(x,y,o.board,p,o.bigBlind);
    if(random()<alternative/(weight+alternative)){a=x;b=y;}
   }
   pool.splice(pool.indexOf(a),1);pool.splice(pool.indexOf(b),1);hands.set(p.id,[a,b]);
  }
  const board=[...o.board];while(board.length<5)board.push(pool.splice(pick(pool.length),1)[0]!);
  const own=bestHand([...o.hole,...board]),scores=new Map([...hands].map(([id,cards])=>[id,bestHand([...cards,...board])]));
  let best=own,ties=1;
  for(const score of scores.values()){if(score>best){best=score;ties=1;}else if(score===best)ties++;}
  if(own===best){equity+=1/ties;nonLoss++;}
  for(const layer of layers){
   const eligible=layer.opponents.map(id=>scores.get(id)!).filter(v=>v!==undefined);
   const top=Math.max(own,...eligible);
   if(own===top)expected+=layer.size/(1+eligible.filter(v=>v===own).length);
  }
 }
 return {equity:equity/samples,nonLossRate:nonLoss/samples,callReturn:expected/samples,contestablePot:layers.filter(l=>l.contested).reduce((sum,l)=>sum+l.size,0),samples};
}
function unbeatableOnRiver(o:BotObservation){
 if(o.board.length!==5)return false;
 const known=[...o.hole,...o.board],remaining=Array.from({length:52},(_,i)=>i).filter(c=>!known.includes(c));
 const score=bestHand(known);
 for(let i=0;i<remaining.length-1;i++)for(let j=i+1;j<remaining.length;j++)if(bestHand([remaining[i]!,remaining[j]!,...o.board])>score)return false;
 return true;
}
export function chooseBotAction(o:BotObservation,random=Math.random):{action:Action;amount?:number}{
 const opts=o.legal,own=o.seats.find(p=>p.id===o.id)!;
 if(!opts.fold)throw Error('Not bot turn');
 const others=o.seats.filter(p=>p.id!==o.id&&p.active).length;
 const {equity,nonLossRate,callReturn,contestablePot}=estimateBot(o,random);
 const profile=[...o.id].reduce((n,c)=>n+c.charCodeAt(0),0)%5;
 const caution=(profile-2)*0.025;
 const valueThreshold=clamp(1/(others+1)+0.13+caution,0.31,0.68);
 const preflop=o.street==='preflop',strength=startingStrength(o.hole[0]!,o.hole[1]!);
 const favorable=equity>valueThreshold&&(!preflop||strength>0.38||equity>0.63);
 const strong=equity>Math.max(0.76,valueThreshold+0.21);
 const premium=preflop&&strength>=0.87;
 const position=(o.turn-o.dealer+o.seats.length)%o.seats.length;
 const bluff=!preflop&&opts.check&&others===1&&position>0&&equity>0.15&&equity<0.44&&random()<0.07;
 if(opts.minRaise!==null&&(strong||premium||favorable&&random()<0.63||bluff)){
  const potSize=Math.max(o.bigBlind,contestablePot-opts.call);
  const addition=preflop&&o.bet<=o.bigBlind?o.bigBlind*(2+Math.floor(random()*2)):Math.max(o.bigBlind,Math.floor(potSize*(strong?0.72:bluff?0.32:0.46)));
  const target=Math.min(opts.maxRaise,Math.max(opts.minRaise,o.bet+addition));
  // Do not casually commit almost the whole stack on marginal equity.
  if(strong||premium||target-own.street<own.stack*0.65)return {action:'raise',amount:target};
 }
 if(opts.check)return {action:'check'};
 // Only the pots the player can actually win count toward the call price.
 // A small margin models future bets and estimation uncertainty.
 const margin=opts.call*(preflop?0.13:0.06)+o.bigBlind*(0.08+caution);
 // Casual AI is intentionally more willing to see a flop when the price is
 // small, but does not chase expensive bets with weak cards. The thresholds
 // scale with opponents, remaining stack, blinds and the contestable pot.
 const cheap=opts.call<=own.stack*0.09&&opts.call<own.stack;
 const unopened=preflop&&o.bet<=o.bigBlind&&opts.call<=o.bigBlind;
 const floor=clamp(0.55/(others+1)+caution*0.5,0.07,0.29);
 // Some speculative hands still fold in larger tables. Vary this by bot
 // personality without changing sound calls or heads-up blind completions.
 if(cheap&&unopened&&equity>=floor&&(others===1||strength>=0.32||random()<clamp(0.52-caution*2,0.35,0.7)))return {action:'call'};
 const smallRaise=preflop&&o.bet<=3*o.bigBlind&&opts.call<=2.5*o.bigBlind;
 const smallFlop=o.street==='flop'&&opts.call<=1.5*o.bigBlind;
 if(cheap&&(smallRaise||smallFlop)&&equity>=floor&&callReturn>=opts.call*(0.78+caution))return {action:'call'};
 if(callReturn>=opts.call+margin||o.street==='river'&&(callReturn>=opts.call||nonLossRate===1&&unbeatableOnRiver(o))||strong||premium&&equity>=0.45)return {action:'call'};
 return {action:'fold'};
}
export function botAction(h:Hand,id:string,random=Math.random){return chooseBotAction(observeBot(h,id),random);}

/** A presentation-only pause, independent of hidden cards and chosen action.
 * Gives each bot a readable turn without changing any live-room timing. */
export function botThinkDelay(h:Hand,id:string,random=Math.random):number{
 const o=legal(h,id);if(!o.fold)throw Error('Not bot turn');
 const pressure=o.call>=h.bigBlind*3?350:0;
 return Math.round(1000+clamp(random(),0,1)*1450+pressure);
}
