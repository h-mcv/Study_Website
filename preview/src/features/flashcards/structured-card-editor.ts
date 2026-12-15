import {readMathTemplate,isMathTemplate} from './math-variants.ts';
import {readWorkingCriterion,parseWorkingRows,workingRows} from './working-recall.ts';
import {readAlgebraCriterion,validateAlgebraCriterion} from './algebra-recall.ts';
import {readNumericCriterion,validateNumericCriterion} from './numeric-recall.ts';
import {readExactRecallAnswers,validateExactAnswers} from './exact-recall.ts';
import { isRecord } from '../../data/legacy-snapshot.ts';
import { readLegacyBoard, type BoardAddition } from './legacy-board.ts';
import { restoreNoteShapes } from '../classes/note-board.ts';
import { isOwnedRecording, type Recording } from './music-file.ts';

export const cardFormats = {
  term: 'Term and definition', list: 'List', timeline: 'Timeline', info: 'Information',
  graph: 'Graph or diagram', 'music-set-work': 'Music set work', 'music-extract': 'Music extract'
} as const;
export type CardFormat = keyof typeof cardFormats;
type InfoPoint = { text: string; subs: string[] };
export type InfoSection = { heading: string; points: InfoPoint[] };

export type CardFields = {
  format: CardFormat; front: string; back: string; ordered: boolean; additions: BoardAddition[];
  piece: string; composer: string; accepted: string; marking: string; start: string; end: string;
  numericValue?:string; numericTolerance?:string; numericUnits?:string; algebraExpression?:string; algebraVariable?:string; algebraMode?:string; workingRows?:string; mathTemplate?:string;
  recording?: Recording;
  sourceNotes?: string;
  boardShapes?: unknown[];
  uncertainties?: string[];
};

const lines = (text: string) => text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
const string = (value: unknown) => typeof value === 'string' ? value : '';
const nonempty = (value: unknown): value is string => typeof value === 'string' && !!value.trim();

export function readInfoSections(value: unknown): InfoSection[] | null {
  if (!Array.isArray(value) || !value.length) return null;
  const sections: InfoSection[] = [];
  for (const section of value as unknown[]) {
    if (!isRecord(section) || !Array.isArray(section.points)) return null;
    const points: InfoPoint[] = [];
    for (const point of section.points as unknown[]) {
      if (nonempty(point)) points.push({ text: point, subs: [] });
      else if (isRecord(point) && nonempty(point.text)) {
        points.push({ text: point.text, subs: Array.isArray(point.subs) ? (point.subs as unknown[]).filter(nonempty) : [] });
      } else return null;
    }
    const heading = string(section.heading);
    if (heading || points.length) sections.push({ heading, points });
  }
  return sections.some(section => section.points.length) ? sections : null;
}

function readTimeline(value: unknown) {
  if (!Array.isArray(value) || value.length < 2) return null;
  const events: { when: string; label: string }[] = [];
  for (const event of value as unknown[]) {
    if (!isRecord(event) || !nonempty(event.label)) return null;
    events.push({ when: string(event.when), label: event.label });
  }
  return events;
}

export function infoToEditorText(sections: InfoSection[]) {
  return sections.map(section => [
    section.heading ? '# ' + section.heading : '',
    ...section.points.flatMap(point => ['- ' + point.text, ...point.subs.map(text => '  - ' + text)])
  ].filter(Boolean).join('\n')).join('\n');
}

function infoPlain(sections: InfoSection[]) {
  return sections.map(section => (section.heading ? section.heading + '\n' : '') + section.points
    .map(point => '• ' + point.text + point.subs.map(sub => '\n   – ' + sub).join('')).join('\n')).join('\n\n');
}

function parseInfo(text: string) {
  const sections: InfoSection[] = [];
  let section: InfoSection | undefined;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      section = { heading: line.replace(/^#+\s*/, ''), points: [] };
      sections.push(section);
    } else {
      if (!section) {
        section = { heading: '', points: [] };
        sections.push(section);
      }
      const point = section.points.at(-1);
      const value = line.replace(/^[-*•]\s*/, '');
      if (point && /^(\s{2,}|\t)/.test(raw)) point.subs.push(value);
      else section.points.push({ text: value, subs: [] });
    }
  }
  return sections;
}

