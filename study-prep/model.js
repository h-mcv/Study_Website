export const day = 86400000;
export const dateKey = (date = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Dublin' }).format(date);
export const daysTo = (date, today = dateKey()) => Math.round((Date.parse(date) - Date.parse(today)) / day);
export const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
export const topicKey = value => String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export const mistakeTypes = {
    recall: ['Recall error', 'Recall the definition from memory.'],
    formula: ['Wrong formula', 'Identify the formula and explain when it applies.'],
    calculation: ['Calculation error', 'Work through a similar problem and check each step.'],
    reading: ['Misread question', 'Underline the command verb and restate the task.'],
    analysis: ['Missing analysis', 'Add evidence and explain how it supports your claim.'],
    timing: ['Ran out of time', 'Retry under a time limit.'],
    other: ['Other', 'Retry before checking the feedback.']
};

export function assessmentGrade(percent, level) {
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new Error('Enter a percentage from 0 to 100.');
    if (level === 'jc') return [[85,'Distinction'],[70,'Higher Merit'],[55,'Merit'],[40,'Achieved'],[20,'Partially Achieved'],[0,'Not Graded']].find(([cutoff]) => percent >= cutoff)[1];
    const thresholds = [90, 80, 70, 60, 50, 40, 30, 0];
    return level + (1 + thresholds.findIndex(cutoff => percent >= cutoff));
}

export function marksNeeded(target, writtenWeight, components) {
    if (![target, writtenWeight].every(Number.isFinite) || target < 0 || target > 100 || writtenWeight <= 0 ||
        Math.abs(writtenWeight + components.reduce((sum, component) => sum + component.weight, 0) - 100) > 1e-8 ||
        components.some(({weight, mark}) => !Number.isFinite(weight) || weight < 0 || !Number.isFinite(mark) || mark < 0 || mark > 100)) {
        throw new Error('Enter marks from 0 to 100 and weights that total 100%.');
    }
    const earned = components.reduce((sum, {weight, mark}) => sum + weight * mark / 100, 0);
    const required = (target - earned) / writtenWeight * 100;
    return {required: Math.max(0, required), maximum: earned + writtenWeight, possible: required <= 100 + 1e-8};
}

const weights = {flashcard: 1, diagnostic: 2, paper: 3, marking: 2, listening: 1};
export function recordAttempt(data, attempt, now = Date.now()) {
    const subject = String(attempt.subject ?? '').slice(0, 100);
    const topic = String(attempt.topic ?? '').trim().slice(0, 150);
    const score = attempt.score;
    if (!subject || !topic || !Number.isFinite(score) || score < 0 || score > 1 || !Object.hasOwn(weights, attempt.source)) return;
    data.attempts = [...data.attempts, {subject, topic, score, source: attempt.source, at: now, year: attempt.year || data.year}].slice(-1500);
    if (!attempt.mistake) return;
    const prompt = String(attempt.mistake.prompt ?? '').trim().slice(0, 3000);
    if (!prompt) return;
    const answer = String(attempt.mistake.answer ?? '').slice(0, 3000);
    const type = Object.hasOwn(mistakeTypes, attempt.mistake.type) ? attempt.mistake.type : 'other';
    const old = data.mistakes.find(item => item.subject === subject && topicKey(item.prompt) === topicKey(prompt));
    const item = {id: old?.id || crypto.randomUUID(), subject, topic, prompt, answer, type, at: now, count: (old?.count || 0) + 1, resolved: false};
    data.mistakes = [item, ...data.mistakes.filter(entry => entry.id !== item.id)].slice(0, 600);
}

export function mastery(attempts, subject, topic, year, now = Date.now()) {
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

export function makeStudyPlan(candidates, minutes, completed = []) {
    const done = new Set(completed);
    const prioritized = candidates.filter(item => !done.has(item.id)).map(item => {
        const urgency = Number.isFinite(item.days) && item.days >= 0 ? 50 / (1 + item.days / 5) : 0;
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

export function projectStages(deadline, start = dateKey()) {
    const span = Math.max(0, daysTo(deadline, start));
    return ['Review brief', 'Gather research', 'Carry out investigation', 'Analyse evidence', 'Check criteria and edit'].map((name, index) => ({
        name, date: new Date(Date.parse(start) + Math.round(span * [0, .22, .52, .75, .95][index]) * day).toISOString().slice(0, 10), done: false
    }));
}

export function examCalendar(events) {
    const safeText = value => String(value).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n').replace(/\r/g, '');
    const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//StudyLC//Exam timetable//EN','CALSCALE:GREGORIAN'];
    for (const event of events) {
        const date = event.date.replaceAll('-', '');
        const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
        lines.push('BEGIN:VEVENT', 'UID:' + safeText(event.id) + '@studylc', 'DTSTAMP:' + stamp,
            event.start ? 'DTSTART:' + dublinUtc(event.date, event.start) : 'DTSTART;VALUE=DATE:' + date,
            ...(event.end ? ['DTEND:' + dublinUtc(event.date, event.end)] : []),
            'SUMMARY:' + safeText(event.title), 'END:VEVENT');
    }
    const encoder = new TextEncoder();
    return [...lines, 'END:VCALENDAR'].map(line => {
        let folded = '';
        let bytes = 0;
        for (const char of line) {
            const size = encoder.encode(char).length;
            if (bytes + size > 75) { folded += '\r\n '; bytes = 1; }
            folded += char;
            bytes += size;
        }
        return folded;
    }).join('\r\n') + '\r\n';
}

function dublinUtc(date, time) {
    const utc = new Date(date + 'T' + time + ':00Z');
    const format = new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Dublin', timeZoneName: 'longOffset'});
    const offset = format.formatToParts(utc).find(part => part.type === 'timeZoneName').value;
    const parts = offset.match(/([+-])(\d+):(\d+)/);
    const minutes = parts ? (Number(parts[2]) * 60 + Number(parts[3])) * (parts[1] === '-' ? -1 : 1) : 0;
    return new Date(+utc - minutes * 60000).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

export const initialData = () => ({year: null, attempts: [], mistakes: [], projects: [], exams: [], plans: {}, targets: {}});
