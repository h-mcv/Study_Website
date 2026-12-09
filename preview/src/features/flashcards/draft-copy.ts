import { isRecord, type LegacyStudySnapshot } from '../../data/legacy-snapshot.ts';

import { readCardFields, buildStructuredCard } from './structured-card-editor.ts';
import { readLegacyBoard } from './legacy-board.ts';

export type DraftTextCard = { front: string; back: string };

/** Recover text as a new independent private deck. The original draft remains untouched. */
export function copyManualDraft(snapshot: LegacyStudySnapshot, subjectId: string, topic: string, cards: readonly DraftTextCard[]) {
  if (typeof subjectId !== 'string' || typeof topic !== 'string' || !topic.trim() || topic.length > 120
      || !Array.isArray(cards) || !cards.length || cards.length > 1000
      || !cards.every(card => isRecord(card) && typeof card.front === 'string' && card.front.trim() && card.front.length <= 2000
        && typeof card.back === 'string' && card.back.trim() && card.back.length <= 20000)) return { error: 'Enter a deck name and complete text on every card.' } as const;
  return appendPrivateDraft(snapshot,subjectId,topic,cards.map(card=>({front:card.front,back:card.back})));
}

function appendPrivateDraft(snapshot:LegacyStudySnapshot,subjectId:string,topic:string,cards:readonly Readonly<Record<string,unknown>>[]){
  if (typeof subjectId!=='string'||typeof topic!=='string'||!topic.trim()||topic.length>120||!cards.length||cards.length>1000)
    return {error:'Choose a valid deck name and cards.'} as const;
  if (subjectId && (!Array.isArray(snapshot.subjects) || snapshot.subjects.filter(s=>isRecord(s)&&s.id===subjectId).length!==1))
    return { error: 'The original subject is no longer available.' } as const;
  if (Object.hasOwn(snapshot,'flashcardDecks') && !Array.isArray(snapshot.flashcardDecks))
    return { error: 'The saved library needs recovery before adding cards.' } as const;
  const decks:unknown[]=Array.isArray(snapshot.flashcardDecks)?snapshot.flashcardDecks:[];
  const name=topic.trim();
  if(decks.some(d=>isRecord(d)&&d.subjectId===subjectId&&typeof d.topic==='string'&&d.topic.trim().toLowerCase()===name.toLowerCase()))
    return {error:'Choose a different name. Existing decks will not be overwritten.'} as const;
  const now=Date.now();
  const deck={id:crypto.randomUUID(),subjectId,topic:name,isPrivate:true,keepOrder:true,createdAt:now,_syncUpdatedAt:now,
    cards:cards.map(card=>({...card,id:crypto.randomUUID()}))};
  return {snapshot:{...snapshot,flashcardDecks:[...decks,deck]}} as const;
}

/** Decode only supported independent formats. No remote media, HTML or review metadata is copied. */
export function structuredDraftCards(raw:unknown):Readonly<Record<string,unknown>>[]|null{
  if(!Array.isArray(raw)||!raw.length||raw.length>1000)return null;
  const cards:Readonly<Record<string,unknown>>[]=[];
  for(const entry of raw as unknown[]){
    if(!isRecord(entry)||entry.backHtml!=null)return null;
    const type=entry.type??'term';
    if(type==='graph'){
      const data=isRecord(entry.data)?entry.data:{};
      const source=isRecord(data.board)?data.board:entry.board;
      const parsed=readLegacyBoard(source);
      if(!parsed||!parsed.shapes.length||parsed.skipped||!isRecord(source)||!Array.isArray(source.shapes)
        ||typeof entry.front!=='string'||!entry.front.trim()||entry.front.length>2000)return null;
      const keys=['t','x','y','w','h','x1','y1','x2','y2','cx','cy','color','sw','dash','text','fs','fill','h1','h2','v','pts','src'];
      const shapes=source.shapes.map((shape:unknown)=>{
        if(!isRecord(shape))return null;
        return {...Object.fromEntries(keys.filter(key=>Object.hasOwn(shape,key)).map(key=>[key,shape[key]])),id:typeof shape.id==='string'?shape.id:''};
      });
      const notes=typeof data.notes==='string'?data.notes:typeof entry.back==='string'?entry.back:'';
      if(notes.length>20000||JSON.stringify(shapes).length>3_000_000)return null;
      cards.push({type:'graph',front:entry.front,back:notes||'Diagram',data:{board:{shapes},notes}});
      continue;
    }
    if(!['term','list','timeline','info'].includes(String(type)))return null;
    const fields=readCardFields(entry);
    if(!fields)return null;
    const built=buildStructuredCard(fields);
    if('error' in built)return null;
    cards.push(built.card);
  }
  return cards;
}

export function copyStructuredDraft(snapshot:LegacyStudySnapshot,subjectId:string,topic:string,raw:unknown){
  const cards=structuredDraftCards(raw);
  if(!cards)return {error:'Some cards contain unsupported content. The original backup is retained.'} as const;
  const fresh=cards.map(card=>{
    if(card.type!=='graph'||!isRecord(card.data)||!isRecord(card.data.board)||!Array.isArray(card.data.board.shapes))return card;
    return {...card,data:{...card.data,board:{...card.data.board,shapes:card.data.board.shapes.map((shape:unknown)=>isRecord(shape)?{...shape,id:crypto.randomUUID()}:shape)}}};
  });
  return appendPrivateDraft(snapshot,subjectId,topic,fresh);
}
