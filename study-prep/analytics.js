import {tools} from './catalog.js';
const sections = ['today','questions','syllabus','marking','oral','listening','coursework','exams','marks','mistakes','mock','readiness','ideas','biology'];
const allowed = new Set([...Object.keys(tools),...sections]);
const events = new Set(['opened','completed','search_empty','return_after_seven_days','signup_after_tool']);
const visitId = (() => {
    try {
        const name = 'study-prep:visit';
        const id = sessionStorage.getItem(name) || crypto.randomUUID();
        sessionStorage.setItem(name,id);
        return id;
    } catch { return null; }
})();
const sent = new Set();

export function prepEvent(event,tool) {
    if (!events.has(event) || !allowed.has(tool) || !visitId) return;
    if (navigator.globalPrivacyControl || navigator.doNotTrack === '1' || window.posthog?.has_opted_out_capturing?.() === true) return;
    const token = document.querySelector('meta[name="study-prep-analytics"]')?.content;
    if (!token || !location.hostname.endsWith('.vercel.app') && !window.STUDY_PREP_ANALYTICS_ALLOWED) return;
    const key = event+':'+tool;
    if (sent.has(key)) return;
    sent.add(key);
    void fetch('https://eu.i.posthog.com/i/v0/e/', {
        method:'POST', headers:{'Content-Type':'application/json'}, credentials:'omit', referrerPolicy:'no-referrer', keepalive:true,
        body: JSON.stringify({api_key:token, event:'study_prep_'+event, distinct_id:visitId,
            properties:{tool, $process_person_profile:false, $geoip_disable:true}})
    }).catch(() => {});
}

export function prepOpened(tool) {
    prepEvent('opened',tool);
    try {
        if (navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
        const now = Date.now(), key = 'study-prep:previous-visit';
        const first = Number(localStorage.getItem(key));
        if (!first || now-first > 1000*60*60*24*30) localStorage.setItem(key,String(now));
        else if (now-first >= 1000*60*60*24*7 && !localStorage.getItem(key+':reported')) {
            prepEvent('return_after_seven_days',tool);
            localStorage.setItem(key+':reported','true');
        }
        localStorage.setItem('study-prep:recent-tool',JSON.stringify({name:tool,at:now}));
    } catch { /* Feature use remains available if storage is disabled. */ }
}

export function prepSignup() {
    try {
        const recent = JSON.parse(localStorage.getItem('study-prep:recent-tool'));
        if (recent && Date.now()-recent.at < 7*86400000) {
            prepEvent('signup_after_tool',recent.name);
            localStorage.removeItem('study-prep:recent-tool');
        }
    } catch { /* Optional anonymous attribution. */ }
}
window.studyPrepSignup = prepSignup;
