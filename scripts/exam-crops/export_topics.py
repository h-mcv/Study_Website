"""Export candidate-only PDFs and an index to a new directory in a clean mirror."""
import hashlib
import json
from pathlib import Path
import re
import sys


def eligible(scope):
    return (not scope['children'] and not scope['flags'] and not scope['externalDependencies']
            and not scope.get('includedQuestionKeys') and len(scope['markingUnitMembers'])==1
            and scope['schemeMatch']=='exact-label-candidate' and scope['schemeFile']
            and bool(scope['topicCandidates']))


def export(root, out):
    out.mkdir()
    entries=[]
    blocked={e['paper'] for e in json.loads((root/'pairs/manual-exceptions.json').read_text())
             if e['category']=='audit'}
    for item in json.loads((root/'inventory.json').read_text()):
        paper=item['paper']
        if item.get('reason') or item.get('duplicate') or paper in blocked:
            continue
        cycle,subject,year,name=paper.split('/')
        level=re.search(r'(higher|ordinary|foundation|common)-level',name)
        if not level or not re.fullmatch(r'[a-z0-9-]+',item['key']):
            continue
        folder=root/'pairs'/item['key']
        report=json.loads((folder/'report.json').read_text())
        if report['issues']:
            continue
        nodes={s['key']:s for s in report['scopes']}
        for key,s in nodes.items():
            if not eligible(s):
                continue
            parent=s['parent']
            while parent and not nodes[parent]['flags'] and not nodes[parent]['externalDependencies']:
                parent=nodes[parent]['parent']
            if parent:
                continue
            uid=hashlib.sha256((paper+'#'+key).encode()).hexdigest()[:24]
            dest=out/uid[:2]/uid
            dest.mkdir(parents=True)
            record=dict(id=uid,cycle=cycle,subject=report['subject'],year=int(year),
                        level=level[1],paper=paper,key=key,topics=s['topicCandidates'],
                        review='candidate-only')
            for kind in ('question','scheme'):
                src=(folder/s[kind+'File']).resolve()
                if not src.is_relative_to(folder.resolve()):
                    raise ValueError(key)
                data=src.read_bytes()
                if not data.startswith(b'%PDF-') or hashlib.sha256(data).hexdigest()!=s[kind+'PdfSha256']:
                    raise ValueError('Changed PDF '+uid)
                (dest/(kind+'.pdf')).write_bytes(data)
                record[kind+'Pages']=sorted({r['page'] for r in s[kind+'Regions']})
            entries.append(record)
    if not entries:
        raise ValueError('No eligible tasks')
    entries.sort(key=lambda t:(-t['year'],t['paper'],t['key']))
    (out/'index.json').write_text(json.dumps(entries,ensure_ascii=False,separators=(',',':'))+'\n')
    print(len(entries),'pairs',len({e['subject'] for e in entries}),'subjects')


if __name__=='__main__':
    export(*map(Path,sys.argv[1:]))
