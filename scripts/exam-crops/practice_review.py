"""Offline standalone exercises and a separate handoff list for source-specific issues."""
from collections import defaultdict
import html
import json
from pathlib import Path
import re
import sys
from urllib.parse import quote


def build(root,output=None, *, active=None):
    output_dir=output or root
    practice=[]
    checks=defaultdict(list)
    for path in sorted(root.glob('*/report.json')):
        if path.parent.name.startswith('.') or (active is not None and path.parent.name not in active):
            continue
        data=json.loads(path.read_text())
        folder=quote(path.parent.name,safe='')
        name=html.escape(path.parent.name)
        for scope in data['scopes']:
            key=scope['key']
            if not re.fullmatch(r'Q[0-9]+[A-Z]*',key):
                raise ValueError('Unsafe key')
            if pack:=scope.get('practice'):
                links=f'<a href="{folder}/practice/{key}-question.pdf">Exercise</a> · <a href="{folder}/practice/{key}-scheme.pdf">Marking scheme</a>'
                practice.append(f'<tr><td>{name}<br><b>{key}</b></td><td>{pack["mode"] if pack["mode"] in ("Paired","Reference","Independent") else "Review"}<br>{html.escape(pack["instruction"])}</td><td>{links}</td></tr>')
            if scope['children']:
                continue
            reasons=[]
            if 'pairedPrintedLabel' in scope and any('cut:page-' in f for f in scope['flags']):
                reasons.append('Check the text and illustration boundaries for this split task')
            if 'requires-listening-audio' in scope['flags']:
                reasons.append('Supply the corresponding listening recording before standalone use')
            if 'check-source-booklet' in scope['flags']:
                reasons.append('Check the matching source booklet and map')
            if 'check-external-map-or-photograph' in scope['flags']:
                reasons.append('Include the original map or aerial photograph before standalone use')
            if not scope['schemeFile']:
                reasons.append('Match the marking scheme manually')
            if scope['externalDependencies'] and not scope.get('practice'):
                missing=[d['from'] for d in scope['externalDependencies'] if d.get('from')]
                if missing:
                    reasons.append('Check the reference to '+html.escape(', '.join(missing)))
                else:
                    reasons.append('Compare the diagram with the preceding parts before using this question alone')
                if len(scope.get('markingUnitMembers',[]))>1:
                    reasons.append('Shared marks for '+html.escape(', '.join(scope['markingUnitMembers'])))
            pages=sorted({flag.split(':page-')[-1] for flag in scope['flags'] if 'cut:page-' in flag})
            if pages:
                reasons.append('Check crop boundaries on source pages '+html.escape(', '.join(pages)))
            if scope.get('figureCheck')=='review':
                reasons.append('Check diagram labels against the original')
            if any(f.startswith('printed-scale-code-missing') for f in scope['flags']):
                reasons.append('Check missing marking scale')
            if not reasons:
                continue
            links=f'<a href="{folder}/questions/{key}.pdf">{key}</a>'
            if scope.get('schemeFile'):
                links+=f' · <a href="{folder}/marking-schemes/{key}.pdf">scheme</a>'
            priority=bool(scope['externalDependencies'] and not scope.get('practice'))
            if priority and scope['parent'] and re.fullmatch(r'Q[0-9]+[A-Z]*',scope['parent']):
                links+=f' · <a href="{folder}/questions/{scope["parent"]}.pdf">whole question</a>'
            checks[(not priority,name,folder,' · '.join(reasons))].append(links)
    style="""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <style>body{font:16px/1.5 system-ui;color:#162e42;max-width:980px;margin:4vw auto;padding:0 16px}
    table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:14px;border-bottom:1px solid #ccd7de}
    th{background:#edf4f7}a{color:#075ca5}h2{font-size:20px;margin-top:28px}</style>"""
    manual=[]
    exceptions=root/'manual-exceptions.json'
    if exceptions.is_file():
        categories={'audit':'Partial matches and audit findings',
                    'exception':'Individual papers to inspect',
                    'failed':'Unsupported or recurring layouts',
                    'missing':'No unique matching scheme',
                    'supplement':'Maps, source papers and illustrations'}
        buckets=defaultdict(list)
        for item in json.loads(exceptions.read_text()):
            category=item.get('category','exception')
            buckets[category if category in categories else 'exception'].append(item)
        for category,title in categories.items():
            items=buckets[category]
            if not items:
                continue
            expanded=' open' if category=='exception' else ''
            manual.append(f'<details{expanded}><summary><b>{title} ({len(items)})</b></summary>')
            for item in items:
                manual.append(f'<p><b>{html.escape(item["paper"])}</b> {html.escape(item["reason"])}</p>')
            manual.append('</details>')
    last=None
    for (other,name,folder,reason),links in sorted(checks.items()):
        if last!=other:
            manual.append('<h2>Other crop and marking checks</h2>' if other else '<h2>Unresolved prerequisites</h2>')
            last=other
        manual.append(f'<h2>{name}</h2><p>{reason}</p><p>{" &nbsp; ".join(links)}</p>'
                      f'<a href="{folder}/originals/paper.pdf">Original paper</a> · <a href="{folder}/originals/scheme.pdf">Original scheme</a>')
    pages={
        'practice':f'<h1>Standalone practice</h1><p>{len(practice)} candidate exercises. Reference tasks use earlier printed material. Paired tasks require working through the listed parts in order. Check the original before publication.</p><a href="manual.html">Manual checks</a><table><tr><th>Paper and target</th><th>Instructions</th><th>PDFs</th></tr>{"".join(practice)}</table>',
        'manual':'<h1>Manual checks</h1><p>Start with unresolved dependencies. Check the remaining crops and scales before editing them. Whole questions retained intact and topic suggestions are listed in the <a href="queue.html">full queue</a>.</p>'+''.join(manual)}
    for label,content in pages.items():
        with (output_dir/(label+'.html')).open('x',encoding='utf-8') as output:
            output.write(style+'<title>'+label.title()+'</title>'+content)


if __name__=='__main__':
    build(Path(sys.argv[1]))
