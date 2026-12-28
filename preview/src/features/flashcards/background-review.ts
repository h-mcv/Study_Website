import { isRecord } from '../../data/legacy-snapshot.ts';
import type { AdaptiveScopeKind, BankMode } from './adaptive-bank.ts';

/** A closed Smart Test stays saved but hidden. Starting the same test again
 * reopens it, so these rules decide which saved row is "the same test". */
export type ReviewScope = { deckIds: readonly string[]; mode: BankMode; scopeKind: AdaptiveScopeKind };

export function reviewScopeKind(deckIds: readonly string[], subjectId?: string, scopeKind?: AdaptiveScopeKind): AdaptiveScopeKind {
  return scopeKind ?? (deckIds.length === 1 ? 'deck' : subjectId !== undefined ? 'subject' : 'all');
}

/** Study Mode owns its guided feeds and opens them by id. */
export function sameReviewScope(row: unknown, scope: ReviewScope): row is Readonly<Record<string, unknown>> {
  if (!isRecord(row) || row.nativeGuidedFeed === true || row.typeMode !== scope.mode
    || (row.scopeKind ?? 'deck') !== scope.scopeKind || !Array.isArray(row.scopeDeckIds)) return false;
  const ids = new Set<unknown>(row.scopeDeckIds);
  return ids.size === scope.deckIds.length && scope.deckIds.every(id => ids.has(id));
}
