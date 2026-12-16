/** Ported from the original index.html game helpers and mount functions.
 * Randomness is injectable so the mechanics can be tested independently. */
export type Random=()=>number;
function randomIndex(length:number,random:Random){
 const r=random();if(!Number.isFinite(r)||r<0||r>=1||!Number.isInteger(length)||length<1)throw Error('Invalid random selection.');
 return Math.floor(r*length);
}
export function shuffle<T>(input:readonly T[],random:Random=Math.random){
 const result=[...input];
 for(let i=result.length-1;i>0;i--){const j=randomIndex(i+1,random);[result[i],result[j]]=[result[j]!,result[i]!];}
 return result;
}
export type Mark='X'|'O';
export type TicCell=Mark|null;
const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]] as const;
export function ticWinner(board:readonly TicCell[]):Mark|'draw'|null{
 if(board.length!==9)throw Error('Invalid board.');
 for(const [a,b,c] of lines)if(board[a]&&board[a]===board[b]&&board[a]===board[c])return board[a]!;
 return board.every(Boolean)?'draw':null;
}
export function ticComputer(board:readonly TicCell[]):TicCell[]{
 const result=[...board];
 if(ticWinner(board))return result;
 const empties=result.flatMap((v,i)=>v===null?[i]:[]);
 for(const mark of ['O','X'] as const){
  for(const i of empties){result[i]=mark;if(ticWinner(result)===mark){result[i]='O';return result;}result[i]=null;}
 }
 const choice=[4,0,2,6,8,1,3,5,7].find(i=>result[i]===null);
 if(choice!==undefined)result[choice]='O';
 return result;
}
const suits=['♠','♥','♦','♣'] as const;
const ranks=['A','2','3','4','5','6','7','8','9','10','J','Q','K'] as const;
export type Card={suit:typeof suits[number];rank:typeof ranks[number];value:number};
export function freshDeck():Card[]{return suits.flatMap(suit=>ranks.map((rank,i)=>({suit,rank,value:i+1})));}
export type HigherLowerState={deck:Card[];current:Card;streak:number;status:'playing'|'lost'|'complete';message:string};
export function startHigherLower(random:Random=Math.random):HigherLowerState{
 const deck=shuffle(freshDeck(),random),current=deck.pop()!;
 return {deck,current,streak:0,status:'playing',message:'Will the next card be higher or lower?'};
}
export function guessCard(state:HigherLowerState,direction:'higher'|'lower'):HigherLowerState{
 if(state.status!=='playing'||!state.deck.length)return state;
 const deck=[...state.deck],current=deck.pop()!;
 const tie=current.value===state.current.value,correct=direction==='higher'?current.value>state.current.value:current.value<state.current.value;
 const streak=state.streak+Number(correct);
 return {deck,current,streak,status:!tie&&!correct?'lost':deck.length?'playing':'complete',message:tie?'Push — another '+current.rank+'. Streak continues.':correct?'Correct! Keep going.':'Not quite — streak ends at '+streak+'.'};
}
export type Direction='left'|'right'|'up'|'down';
export type GridState={tiles:number[];score:number};
export function slideRow(row:readonly number[]){
 const values=row.filter(Boolean),merged:number[]=[];let points=0;
 for(let i=0;i<values.length;i++){
  const value=values[i]!;
  if(i+1<values.length&&value===values[i+1]){merged.push(value*2);points+=value*2;i++;}
  else merged.push(value);
 }
 while(merged.length<4)merged.push(0);
 return {row:merged,points};
}
function addTile(tiles:readonly number[],random:Random){
 const next=[...tiles],empty=next.flatMap((v,i)=>v===0?[i]:[]);
 if(empty.length)next[empty[randomIndex(empty.length,random)]!]=randomIndex(10,random)<9?2:4;
 return next;
}
export function start2048(random:Random=Math.random):GridState{return {tiles:addTile(addTile(Array<number>(16).fill(0),random),random),score:0};}
export type TileMotion={from:number;to:number;value:number};
/** One deterministic plan drives both rules and animation. Every original tile
 * has exactly one destination, and a merged tile cannot merge again this turn. */
