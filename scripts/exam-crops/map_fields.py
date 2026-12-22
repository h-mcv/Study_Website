"""Run with bank01 and questions-v1/index.json to emit plan on stdout.
Pass source_fields.mjs output as third argument to write the web index.
"""
import hashlib
import json
import sys
from pathlib import Path
from collections import defaultdict

root, index = map(Path, sys.argv[1:3])
scopes = {}
for pair in json.loads((root/'inventory.json').read_text()):
    if pair.get('reason') or pair.get('duplicate'):
        continue
    report = root/'pairs'/pair['key']/'report.json'
    if report.exists():
        for scope in json.loads(report.read_text())['scopes']:
            scopes[pair['paper'], scope['key']] = scope
plan = defaultdict(set)
entries = json.loads(index.read_text())
for row in entries:
    scope = scopes[row['paper'],row['key']]
    for region in scope['questionRenderRegions']:
        plan[row['paper']].add(region['page'])
if len(sys.argv)==3:
    print(json.dumps({k:sorted(v) for k,v in plan.items()}))
    sys.exit()

# Region coordinates are percentages of the original. The crop exporter
# stacks portions at actual size, with a possible gap after shared material.
sources = json.loads(Path(sys.argv[3]).read_text())
output = {}
for row in entries:
    scope = scopes[row['paper'],row['key']]
    pdf = index.parent/row['id'][:2]/row['id']/'question.pdf'
    if hashlib.sha256(pdf.read_bytes()).hexdigest()!=scope['questionPdfSha256']:
        raise ValueError(f"Stale question layout for {row['id']}")
    layout = scope['questionLayout']
    fields = []
    for part in layout:
        if part['role'] != 'question':
            continue
        page = part['outputPage']
        rects = [l['rectPt'] for l in layout if l['outputPage']==page]
        width = max(r[2] for r in rects)
        height = max(r[3] for r in rects)
        left, top, right, bottom = part['rectPt']
        region = scope['questionRenderRegions'][part['regionIndex']]
        a,b,c,d = region['rect']
        for field in sources[row['paper']][str(region['page'])]:
            x,y = max(a,field['x']),max(b,field['y'])
            end,base = min(c,field['x']+field['w']),min(d,field['y']+field['h'])
            # Reject neighbouring questions just touching the crop edge.
            if end-x < .85*field['w'] or base-y < .85*field['h']:
                continue
            def horizontal(v):
                return round(100*(left+(v-a)*(right-left)/(c-a))/width,4)
            def vertical(v):
                return round(100*(top+(v-b)*(bottom-top)/(d-b))/height,4)
            fields.append([page,int(field['type']=='checkbox'),horizontal(x),vertical(y),
                           horizontal(end),vertical(base),field.get('lh',0),field.get('ind',0)])
    # These LC layouts use a separate answer book. Tables, apparatus
    # drawings and graph axes on the prompt are not writing areas.
    if row['cycle']=='lc' and row['year']<=2026 and (
        row['subject'] in {'physics','physics and chemistry','chemistry','engineering'}
        or '/biology/' in row['paper'] and '/paper-section-c-' in row['paper']
    ):
        fields = []
    output[row['id']] = fields
target = Path(__file__).resolve().parents[2]/'preview/src/features/papers/source-fields.json'
target.write_text('{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in sorted(output.items()))+'\n}\n')
print(len(output),'questions,',sum(bool(v) for v in output.values()),'with fields,',sum(map(len,output.values())),'fields')