export function readCardFields(card?: Readonly<Record<string, unknown>>): CardFields | null {
  const fields: CardFields = { format: 'term', front: '', back: '', ordered: false, additions: [],
    piece: '', composer: '', accepted: '', marking: '', start: '', end: '' };
  if (!card) return fields;
  const format = card.type ?? 'term';
  if (typeof format !== 'string' || !Object.hasOwn(cardFormats, format) || card.backHtml != null
    || typeof card.front !== 'string') return null;
  fields.format = format as CardFormat;
  fields.front = card.front;
  fields.back = string(card.back);
  const data = isRecord(card.data) ? card.data : null;
  switch (fields.format) {
    case 'term': {
      if(card.data==null)return fields;
      const template=readMathTemplate(card.data);
      if(template)return {...fields,mathTemplate:template};
      const working=readWorkingCriterion(card.data);
      if(working)return {...fields,workingRows:workingRows(working)};
      const algebra=readAlgebraCriterion(card.data);
      if(algebra)return {...fields,algebraExpression:algebra.expression,algebraVariable:algebra.variable,...(algebra.mode?{algebraMode:algebra.mode}:{})};
      const numeric=readNumericCriterion(card.data);
      if(numeric&&isRecord(card.data)&&Object.keys(card.data).length===1)return {...fields,numericValue:numeric.value,numericTolerance:numeric.absoluteTolerance,numericUnits:numeric.units.join('\n')};
      const answers=readExactRecallAnswers(card.data);
      return answers&&isRecord(card.data)&&Object.keys(card.data).length===1?{...fields,accepted:answers.join('\n')}:null;
    }
    case 'list':
      if (!Array.isArray(data?.items) || data.items.length < 2 || !data.items.every(nonempty)) return null;
      return { ...fields, back: data.items.join('\n'), ordered: data.ordered === true };
    case 'timeline': {
      const events = readTimeline(data?.events);
      return events ? { ...fields, back: events.map(event => (event.when ? event.when + ' - ' : '') + event.label).join('\n') } : null;
    }
    case 'info': {
      const sections = readInfoSections(data?.sections);
      return sections ? { ...fields, back: infoToEditorText(sections) } : null;
    }
    case 'graph': return readLegacyBoard(data?.board) ? { ...fields, back: string(data?.notes) } : null;
    case 'music-set-work':
    case 'music-extract': {
      const sections = readInfoSections(fields.format === 'music-extract' ? data?.analysis : data?.sections);
      if (!data || !sections) return null;
      return { ...fields, back: infoToEditorText(sections), sourceNotes:string(data.sourceNotes), piece: string(data.pieceTitle), composer: string(data.composer),
        marking: string(data.markingNotes), accepted: Array.isArray(data.acceptedAnswers) ? data.acceptedAnswers.filter(nonempty).join('\n') : '',
        start: typeof data.startSeconds === 'number' ? String(data.startSeconds) : '0',
        end: typeof data.endSeconds === 'number' ? String(data.endSeconds) : '' };
    }
  }
}

function reuseRows<T>(current: T[], previous: unknown, matches: (item: T, raw: unknown) => boolean): unknown[] {
  return current.map(item => {
    const candidates = Array.isArray(previous) ? (previous as unknown[]).filter(row => matches(item, row)) : [];
    return candidates.length === 1 ? candidates[0] : item;
  });
}