export function plan2048(tiles:readonly number[],direction:Direction){
 if(tiles.length!==16)throw Error('Invalid grid.');
 const result=Array<number>(16).fill(0),motions:TileMotion[]=[],merged:number[]=[];
 let points=0;
 for(let n=0;n<4;n++){
  let indices=Array.from({length:4},(_,i)=>direction==='left'||direction==='right'?4*n+i:4*i+n);
  if(direction==='right'||direction==='down')indices=indices.reverse();
  const sources=indices.filter(i=>tiles[i]!==0);
  let dest=0;
  for(let i=0;i<sources.length;i++){
   const from=sources[i]!,to=indices[dest++]!,value=tiles[from]!;
   motions.push({from,to,value});
   if(i+1<sources.length&&tiles[sources[i+1]!]===value){
    motions.push({from:sources[++i]!,to,value});result[to]=value*2;points+=value*2;merged.push(to);
   }else result[to]=value;
  }
 }
 return {tiles:result,motions,merged,points,changed:result.some((v,i)=>v!==tiles[i])};
}
export function move2048(state:GridState,direction:Direction,random:Random=Math.random):GridState{
 const plan=plan2048(state.tiles,direction);
 return plan.changed?{tiles:addTile(plan.tiles,random),score:state.score+plan.points}:state;
}
export function canMove2048(tiles:readonly number[]){
 return tiles.some((value,i)=>value===0||(i%4!==3&&tiles[i+1]===value)||(i<12&&tiles[i+4]===value));
}
export type MineState={mines:number[];revealed:number[];flagged:number[];status:'playing'|'won'|'lost'};
export const startMines=():MineState=>({mines:[],revealed:[],flagged:[],status:'playing'});
export function mineNeighbours(i:number){
 const result:number[]=[],r=Math.floor(i/9),c=i%9;
 for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++)if((dr||dc)&&r+dr>=0&&r+dr<9&&c+dc>=0&&c+dc<9)result.push((r+dr)*9+c+dc);
 return result;
}
export function adjacentMines(state:MineState,i:number){return mineNeighbours(i).filter(n=>state.mines.includes(n)).length;}
export function flagMine(state:MineState,i:number):MineState{
 if(!Number.isInteger(i)||i<0||i>=81||state.status!=='playing'||state.revealed.includes(i))return state;
 return {...state,flagged:state.flagged.includes(i)?state.flagged.filter(n=>n!==i):[...state.flagged,i]};
}
export function revealMine(state:MineState,i:number,random:Random=Math.random):MineState{
 if(!Number.isInteger(i)||i<0||i>=81||state.status!=='playing'||state.revealed.includes(i)||state.flagged.includes(i))return state;
 const safe=new Set([i,...mineNeighbours(i)]);
 const mines=state.mines.length?state.mines:shuffle(Array.from({length:81},(_,n)=>n).filter(n=>!safe.has(n)),random).slice(0,10);
 if(mines.includes(i))return {...state,mines,revealed:[...new Set([...state.revealed,...mines])],status:'lost'};
 const revealed=new Set(state.revealed),stack=[i];
 while(stack.length){
  const n=stack.pop()!;
  if(revealed.has(n)||state.flagged.includes(n)||mines.includes(n))continue;
  revealed.add(n);
  if(!mineNeighbours(n).some(v=>mines.includes(v)))stack.push(...mineNeighbours(n));
 }
 return {...state,mines,revealed:[...revealed],status:revealed.size===71?'won':'playing'};
}

/** Open all adjacent unflagged cells when the number of flags matches the clue. */
export function chordMine(state:MineState,i:number):MineState{
 if(state.status!=='playing'||!state.revealed.includes(i))return state;
 const neighbours=mineNeighbours(i),count=adjacentMines(state,i);
 if(!count||neighbours.filter(n=>state.flagged.includes(n)).length!==count)return state;
 return neighbours.reduce((current,n)=>revealMine(current,n),state);
}

/** Snake uses the original speed, board-size and wall options. A full board
 * ends in a win instead of repeatedly attempting to spawn an apple. */
export type SnakeState={size:number;body:number[];direction:Direction;food:number|null;score:number;status:'playing'|'lost'|'won'};
const opposite:Record<Direction,Direction>={left:'right',right:'left',up:'down',down:'up'};
export function snakeDirection(current:Direction,requested:Direction){return requested===opposite[current]?current:requested;}
function snakeFood(size:number,body:readonly number[],random:Random){
 const occupied=new Set(body),empty=Array.from({length:size*size},(_,i)=>i).filter(i=>!occupied.has(i));
 return empty.length?empty[randomIndex(empty.length,random)]!:null;
}
export function startSnake(size=18,random:Random=Math.random):SnakeState{
 if(![12,18,26].includes(size))throw Error('Invalid snake board size.');
 const middle=Math.floor(size/2),head=middle*size+middle,body=[head,head-1,head-2];
 return {size,body,direction:'right',food:snakeFood(size,body,random),score:0,status:'playing'};
}
export function tickSnake(state:SnakeState,requested:Direction,wrap:boolean,random:Random=Math.random):SnakeState{
 if(state.status!=='playing')return state;
 const {size,body}=state,head=body[0]!,direction=snakeDirection(state.direction,requested);
 let x=head%size,y=Math.floor(head/size);
 if(direction==='left')x--;else if(direction==='right')x++;else if(direction==='up')y--;else y++;
 if(wrap){x=(x+size)%size;y=(y+size)%size;}
 else if(x<0||x>=size||y<0||y>=size)return {...state,direction,status:'lost'};
 const next=y*size+x;
 const eating=next===state.food;
 if((eating?body:body.slice(0,-1)).includes(next))return {...state,direction,status:'lost'};
 const nextBody=[next,...(eating?body:body.slice(0,-1))];
 const food=eating?snakeFood(size,nextBody,random):state.food;
 return {...state,direction,body:nextBody,food,score:state.score+Number(eating),status:food===null?'won':'playing'};
}
export type MoleState={score:number;hole:number|null;phase:'idle'|'waiting'|'visible'|'finished'};
export const startMole=():MoleState=>({score:0,hole:null,phase:'waiting'});
export function showMole(state:MoleState,random:Random=Math.random):MoleState{
 return state.phase==='waiting'?{...state,phase:'visible',hole:randomIndex(9,random)}:state;
}
export function hideMole(state:MoleState):MoleState{
 return state.phase==='visible'?{...state,phase:'waiting',hole:null}:state;
}
export function hitMole(state:MoleState,hole:number):MoleState{
 return state.phase==='visible'&&state.hole===hole?{...state,score:state.score+1,phase:'waiting',hole:null}:state;
}
export function finishMole(state:MoleState):MoleState{
 return {...state,phase:'finished',hole:null};
}

