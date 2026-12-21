import {escape} from './model.js';

// Read-only, versioned SEC question bank. No paper or account data is sent.
const topicBankBase = 'https://cdn.jsdelivr.net/gh/h-mcv/sec-exam-papers-public@5b02d6c3b9dd1aca4aca76f1a0b0e1bd57e7111b/questions-v1/';
let topicBankRequest;
export function validTopicEntry(row) {
    return row && /^[0-9a-f]{24}$/.test(row.id) && typeof row.id === 'string'
        && ['lc','jc'].includes(row.cycle) && ['higher','ordinary','foundation','common'].includes(row.level)
        && typeof row.subject === 'string' && /^[a-z ]{1,60}$/.test(row.subject)
        && Number.isInteger(row.year) && row.year >= 1990 && row.year <= 2100
        && typeof row.key === 'string' && /^Q[A-Z0-9]{1,14}$/.test(row.key)
        && typeof row.paper === 'string' && /^(lc|jc)\/[a-z0-9-]+\/\d{4}\/[a-z0-9-]+\.pdf$/.test(row.paper)
        && Array.isArray(row.topics) && row.topics.length > 0 && row.topics.length <= 12
        && row.topics.every(t => typeof t === 'string' && t.length && t.length < 150);
}

export async function showTopicBank(panel, defaults = {}) {
    const body = panel.querySelector('[data-topic-body]');
    if (body.dataset.loaded) return;
    body.dataset.loaded = 'loading';
    body.textContent = 'Loading questions…';
    try {
        topicBankRequest ||= fetch(topicBankBase + 'index.json', {credentials:'omit',signal:AbortSignal.timeout(20000)})
            .then(async response => {
                if (!response.ok) throw Error();
                const rows = await response.json();
                if (!Array.isArray(rows) || !rows.length || rows.length > 30000 || !rows.every(validTopicEntry)) throw Error();
                return rows;
            });
        const rows = await topicBankRequest;
        if (!panel.isConnected) return;
        const fields = ['cycle','subject','topic','level','year'];
        const pretty = s => s==='lc' ? 'Leaving Certificate' : s==='jc' ? 'Junior Cycle' : s.charAt(0).toUpperCase()+s.slice(1);
        body.innerHTML = '<p>Suggested topics from past papers. Check the original if a question seems incomplete.</p>'
            + '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,165px),1fr));gap:12px">'
            + fields.map(f => '<label>'+ (f==='cycle'?'Exam':f==='year'?'Paper year':pretty(f))+'<select style="display:block;width:100%;margin-top:5px" name="'+f+'"></select></label>').join('')
            + '</div><p role="status"></p><div class="exam-year-list"></div><button type="button" class="button ghost">Show more</button>';
        const more = body.querySelector('button');
        const list = body.querySelector('.exam-year-list');
        let limit = 15;
        const initial = {...defaults};
        if (initial.subject === 'maths') initial.subject = 'mathematics';
        function update(changed = -1) {
            let matches = rows;
            fields.forEach((f,i) => {
                const select = body.querySelector('select[name="'+f+'"]');
                const values = r => f==='topic' ? r.topics : [String(r[f])];
                if (i > changed) {
                    const choices = [...new Set(matches.flatMap(values))].sort();
                    if (f==='year') choices.reverse();
                    select.replaceChildren(new Option('All',''), ...choices.map(v=>new Option(pretty(v),v)));
                    if (changed === -1 && choices.includes(initial[f])) select.value = initial[f];
                }
                if (select.value) matches = matches.filter(r => values(r).includes(select.value));
            });
            body.querySelector('[role=status]').textContent = 'Showing '+Math.min(limit,matches.length)+' of '+matches.length+' questions';
            list.innerHTML = matches.slice(0,limit).map(r => {
                const base = topicBankBase+r.id.slice(0,2)+'/'+r.id+'/';
                const paper = r.paper.includes('paper-one')?' · Paper 1':r.paper.includes('paper-two')?' · Paper 2':'';
                const link = (file,label) => '<a class="button ghost" target="_blank" rel="noopener noreferrer" href="'+base+file+'.pdf">'+label+'</a>';
                return '<div class="exam-paper-row" style="flex-wrap:wrap;gap:8px"><div style="flex:1 1 220px"><strong>'+escape(r.topics.join(' · '))+'</strong><br>'
                    +escape([r.cycle.toUpperCase(),pretty(r.subject),pretty(r.level),r.year].join(' · ')+paper+' · '+r.key)
                    +'</div>'+link('question','Question PDF')+link('scheme','Marking scheme')+'</div>';
            }).join('');
            more.style.display = limit >= matches.length ? 'none' : '';
        }
        body.onchange = event => {
            limit = 15;
            update(fields.indexOf(event.target.name));
            for (const select of body.querySelectorAll('select')) defaults[select.name] = select.value;
        };
        more.onclick = () => { limit += 15; update(fields.length); };
        update();
    } catch {
        topicBankRequest = null;
        delete body.dataset.loaded;
        body.innerHTML = 'Could not load questions. <button type="button" class="button ghost">Retry</button>';
        body.querySelector('button').onclick = () => showTopicBank(panel,defaults);
    }
}
