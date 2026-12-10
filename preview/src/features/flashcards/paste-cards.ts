export type PastedCard={front:string;back:string};
/** Preserve earlier paste formats; no malformed row is silently discarded. */
export function parsePastedCards(input:string){
 const cards:PastedCard[]=[],invalid:number[]=[];
 if(typeof input!=='string'||input.length>1000000)return {cards,invalid,tooLarge:true};
 for(const [index,raw] of input.split(/\r?\n/).entries()){
  const line=raw.trim();if(!line)continue;
  const separator=['\t',' - ',' – ',',',':'].find(s=>line.includes(s));
  if(!separator){invalid.push(index+1);continue;}
  const at=line.indexOf(separator),front=line.slice(0,at).trim(),back=line.slice(at+separator.length).trim();
  if(!front||!back||front.length>2000||back.length>20000||(separator==='\t'&&back.includes('\t'))){invalid.push(index+1);continue;}
  cards.push({front,back});if(cards.length>200)return {cards:[],invalid,tooLarge:true};
 }
 return {cards,invalid,tooLarge:false};
}
