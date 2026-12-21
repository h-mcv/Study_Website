"""One intended topic per sampled leaf. Extra labels are not penalised."""
import json
import sys
from pathlib import Path


def score(root):
    sample = json.loads(Path(__file__).with_name('primary-sample.json').read_text())
    for folder, review in sample.items():
        report = json.loads((root / folder / 'report.json').read_text())
        if report['paperSha256'] != review['paper']:
            raise ValueError(f'Wrong paper for {folder}')
        leaves = {s['key']: s for s in report['scopes'] if s['level'] == 'leaf'}
        missed = [key for key, label in review['expected'].items()
                  if label not in leaves[key]['topicCandidates']]
        print(folder, 'misses', missed, 'out of', len(review['expected']))


if __name__ == '__main__':
    score(Path(sys.argv[1]))
