/** Deterministic total for a reviewed official selection rule. Missing marks are pending, not zero. Never infer the rule from AI output. Unequal optional maxima need a separately reviewed rule. */
export function scoreExamPaper(rule, marks, expectedMax) {
  const seenNodes = new Set(), seenQuestions = new Set();
  const validNumber = n => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= 10000;
  function walk(node, depth) {
    if (!node || typeof node.id !== 'string' || !node.id || seenNodes.has(node.id) || depth > 12) throw Error('Invalid or duplicate scoring node');
    seenNodes.add(node.id);
    if (node.type === 'question') {
      if (typeof node.questionId !== 'string' || !node.questionId || seenQuestions.has(node.questionId) || !validNumber(node.max) || node.max === 0) throw Error('Invalid or repeated question');
      seenQuestions.add(node.questionId);
      const mark = Object.hasOwn(marks, node.questionId) ? marks[node.questionId] : null;
      if (mark !== null && (!validNumber(mark) || mark > node.max)) throw Error('Mark outside official maximum');
      return {id:node.id,max:node.max,earned:mark,counted:mark===null?[]:[node.questionId],pending:mark===null?[node.questionId]:[]};
    }
    if (!['all','best'].includes(node.type) || !Array.isArray(node.children) || !node.children.length) throw Error('Invalid scoring group');
    const children = node.children.map(child=>walk(child,depth+1));
    let chosen = children;
    if (node.type === 'best') {
      if (!Number.isInteger(node.count) || node.count < 1 || node.count > children.length || children.some(child=>child.max !== children[0].max)) throw Error('Unverified choice rule: equal maximum alternatives required');
      chosen = children.slice().sort((a,b)=>(b.earned??-1)-(a.earned??-1)||a.id.localeCompare(b.id)).slice(0,node.count);
    }
    const pending = children.flatMap(child=>child.pending);
    return {id:node.id,max:chosen.reduce((sum,c)=>sum+c.max,0),earned:pending.length?null:chosen.reduce((sum,c)=>sum+c.earned,0),counted:pending.length?[]:chosen.flatMap(c=>c.counted),pending};
  }
  if (!marks || typeof marks !== 'object' || Array.isArray(marks) || !validNumber(expectedMax) || expectedMax === 0) throw Error('Invalid scoring inputs');
  const result = walk(rule,0);
  if (result.max !== expectedMax || Object.keys(marks).some(key=>!seenQuestions.has(key))) throw Error('Scoring rule does not match the verified paper');
  return {...result,excluded:result.earned===null?[]:[...seenQuestions].filter(id=>!result.counted.includes(id)),percent:result.earned===null?null:100*result.earned/result.max};
}
