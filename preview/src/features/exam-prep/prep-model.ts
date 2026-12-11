export const day = 86400000;
export const dateKey = (date = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Dublin' }).format(date);
export const daysTo = (date:string, today = dateKey()) => Math.round((Date.parse(date) - Date.parse(today)) / day);
export const topicKey = (value:unknown) => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();


const weights = {flashcard: 1, diagnostic: 2, paper: 3, marking: 2, listening: 1};
export type EvidenceAttempt={subject:string;topic:string;score:number;source:keyof typeof weights;at:number;year:number};
export function mastery(attempts:readonly EvidenceAttempt[], subject:string, topic:string, year:number, now = Date.now()) {
    const hits = attempts.filter(item => item.subject === subject && topicKey(item.topic) === topicKey(topic) && item.year === year);
    let total = 0;
    let correct = 0;
    for (const hit of hits) {
        const age = Math.max(0, (now - hit.at) / day);
        const weight = weights[hit.source] * Math.pow(0.5, age / 45);
        correct += weight * hit.score;
        total += weight;
    }
    return {score: total ? Math.round(correct / total * 100) : null, count: hits.length,
        confidence: total >= 9 && hits.length >= 5 ? 'Higher' : total >= 4 ? 'Moderate' : 'Limited',
        date: hits.length ? Math.max(...hits.map(hit => hit.at)) : null};
}

type PlanCandidate={id:string;days?:number|null;target?:number;score?:number|null;due?:number;kind?:string|undefined;carry?:boolean;minutes?:number};
export function makeStudyPlan<T extends PlanCandidate>(candidates:readonly T[], minutes:number, completed:readonly string[] = []) {
    const done = new Set(completed);
    const prioritized = candidates.filter(item => !done.has(item.id)).map(item => {
        const urgency = typeof item.days==='number'&&Number.isFinite(item.days) && item.days >= 0 ? 50 / (1 + item.days / 5) : 0;
        const gap = Math.max(0, (item.target ?? 80) - (item.score ?? 50));
        return {...item, priority: urgency + gap / 2 + Math.min(item.due || 0, 25) + (item.kind === 'Coursework' ? 12 : 0) + (item.carry ? 8 : 0)};
    }).sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id));
    const plan = [];
    let left = Math.floor(minutes);
    for (const item of prioritized) {
        if (left < 5) break;
        const duration = Math.min(left, item.minutes || 25);
        plan.push({...item, minutes: duration});
        left -= duration;
    }
    return plan;
}

export function projectStages(deadline:string, start = dateKey()) {
    const span = Math.max(0, daysTo(deadline, start));
    return ['Review brief', 'Gather research', 'Carry out investigation', 'Analyse evidence', 'Check criteria and edit'].map((name, index) => ({
        name, date: new Date(Date.parse(start) + Math.round(span * [0, .22, .52, .75, .95][index]!) * day).toISOString().slice(0, 10), done: false
    }));
}


export const mistakeTypes = {
    recall: ['Recall error', 'Recall the definition from memory.'],
    formula: ['Wrong formula', 'Identify the formula and explain when it applies.'],
    calculation: ['Calculation error', 'Work through a similar problem and check each step.'],
    reading: ['Misread question', 'Underline the command verb and restate the task.'],
    analysis: ['Missing analysis', 'Add evidence and explain how it supports your claim.'],
    timing: ['Ran out of time', 'Retry under a time limit.'],
    other: ['Other', 'Retry before checking the feedback.']
};

