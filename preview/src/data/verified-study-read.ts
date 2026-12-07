import { type createStudySession } from './study-session.ts';

export type StudyReadResponse = { data: unknown; error: unknown };
export type VerifiedStudySession = Pick<ReturnType<typeof createStudySession>, 'getSnapshot' | 'subscribe'>;
export type VerifiedStudyAccount = Extract<ReturnType<VerifiedStudySession['getSnapshot']>, { status: 'account' }>;

/** Discard a read if its verified session changes or its caller leaves. */
export async function readForVerifiedAccount<T>(
  session: VerifiedStudySession,
  account: VerifiedStudyAccount,
  fetch: (signal: AbortSignal) => PromiseLike<StudyReadResponse>,
  decode: (data: unknown) => T,
  signal?: AbortSignal
): Promise<T | { status: 'unavailable' | 'cancelled' }> {
  if (signal?.aborted || account !== session.getSnapshot()) return { status: 'cancelled' };
  const request = new AbortController();
  const abort = () => request.abort();
  const unsubscribe = session.subscribe(() => {
    if (account !== session.getSnapshot()) abort();
  });
  signal?.addEventListener('abort', abort, { once: true });
  try {
    if (signal?.aborted || account !== session.getSnapshot()) return { status: 'cancelled' };
    const { data, error } = await fetch(request.signal);
    if (request.signal.aborted || account !== session.getSnapshot()) return { status: 'cancelled' };
    return error != null ? { status: 'unavailable' } : decode(data);
  } catch {
    return request.signal.aborted ? { status: 'cancelled' } : { status: 'unavailable' };
  } finally {
    unsubscribe();
    signal?.removeEventListener('abort', abort);
  }
}
