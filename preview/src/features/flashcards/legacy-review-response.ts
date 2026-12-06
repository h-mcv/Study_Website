import { isRecord } from '../../data/legacy-snapshot.ts';

type SnapshotRecord = Readonly<Record<string, unknown>>;
export type SavedReviewResponse =
  | { kind: 'text'; answer: string }
  | { kind: 'timeline'; items: string[] }
  | { kind: 'labels'; values: string[] }
  | { kind: 'drawing'; elements: number; description: string; board: SnapshotRecord }
  | { kind: 'choice'; selected: string }
  | { kind: 'unavailable' };

function strings(value: unknown): string[] | null {
  return Array.isArray(value) && value.every(item => typeof item === 'string') ? value : null;
}

export function readLegacyReviewResponse(
  question: SnapshotRecord, session: SnapshotRecord, pendingAnswer: string
): SavedReviewResponse {
  const task = isRecord(question.taskData) ? question.taskData : {};
  switch (question.type ?? 'short') {
    case 'short':
    case 'definition':
    case 'list':
    case 'diagram_identify':
    case 'diagram_describe':
      return { kind: 'text', answer: pendingAnswer };
    case 'timeline': {
      const sorted = strings(task.timelineItems)?.slice().sort();
      const order = strings(session.timelineOrder);
      if (session.timelineQuestionId === question.id && sorted?.length && order?.length === sorted.length
        && order.slice().sort().every((item, index) => item === sorted[index])) {
        return { kind: 'timeline', items: order };
      }
      break;
    }
    case 'diagram_label': {
      const answers: unknown[] = Array.isArray(session.diagramLabelAnswers) ? session.diagramLabelAnswers : [];
      const targets: unknown[] = Array.isArray(task.labelTargets) ? task.labelTargets : [];
      if (targets.length && answers.length <= targets.length
        && targets.every(isRecord) && answers.every(item => item == null || typeof item === 'string')) {
        return { kind: 'labels', values: targets.map((_, index) => {
          const value = answers[index];
          return typeof value === 'string' ? value : '';
        }) };
      }
      break;
    }
    case 'diagram_draw':
    case 'diagram_complete': {
      const board = session.diagramAnswerBoard;
      if (session.diagramAnswerBoardQuestionId === question.id && isRecord(board) && Array.isArray(board.shapes)) {
        return {
          kind: 'drawing',
          elements: board.shapes.length,
          board,
          description: typeof session.diagramDescription === 'string' ? session.diagramDescription : ''
        };
      }
      break;
    }
    case 'mcq': {
      const selected = isRecord(session.currentResult) ? session.currentResult.selected : null;
      if (typeof selected === 'string' && strings(question.choices)?.includes(selected)) {
        return { kind: 'choice', selected };
      }
      break;
    }
  }
  return { kind: 'unavailable' };
}
