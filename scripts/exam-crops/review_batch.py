"""Build a local review queue from pilot reports without editing the PDFs."""
import html
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from urllib.parse import quote


def build(root, baseline=None, *, active=None, output_dir=None):
    splits=[]
    remaining=[]
    groups = defaultdict(list)
    papers = []
    for path in sorted(root.glob('*/report.json')):
        if path.parent.name.startswith('.') or (active is not None and path.parent.name not in active):
            continue
        data = json.loads(path.read_text())
        folder = quote(path.parent.name, safe='')
        name = html.escape(path.parent.name)
        summary = data['summary']
        papers.append(f'<li><a href="{folder}/review.html">{name}</a> · '
                      f'{int(summary["schemePDFs"])}/{int(summary["questionPDFs"])} paired · '
                      f'{int(summary["flaggedScopes"])} flagged</li>')
        previous=set()
        if baseline:
            old=baseline/path.parent.name/'report.json'
            if old.exists():
                before=json.loads(old.read_text())
                if any(data[k]!=before[k] for k in ('paperSha256','schemeSha256')):
                    raise ValueError(f'Cannot compare different source PDFs for {name}')
                previous={s['key'] for s in before['scopes'] if not s['parent'] and not s['children']}
                if not previous.issubset(data['rootKeys']):
                    raise ValueError(f'Original root missing from {name}')
        for issue in data['issues']:
            groups['Paper-level issues'].append(f'{name} · {html.escape(issue)}')
        for scope in data['scopes']:
            key = scope['key']
            if not re.fullmatch(r'Q[0-9]+[A-Z]*', key):
                raise ValueError('Unexpected scope key')
            links = f'{name} · {key} · <a href="{folder}/questions/{key}.pdf">Question</a>'
            if scope['schemeFile']:
                links += f' · <a href="{folder}/marking-schemes/{key}.pdf">Scheme</a>'
            if key in previous:
                children=scope['children']
                if children:
                    parts=[]
                    for child in children:
                        if not re.fullmatch(r'Q[0-9]+[A-Z]*',child):
                            raise ValueError('Invalid child key')
                        parts.append(f'<a href="{folder}/questions/{child}.pdf">{child}</a> '
                                     f'(<a href="{folder}/marking-schemes/{child}.pdf">scheme</a>)')
                    splits.append(links+'<br>Parts · '+' · '.join(parts))
                else:
                    remaining.append(links)
            for flag in scope['flags']:
                title, _, detail = flag.partition(';')
                title, _, page = title.partition(':page-')
                note = ' · source page ' + page if page else ''
                groups[title].append(links + html.escape(note + ' ' + detail))
    if not papers:
        raise ValueError('No completed reports')
    body = ['<!doctype html><meta charset="utf-8"><title>Exam crop review</title>',
            '<style>body{font:16px/1.6 system-ui;max-width:950px;margin:3em auto;padding:0 1em}'
            'summary{cursor:pointer;font-weight:bold;padding:10px;border-top:1px solid #ccc}</style>',
            '<h1>Exam crop review</h1><p>Unverified candidates. A scope may appear under several warnings.</p>',
            '<ul>', *papers, '</ul>']
    if splits or remaining:
        body.append('<h2>Previously whole questions</h2>')
        for label,items in [('Now split',splits),('Still whole',remaining)]:
            body.append(f'<details><summary>{label} ({len(items)})</summary><ul>')
            body.extend(f'<li>{item}</li>' for item in items)
            body.append('</ul></details>')
    body.append('<h2>Review warnings</h2>')
    for title, items in sorted(groups.items(), key=lambda pair: ('cut' not in pair[0],pair[0])):
        body.append(f'<details><summary>{html.escape(title)} ({len(items)})</summary><ul>')
        body.extend(f'<li>{item}</li>' for item in items)
        body.append('</ul></details>')
    with ((output_dir or root)/'queue.html').open('x',encoding='utf-8') as output:
        output.write('\n'.join(body))


if __name__ == '__main__':
    build(Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv)>2 else None)
