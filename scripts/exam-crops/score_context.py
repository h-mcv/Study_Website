"""Score frozen reviewer judgements. Counts overlap separately from exact agreement."""
import csv
import json
import sys
from pathlib import Path


def score(root):
    reports = {}
    counts = {'original': [0, 0, 0], 'current': [0, 0, 0]}
    seen = set()
    with Path(__file__).with_name('context-review.csv').open() as stream:
        for row in csv.DictReader(stream):
            folder, key = row['folder'], row['key']
            if (folder, key) in seen:
                raise ValueError('Duplicate review row')
            seen.add((folder, key))
            if folder not in reports:
                data = json.loads((root / folder / 'report.json').read_text())
                reports[folder] = {s['key']: s for s in data['scopes']}
            scope = reports[folder][key]
            if scope['questionPdfSha256'] != row['questionPdfSha256']:
                raise ValueError(f'Crop changed for {folder} {key}')
            expected = set(row['reviewed'].split('|'))
            for name, actual in [('original', set(row['original'].split('|'))),
                                 ('current', set(scope['topicCandidates']))]:
                index = 0 if actual == expected else 1 if actual & expected else 2
                counts[name][index] += 1
                if index and name == 'current':
                    print(folder, key, sorted(actual), 'expected', sorted(expected))
    if len(seen) != 94:
        raise ValueError('Incomplete context cohort')
    print('Exact, partial, no overlap', counts)


if __name__ == '__main__':
    score(Path(sys.argv[1]))
