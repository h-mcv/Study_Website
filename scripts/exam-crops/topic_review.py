"""Generate an offline searchable topic review from completed reports."""
import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

from topics import scope_topics
from question_types import response_types, estimate_difficulty


def esc(value):
    return html.escape(str(value),quote=True)


def options(values):
    return ''.join(f'<option>{esc(v)}</option>' for v in sorted(values))


def build(root,baseline=None):
    subjects=set()
    labels=set()
    tasks=set()
    rows=[]
    for path in sorted(root.glob('*/report.json')):
        folder=path.parent.name
        if folder.startswith('.'):
            continue
        data=json.loads(path.read_text())
        old=baseline/folder/'report.json' if baseline else None
        previous={}
        if old and old.exists():
            before=json.loads(old.read_text())
            if any(before[k]!=data[k] for k in ('paperSha256','schemeSha256')):
                raise ValueError('Different source files')
            previous={s['key']:s for s in before['scopes']}
            if set(previous)!={s['key'] for s in data['scopes']}:
                raise ValueError('Scope coverage changed')
        for s in data['scopes']:
            key=s['key']
            if not re.fullmatch(r'Q[0-9]+[A-Z]*',key):
                raise ValueError('Invalid question identifier')
            old_scope=previous.get(key)
            if old_scope and any(s[k]!=old_scope[k] for k in ('questionPdfSha256','schemePdfSha256')):
                raise ValueError('Original crop changed')
            subject=data['subject'].title()
            subjects.add(subject)
            evidence=s['topicEvidence']
            if evidence!=scope_topics(s['topicSubject'],s):
                raise ValueError('Stale evidence')
            labels.update(evidence)
            types=response_types(s['questionText'],s['contextText'])
            if s.get('questionTypeEvidence',types)!=types:
                raise ValueError('Stale question type evidence')
            names=list(types) or ['Unclassified']
            tasks.update(names)
            estimate=estimate_difficulty(dict(s,questionTypeEvidence=types))
            kind='Group' if s['children'] else 'Leaf'
            review='Flagged' if s['flags'] else 'No warnings'
            level=esc(estimate['level'])
            hits=[]
            for label,hit in evidence.items():
                hits.append(f'<div><b>{esc(label)}</b> · {esc(hit["source"])} “{esc(hit["phrase"])}”</div>')
            status='New paper' if not old_scope else 'Previously unlabelled' if not old_scope['topicCandidates'] else 'Previously labelled'
            evidence_type='Pending' if not evidence else 'Prompt' if any(h['source']=='prompt' for h in evidence.values()) else 'Section' if any(h['source']=='section' for h in evidence.values()) else 'Context only'
            prefix=quote(folder,safe='')
            links=f'<a href="{prefix}/questions/{key}.pdf">Question</a> · <a href="{prefix}/marking-schemes/{key}.pdf">Scheme</a>'
            prior=s.get('includedQuestionKeys',[])
            tags=[]
            if prior:
                tags.append('Earlier prompt included')
                for source in prior:
                    if not re.fullmatch(r'Q[0-9]+[A-Z]*',source):
                        raise ValueError('Invalid earlier question identifier')
                    links+=f' · Includes <a href="{prefix}/questions/{source}.pdf">{source}</a>'
            if s['externalDependencies']:
                tags.append('Prerequisite review')
            if s.get('figureCheck')=='contained-raster':
                tags.append('Image inside crop')
            if s.get('figureCheck')=='review':
                tags.append('Diagram review')
            if tags:
                links+='<br>'+esc(' · '.join(tags))
            rows.append(f'<tr data-context="{esc(json.dumps(tags))}" data-kind="{kind}" data-review="{review}" data-level="{level}" data-types="{esc(json.dumps(names))}" data-subject="{esc(subject)}" data-labels="{esc(json.dumps(list(evidence)))}" data-set="{status}" data-source="{evidence_type}">'
                        f'<td><b>{esc(folder)} · {key}</b> · {kind} · {review}<br>{links}<br>{esc(", ".join(names))}<br>Estimate · {level} · {esc(estimate["reason"])}</td>'
                        f'<td>{esc(s["questionText"][:175])}</td><td>{"".join(hits) or "Pending review"}</td></tr>')
    page="""<!doctype html><meta charset="utf-8"><title>StudyLC topic review</title>
<style>body{font:15px/1.5 system-ui;color:#17283d;margin:3vw}h1{margin-bottom:0}a{color:#075ca5}select,input{font:inherit;padding:.45em;max-width:22em}table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:12px;border-bottom:1px solid #dfe5ec}th{background:#edf4fc}td:first-child{width:23%}td:last-child{width:38%}#count{font-weight:bold}nav{display:flex;flex-wrap:wrap;gap:8px}</style>
<h1>StudyLC topic review</h1><p>Candidate labels from question wording and shared context. Difficulty is a rough estimate from task wording, unverified against student results. Check the original PDFs before using a label for study.</p>
<nav><select id="subject" aria-label="Subject"><option value="">All subjects</option>"""+options(subjects)+"""
</select><select id="topic" aria-label="Topic"><option value="">All topics</option>"""+options(labels)+"""
</select><select id="batch" aria-label="Original status"><option value="">All papers</option><option>Previously unlabelled</option><option>Previously labelled</option><option>New paper</option></select>
<select id="source" aria-label="Evidence"><option value="">All evidence</option><option>Prompt</option><option>Context only</option><option>Pending</option></select>
<select id="task" aria-label="Task"><option value="">All question types</option>"""+options(tasks)+"""</select>
<select id="difficulty" aria-label="Estimated difficulty"><option value="">All difficulty estimates</option><option>Easy</option><option>Medium</option><option>Hard</option><option>Unrated</option></select>
<select aria-label="Scope"><option value="">All scopes</option><option>Leaf</option><option>Group</option></select>
<select aria-label="Warnings"><option value="">All warning states</option><option>Flagged</option><option>No warnings</option></select>
<select aria-label="Shared material"><option value="">All shared material</option><option>Earlier prompt included</option><option>Prerequisite review</option><option>Image inside crop</option><option>Diagram review</option></select>
<input type="search" aria-label="Find text" placeholder="Find question or phrase"></nav>
<p id="count" aria-live="polite"></p><table><thead><tr><th>Source</th><th>Question excerpt</th><th>Topic and matching phrase</th></tr></thead><tbody>"""+''.join(rows)+"""</tbody></table>
<script>
const controls=document.querySelectorAll('select,input'), rows=[...document.querySelectorAll('tbody tr')];
function filter(){
 const [s,t,b,e,a,l,k,w,c,q]=[...controls].map(c=>c.value);
 let n=0;
 for(const row of rows){
  const d=row.dataset;
  row.hidden=!!((s&&s!==d.subject)||(t&&!JSON.parse(d.labels).includes(t))||(b&&b!==d.set)||(e&&e!==d.source)||(a&&!JSON.parse(d.types).includes(a))||(l&&l!==d.level)||(k&&k!==d.kind)||(w&&w!==d.review)||(c&&!JSON.parse(d.context).includes(c))||(q&&!row.textContent.toLowerCase().includes(q.toLowerCase())));
  if(!row.hidden)n++;
 }
 document.querySelector('#count').textContent=n+' of '+rows.length+' snippets';
}
controls.forEach(c=>c.addEventListener('input',filter));filter();
</script>"""
    with (root/'topics.html').open('x',encoding='utf-8') as file:
        file.write(page)


if __name__=='__main__':
    build(Path(sys.argv[1]),Path(sys.argv[2]) if len(sys.argv)>2 else None)
