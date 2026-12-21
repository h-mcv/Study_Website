"""Reclassify trusted local crop batches into fresh folders without rerendering."""
import argparse
import standalone
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
import zipfile

from blind_pilot import build_review
from question_types import response_types, estimate_difficulty
from topics import VERSION, scope_topics

PENDING='topic-classification-pending'


def refresh(folder, destination):
    if destination.exists() or destination.resolve().is_relative_to(folder.resolve()):
        raise ValueError('Choose a fresh output outside the source folder')
    if any(p.is_symlink() for p in folder.rglob('*')):
        raise ValueError('Unexpected symbolic link')
    report=json.loads((folder/'report.json').read_text())
    if report.get('granularity')!='aligned-parts':
        raise ValueError('Expected an aligned-parts report')
    if report.get('specificationSha256'):
        raise ValueError('Re-run extraction with the specification to refresh literal matches')
    for s in report['scopes']:
        if not re.fullmatch(r'Q[0-9]+[A-Z]*',s['key']):
            raise ValueError('Unexpected scope key')
        subject=s.get('topicSubject',report['subject'])
        evidence=scope_topics(subject,s)
        s['questionTypeEvidence']=response_types(s['questionText'],s['contextText'])
        s['previousTopics']=s['topicCandidates']
        s['topicSubject']=subject
        s['topicEvidence']=evidence
        s['topicCandidates']=list(evidence)
        s['flags']=sorted((set(s['flags'])-{PENDING}) | (set() if evidence else {PENDING}))
        s['difficultyEstimate']=estimate_difficulty(s)
    report['summary']['flaggedScopes']=sum(bool(s['flags']) for s in report['scopes'])
    report['topicVersion']=VERSION
    destination.parent.mkdir(exist_ok=True,parents=True)
    with tempfile.TemporaryDirectory(dir=destination.parent) as tmp:
        work=Path(tmp)/'work'
        work.mkdir()
        for source in folder.rglob('*.pdf'):
            if source.relative_to(folder).parts[0]=='practice':
                continue
            target=work/source.relative_to(folder)
            target.parent.mkdir(exist_ok=True,parents=True)
            shutil.copyfile(source,target)
        standalone.generate(work,report)
        (work/'report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
        build_review(work,report)
        with zipfile.ZipFile(work/'review.zip','x',zipfile.ZIP_DEFLATED) as z:
            for path in sorted(work.rglob('*')):
                if path.is_file() and path.name!='review.zip':
                    z.write(path,path.relative_to(work).as_posix())
        if destination.exists():
            raise ValueError('Output already exists')
        os.rename(work,destination)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('destination',type=Path)
    args=parser.parse_args()
    for path in sorted(args.source.glob('*/report.json')):
        if not path.parent.name.startswith('.'):
            refresh(path.parent,args.destination/path.parent.name)
