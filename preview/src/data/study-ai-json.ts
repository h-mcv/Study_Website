import { isRecord } from './legacy-snapshot.ts';
import {reportImprovementError} from './improvement-queue.ts';
import { type createStudySession } from './study-session.ts';

export type StudyAiImage = { mimeType: 'image/jpeg'; data: string };
export const MAX_STUDY_AI_IMAGE_BASE64=150_000;

export function validImage(value: unknown): value is StudyAiImage {
  return isRecord(value)&&value.mimeType==='image/jpeg'&&typeof value.data==='string'&&value.data.length<=MAX_STUDY_AI_IMAGE_BASE64&&value.data.length%4===0&&value.data.startsWith('/9j/')&&/^[A-Za-z0-9+/]+={0,2}$/.test(value.data);
}

type AiBody = {
  contents: [{ role: 'user'; parts: [{ text: string }, ...{ inlineData: StudyAiImage }[]] }];
  systemInstruction: { parts: [{ text: string }] };
  preferProvider?: 'groq';
};

interface AiClient {
  invoke(name: 'ai-chat', options: { body: AiBody }): PromiseLike<{ data: unknown; error: unknown }>;
}

type AiFailure = { status: 'blocked' | 'cancelled' | 'invalid-request' | 'invalid-response'
  | 'rate-limited' | 'unavailable' };
type AiResult<T> = AiFailure | { status: 'ready'; value: T };

function isRateLimited(error: unknown) {
  return isRecord(error) && (error.status === 429 || (isRecord(error.context) && error.context.status === 429));
}

function readResponse(data: unknown): unknown {
  if (!isRecord(data) || !Array.isArray(data.candidates)) return;
  const first: unknown = data.candidates[0];
  if (!isRecord(first) || !isRecord(first.content) || !Array.isArray(first.content.parts)) return;
  let text = '';
  for (const part of first.content.parts as unknown[]) {
    if (!isRecord(part) || typeof part.text !== 'string' || text.length + part.text.length > 32_000) return;
    text += part.text;
  }
  const trimmed = text.trim();
  if (!trimmed) return;
  const fenced = /^```(?:json)?\s+([\s\S]*?)\s*```$/i.exec(trimmed);
  return JSON.parse(fenced?.[1] ?? trimmed);
}

/** Call the existing authenticated edge function once and expose only schema-checked JSON. */
export function createStudyAiJson(
  client: AiClient,
  session: Pick<ReturnType<typeof createStudySession>, 'getSnapshot' | 'subscribe'>,
  expectedAccountId?:string
) {
  return async function request<T>(
    input: { system: string; text: string; preferProvider?: 'groq'; image?: StudyAiImage;images?:StudyAiImage[] },
    decode: (value: unknown) => T | undefined,
    signal?: AbortSignal
  ): Promise<AiResult<T>> {
    if (signal?.aborted) return { status: 'cancelled' };
    const account = session.getSnapshot();
    if (account.status !== 'account' || expectedAccountId!==undefined&&account.accountId!==expectedAccountId) return { status: 'blocked' };
    if (typeof input.system !== 'string' || typeof input.text !== 'string'
      || !input.system.trim() || !input.text.trim() || input.system.length + input.text.length > 24_000
      || (input.preferProvider !== undefined && input.preferProvider !== 'groq')
      || (input.image !== undefined && !validImage(input.image))
      || (input.images!==undefined&&(!Array.isArray(input.images)||input.images.length<1||input.images.length>2||!!input.image||!input.images.every(validImage)||input.images.reduce((sum,image)=>sum+image.data.length,0)>MAX_STUDY_AI_IMAGE_BASE64))) {
      return { status: 'invalid-request' };
    }

    const body: AiBody = {
      contents: [{ role: 'user', parts: [{ text: input.text }] }],
      systemInstruction: { parts: [{ text: input.system }] }
    };
    const images=input.images??(input.image?[input.image]:[]);
    for(const image of images)body.contents[0].parts.push({inlineData:{mimeType:image.mimeType,data:image.data}});
    if (input.preferProvider && !images.length) body.preferProvider = input.preferProvider;
    // The existing Edge Function rejects JSON bodies longer than 200,000 characters.
    if (JSON.stringify(body).length > 190_000) return { status: 'invalid-request' };
    const control = new AbortController();
    const cancel = () => control.abort();
    const unsubscribe = session.subscribe(() => {
      const state = session.getSnapshot();
      if (state.status !== 'account' || state.accountId !== account.accountId) cancel();
    });
    signal?.addEventListener('abort', cancel, { once: true });

    async function invoke(): Promise<AiResult<T>> {
      try {
        const { data, error } = await client.invoke('ai-chat', { body });
        if (control.signal.aborted) return { status: 'cancelled' };
        if (error != null) return { status: isRateLimited(error) ? 'rate-limited' : 'unavailable' };
        if (isRecord(data) && data.error != null) {
          return { status: isRateLimited(data) ? 'rate-limited' : 'unavailable' };
        }
        try {
          const value = decode(readResponse(data));
          return value === undefined ? { status: 'invalid-response' } : { status: 'ready', value };
        } catch {
          return { status: 'invalid-response' };
        }
      } catch {
        return { status: control.signal.aborted ? 'cancelled' : 'unavailable' };
      }
    }

    try {
      if (signal?.aborted || control.signal.aborted) return { status: 'cancelled' };
      const cancelled = new Promise<AiFailure>(resolve => {
        control.signal.addEventListener('abort', () => resolve({ status: 'cancelled' }), { once: true });
      });
      const result=await Promise.race([invoke(), cancelled]);
      if(result.status==='invalid-response'||result.status==='unavailable'||result.status==='rate-limited')reportImprovementError('ai',result.status);
      return result;
    } finally {
      unsubscribe();
      signal?.removeEventListener('abort', cancel);
    }
  };
}
