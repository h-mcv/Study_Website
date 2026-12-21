"""Audit only current bank candidates and atomically refresh local review pages."""
from collections import Counter, defaultdict
from html import escape
import json
from pathlib import Path
import sys
import tempfile

import audit
from bank import save
import practice_review
import review_batch


def build(root):
    pairs=root/'pairs'
    records=json.loads((root/'inventory.json').read_text())
    schemes=json.loads((root/'schemes.json').read_text())
    unused=sorted(set(schemes)-{r['scheme'] for r in records})
    counts=Counter(papers=len(records),bank_schemes=len(schemes),unused_schemes=len(unused))
    groups=defaultdict(Counter)
    # Treat isolated failures within an otherwise processed layout separately.
    def layout(name):
        return name.split('/')[0],name.split('/')[1],name.split('/')[-1]
    supported={layout(r['paper']) for r in records if not r.get('reason') and not r.get('duplicate')}
    exceptions=[]
    active=set()
    for r in records:
        name=r['paper']
        key=r['key']
        group=groups[' / '.join(name.split('/')[:2])]
        group['papers']+=1
        reason=r.get('reason')
        if r.get('duplicate'):
            counts['duplicates']+=1
            continue
        if reason:
            category='missing' if not r['scheme'] else 'failed'
            if any(part in name for part in ('-map-', '-source-paper-', '-picture-illustration-')):
                category='supplement'
                reason='Supporting material for the corresponding paper'
            counts[category]+=1
            if category=='failed' and layout(name) in supported:
                category='exception'
            exceptions.append(dict(paper=name,reason=reason,category=category))
            continue
        folder=pairs/key
        report=json.loads((folder/'report.json').read_text())
        issues=audit.audit(folder)
        if issues:
            counts['audit_flags']+=len(issues)
            exceptions.append(dict(paper=name,category='audit',reason=' · '.join(issues)))
        scopes=report['scopes']
        if any('response-heading-mismatch' in s['flags'] for s in scopes):
            exceptions.append(dict(paper=name,category='exception',
                reason='German response heading says Text II in the paper and Text I in the scheme. Verify before splitting.'))
        totals=dict(extracted=1,roots=len(report['rootKeys']),questions=len(scopes),
                    schemes=sum(bool(s['schemeFile']) for s in scopes),
                    leaves=sum(not s['children'] for s in scopes),
                    topics=sum(bool(s['topicCandidates']) for s in scopes),
                    crop_checks=sum(any('cut:page-' in f for f in s['flags']) for s in scopes),
                    audio=sum('requires-listening-audio' in s['flags'] for s in scopes),
                    sections=sum('intact-language-section' in s['flags'] for s in scopes),
                    practice=sum(bool(s.get('practice')) for s in scopes),
                    audit_clear=int(not issues))
        group.update(totals)
        counts.update(totals)
        active.add(key)
    save(root/'unused-schemes.json',unused)
    save(root/'summary.json',dict(totals=counts,subjects=groups))
    save(pairs/'manual-exceptions.json',sorted(exceptions,key=lambda x:(x['category'],x['paper'])))
    if not active:
        return
    with tempfile.TemporaryDirectory(dir=root) as tmp:
        stage=Path(tmp)
        review_batch.build(pairs,active=active,output_dir=stage)
        practice_review.build(pairs,stage,active=active)
        for file in stage.iterdir():
            file.replace(pairs/file.name)
    fields=['papers','extracted','audit_clear','questions','schemes','topics','crop_checks','audio']
    body=['<!doctype html><meta charset="utf-8"><title>Exam bank review</title>',
          '<style>body{font:16px/1.6 system-ui;max-width:1060px;margin:4vw auto;padding:0 16px;color:#153352}'
          'td,th{padding:7px 12px;text-align:right;border-bottom:1px solid #ccd7de}'
          'td:first-child{text-align:left}a{color:#176394}</style><h1>Local exam bank</h1>',
          '<a href="pairs/manual.html">Manual checks</a> · <a href="pairs/queue.html">All candidates</a> · '
          '<a href="pairs/practice.html">Practice exercises</a> · <a href="unused-schemes.json">Unused schemes</a>',
          '<p>Question counts include groups, language sections and subparts. Audio counts prompts needing a separate recording. Audit checks file integrity and structural consistency. '
          'Check crops, matches and suggested topics against the originals before use.</p>',
          '<table><tr><th>Subject</th>'+''.join('<th>'+k.replace('_',' ').title()+'</th>' for k in fields)+'</tr>']
    for label,values in [('Total',counts),*sorted(groups.items())]:
        body.append('<tr><td>'+escape(label)+'</td>'+''.join(f'<td>{values[k]}</td>' for k in fields)+'</tr>')
    tmp=root/'index.tmp'
    tmp.write_text('\n'.join(body)+'</table>')
    tmp.replace(root/'index.html')
    print(dict(counts))


if __name__=='__main__':
    build(Path(sys.argv[1]))