export type BlockShape=readonly (readonly [number,number])[];
export const blockShapes:readonly BlockShape[]=[
 [[0,0]],[[0,0],[0,1]],[[0,0],[1,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[2,0]],
 [[0,0],[0,1],[1,0],[1,1]],[[0,0],[0,1],[0,2],[1,0]],[[0,0],[0,1],[0,2],[1,2]],
 [[0,0],[1,0],[2,0],[2,1]],[[0,0],[1,0],[2,0],[0,1]],[[0,0],[0,1],[1,1],[1,2]],
 [[0,1],[0,2],[1,0],[1,1]],[[0,0],[0,1],[0,2],[1,1]],[[0,0],[1,0],[1,1],[2,1]],
 [[0,0],[0,1],[0,2],[0,3]],[[0,0],[1,0],[2,0],[3,0]]
];
export const blockColors=['#3498db','#e74c3c','#2ecc71','#f1c40f','#9b59b6','#e67e22','#1abc9c'] as const;
export type BlockPiece={shape:BlockShape;color:number;used:boolean};
export type BlockState={grid:(number|null)[];pieces:BlockPiece[];score:number;over:boolean};
function blockPieces(random:Random):BlockPiece[]{return Array.from({length:3},()=>({shape:blockShapes[randomIndex(blockShapes.length,random)]!,color:randomIndex(blockColors.length,random),used:false}));}
export function startBlocks(random:Random=Math.random):BlockState{return {grid:Array<number|null>(64).fill(null),pieces:blockPieces(random),score:0,over:false};}
export function canPlaceBlock(grid:readonly (number|null)[],shape:BlockShape,row:number,col:number){
 return Number.isInteger(row)&&Number.isInteger(col)&&row>=0&&row<8&&col>=0&&col<8&&shape.length>0&&shape.every(([dr,dc])=>{
  const r=row+dr,c=col+dc;return r>=0&&r<8&&c>=0&&c<8&&grid[r*8+c]===null;
 });
}
export function canPlaceAnyBlock(grid:readonly (number|null)[],pieces:readonly BlockPiece[]){
 return pieces.some(piece=>!piece.used&&grid.some((_,i)=>canPlaceBlock(grid,piece.shape,Math.floor(i/8),i%8)));
}
export function placeBlock(state:BlockState,index:number,row:number,col:number,random:Random=Math.random):BlockState{
 const piece=state.pieces[index];
 if(state.over||!piece||piece.used||!canPlaceBlock(state.grid,piece.shape,row,col))return state;
 const grid=[...state.grid];
 for(const [dr,dc] of piece.shape)grid[(row+dr)*8+col+dc]=piece.color;
 const rows=new Set<number>(),cols=new Set<number>();
 for(let i=0;i<8;i++){
  if(Array.from({length:8},(_,j)=>grid[i*8+j]).every(v=>v!==null))rows.add(i);
  if(Array.from({length:8},(_,j)=>grid[j*8+i]).every(v=>v!==null))cols.add(i);
 }
 for(let i=0;i<64;i++)if(rows.has(Math.floor(i/8))||cols.has(i%8))grid[i]=null;
 const updated=state.pieces.map((p,i)=>i===index?{...p,used:true}:p);
 const pieces=updated.every(p=>p.used)?blockPieces(random):updated;
 return {grid,pieces,score:state.score+piece.shape.length+8*(rows.size+cols.size),over:!canPlaceAnyBlock(grid,pieces)};
}