export function buildStructuredCard(fields: CardFields, previous?: Readonly<Record<string, unknown>>) {
  const old = previous ? readCardFields(previous) : null;
  if (previous && (!old || old.format !== fields.format)) return { error: 'This card format cannot be changed here.' } as const;
  if (typeof fields.front !== 'string' || typeof fields.back !== 'string' || fields.front.length > 2000 || fields.back.length > 20000) {
    return { error: 'Enter a shorter prompt and answer.' } as const;
  }
  const front = fields.front.trim();
  const content = fields.back.trim();
  const priorData = isRecord(previous?.data) ? previous.data : {};
  if (!front && fields.format !== 'music-set-work') return { error: 'Enter a card prompt.' } as const;
  switch (fields.format) {
    case 'term': {
      if(!content)return {error:'Enter an answer.'} as const;
      if(fields.mathTemplate?.trim()){
        if(fields.accepted.trim()||fields.numericValue?.trim()||fields.numericTolerance?.trim()||fields.numericUnits?.trim()||fields.algebraExpression?.trim()||fields.algebraVariable?.trim()||fields.algebraMode&&fields.algebraMode!=='expression'||fields.workingRows?.trim())return {error:'Choose only one reviewed answer-checking criterion.'} as const;
        if(!isMathTemplate(fields.mathTemplate))return {error:'Choose a supported mathematical exercise family.'} as const;
        return {card:{front,back:content,data:{mathTemplateV1:{version:1,template:fields.mathTemplate}}}} as const;
      }
      if(fields.workingRows?.trim()){
        if(fields.accepted.trim()||fields.numericValue?.trim()||fields.numericTolerance?.trim()||fields.numericUnits?.trim()||fields.algebraExpression?.trim()||fields.algebraVariable?.trim()||fields.algebraMode&&fields.algebraMode!=='expression')return {error:'Choose only one reviewed answer-checking criterion.'} as const;
        const criterion=parseWorkingRows(fields.workingRows);
        if(!criterion)return {error:'Enter two to six valid checkpoint rows with unique labels, practice points and supported criteria.'} as const;
        return {card:{front,back:content,data:{workingRecallV1:criterion}}} as const;
      }
      if(fields.algebraExpression?.trim()||fields.algebraVariable?.trim()||fields.algebraMode&&fields.algebraMode!=='expression'){
        if(fields.accepted.trim()||fields.numericValue?.trim()||fields.numericTolerance?.trim()||fields.numericUnits?.trim())return {error:'Choose only one reviewed answer-checking criterion.'} as const;
        const criterion=validateAlgebraCriterion({version:1,variable:fields.algebraVariable?.trim(),expression:fields.algebraExpression??'',...(fields.algebraMode&&fields.algebraMode!=='expression'?{mode:fields.algebraMode}:{})});
        if(!criterion)return {error:'Enter one variable and a supported polynomial or equation in the selected form. Solution-set modes require a linear or quadratic polynomial equal to zero; rational-only mode requires rational real roots.'} as const;
        return {card:{front,back:content,data:{algebraRecallV1:criterion}}} as const;
      }
      if(fields.numericValue?.trim()||fields.numericTolerance?.trim()||fields.numericUnits?.trim()){
        if(fields.accepted.trim())return {error:'Choose either exact text answers or a numerical criterion, not both.'} as const;
        const criterion=validateNumericCriterion({version:1,value:fields.numericValue??'',absoluteTolerance:fields.numericTolerance??'',units:lines(fields.numericUnits??'')});
        if(!criterion)return {error:'Enter a valid numerical result and nonnegative absolute tolerance (0 for exact), with up to eight same-scale unit aliases.'} as const;
        return {card:{front,back:content,data:{numericRecallV1:criterion}}} as const;
      }
      if(fields.accepted.trim()){
        const answers=validateExactAnswers(lines(fields.accepted));
        if(!answers)return {error:'Enter up to 12 distinct accepted short answers, each at most 250 characters.'} as const;
        return {card:{front,back:content,data:{exactRecallV1:{version:1,answers}}}} as const;
      }
      return {card:{front,back:content,...(previous?.data!=null?{data:null}:{})}} as const;
    }
    case 'list': {
      const items = lines(content);
      if (items.length < 2 || items.length > 50) return { error: 'Enter between 2 and 50 list items.' } as const;
      const back = items.map((item, index) => (fields.ordered ? (index + 1) + '. ' : '• ') + item).join('\n');
      return { card: { type: 'list', front, back, data: { ...priorData, items, ordered: fields.ordered === true } } } as const;
    }
    case 'timeline': {
      const events = lines(content).map(line => {
        const match = /^(.{1,40}?)\s+[-–—:]\s+(.+)$/.exec(line);
        return match?.[1] && match[2] && /\d/.test(match[1]) ? { when: match[1].trim(), label: match[2].trim() }
          : { when: '', label: line };
      });
      if (events.length < 2 || events.length > 50) return { error: 'Enter between 2 and 50 timeline events.' } as const;
      const back = events.map((event, index) => (index + 1) + '. ' + (event.when ? event.when + ' — ' : '') + event.label).join('\n');
      const stored = old?.back === fields.back ? priorData.events : reuseRows(events, priorData.events, (event, raw) =>
        isRecord(raw) && event.label === raw.label && event.when === string(raw.when));
      return { card: { type: 'timeline', front, back, data: { ...priorData, events: stored } } } as const;
    }
    case 'graph': {
      const board = isRecord(priorData.board) && Array.isArray(priorData.board.shapes) ? priorData.board : { shapes: [] };
      const additions = fields.additions;
      if (!Array.isArray(additions) || !additions.every(isBoardAddition)) return { error: 'The drawing contains an unsupported addition.' } as const;
      const shapes: unknown[] = Array.isArray(board.shapes) ? board.shapes : [];
      if (additions.reduce((size, shape) => size + (shape.t === 'image' ? shape.src.length : 0), 0) > 2_500_000) {
        return { error: 'Add fewer or smaller images in one edit.' } as const;
      }
      if (shapes.length + additions.length > 1000 && additions.length) return { error: 'The drawing has too many elements.' } as const;
      const next=fields.boardShapes===undefined
        ? (additions.length ? {...board,shapes:[...shapes,...additions]} : board)
        : !additions.length&&restoreNoteShapes(board,fields.boardShapes);
      if(!next)return {error:'Some original drawing elements could not be changed safely.'} as const;
      const parsed = readLegacyBoard(next);
      if (!parsed?.shapes.length && !old) return { error: 'Draw a model answer or add an image.' } as const;
      const labels = parsed?.labels ?? [];
      return { card: { type: 'graph', front, back: content || (labels.length ? 'Diagram: ' + labels.slice(0, 10).join(', ') : 'Diagram'),
        data: { ...priorData, board: next, notes: content } } } as const;
    }
    case 'info':
    case 'music-set-work':
    case 'music-extract': {
      const sections = parseInfo(fields.back);
      if (!sections.some(section => section.points.length) || !readInfoSections(sections)) return { error: 'Add at least one information point.' } as const;
      const key = fields.format === 'music-extract' ? 'analysis' : 'sections';
      const stored = old?.back === fields.back ? priorData[key] : reuseRows(sections, priorData[key], (section, raw) => {
        const decoded = readInfoSections([raw])?.[0];
        return !!decoded && infoToEditorText([section]) === infoToEditorText([decoded]);
      });
      if (fields.format === 'info') return { card: { type: fields.format, front, back: infoPlain(sections),
        data: { ...priorData, sections: stored } } } as const;
      const piece = fields.piece.trim();
      const composer = fields.composer.trim();
      if (piece.length > 200 || composer.length > 200) return { error: 'Use shorter music titles and composer names.' } as const;
      if(fields.sourceNotes!==undefined&&(typeof fields.sourceNotes!=='string'||fields.sourceNotes.length>6000))return {error:'Shorten the source notes.'} as const;
      const recording = fields.recording;
      if (recording && (typeof recording.audioPath !== 'string'
        || !/^[0-9a-f-]{36}\//i.test(recording.audioPath)
        || !isOwnedRecording(recording.audioPath, recording.audioPath.split('/')[0]!)
        || typeof recording.audioName !== 'string' || recording.audioName.length > 200
        || !Number.isFinite(recording.durationSeconds) || recording.durationSeconds <= 0)) {
        return { error: 'The recording reference is unavailable.' } as const;
      }
      if(fields.uncertainties!==undefined&&(!Array.isArray(fields.uncertainties)||fields.uncertainties.length>8||fields.uncertainties.some(item=>typeof item!=='string'||item.length>600)))return {error:'Review the recorded analysis notes.'} as const;
      const recordingData={...priorData,...recording,...(fields.uncertainties?{uncertainties:fields.uncertainties}:{})};
      if (fields.format === 'music-set-work') {
        if (!piece) return { error: 'Enter the name of the set work.' } as const;
        return { card: { type: fields.format, front: 'Give a musical overview of ' + piece + (composer ? ' by ' + composer : '')
          + ', including the key facts and musical features.', back: infoPlain(sections),
          data: { ...recordingData, musicKind: 'set-work', pieceTitle: piece, composer, sections: stored,...(fields.sourceNotes===undefined?{}:{sourceNotes:fields.sourceNotes}) } } } as const;
      }
      const start = Number(fields.start);
      const end = Number(fields.end);
      if (!string(recordingData.audioPath) || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start
        || (typeof recordingData.durationSeconds === 'number' && recordingData.durationSeconds > 0 && end > recordingData.durationSeconds)) {
        return { error: 'Choose a valid time range in the existing MP3 recording.' } as const;
      }
      const accepted = lines(fields.accepted);
      const marking = fields.marking.trim();
      if (fields.accepted.length > 3000 || marking.length > 3000) return { error: 'Shorten the accepted answers or marking notes.' } as const;
      return { card: { type: fields.format, front,
        back: infoPlain(sections) + (accepted.length ? '\nPossible answers: ' + accepted.join('; ') : ''),
        data: { ...recordingData, musicKind: 'extract', pieceTitle: piece, composer, analysis: stored, acceptedAnswers: accepted,
          markingNotes: marking, startSeconds: start, endSeconds: end } } } as const;
    }
  }
}

export function isBoardAddition(value: unknown): value is BoardAddition {
  if (!isRecord(value) || !nonempty(value.id) || !['line', 'pen', 'text', 'image'].includes(string(value.t))) return false;
  return readLegacyBoard({ shapes: [value] })?.shapes.length === 1;
}
