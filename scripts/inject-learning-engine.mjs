import { createLearningEngine } from '../src/learning/engine.mjs';
import { createLegacyLearningAdapter } from '../src/learning/legacy-adapter.mjs';

// Embed the same tested functions into the legacy single-file application. The original
// index.html is not rewritten: this avoids conflicting with the ongoing React migration.
export function injectLearningEngine(html, mode = 'shadow') {
  if (!['off', 'shadow', 'priority'].includes(mode)) throw new Error('STUDY_LEARNING_ENGINE must be off, shadow or priority');
  if (mode === 'off') return html;
  const insertOnce = (text, anchor, replacement) => {
    if (text.split(anchor).length !== 2) throw new Error('Adaptive learning integration anchor missing or duplicated: ' + anchor);
    return text.replace(anchor, () => replacement);
  };
  const start = 'function adaptiveRecordOutcome(sess, question, score, feedback, missing) {';
  const declarations = 'const studyAdaptiveEngineV1 = (' + createLearningEngine.toString() + ')();\n' +
    'const studyAdaptiveLegacyV1 = (' + createLegacyLearningAdapter.toString() + ')(studyAdaptiveEngineV1, ' + JSON.stringify(mode) + ');\n';
  html = insertOnce(html, start, declarations + start);
  const end = 'if(learning.reviewHistory.length>2500)learning.reviewHistory=learning.reviewHistory.slice(-2500);';
  const hook = 'try { const event = learning.reviewHistory[learning.reviewHistory.length - 1]; if (event) studyAdaptiveLegacyV1.record(q, {id:event.id,sessionId:reviewSessionId,at:now,score:value,firstAttempt:firstAttemptThisSession,dimension:adaptiveQuestionDimension(q)}); } catch (error) { console.warn("Adaptive learning model update skipped", error); }\n';
  html = insertOnce(html, end, hook + end);
  if (mode === 'priority') {
    const dueSort = '.sort((a,b)=>Number(!!b.struggling)-Number(!!a.struggling)||(a.dueAt||0)-(b.dueAt||0)).slice(0,Math.min(6,Math.floor(batchSize/2)));';
    // Mixed old/new items use the original order; only re-rank when every item has a model.
    const replacement = '.sort((a,b)=>Number(!!b.struggling)-Number(!!a.struggling)||(a.dueAt||0)-(b.dueAt||0));\n                if(due.length && due.every(q=>q.learningEngineV1)) { try { due.sort((a,b)=>studyAdaptiveLegacyV1.compareDue(a,b,now)); } catch(error) { console.warn("Adaptive priority skipped",error); } }\n                due.splice(Math.min(6,Math.floor(batchSize/2)));';
    html = insertOnce(html, dueSort, replacement);
  }
  return html;
}
