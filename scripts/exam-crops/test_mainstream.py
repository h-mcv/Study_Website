import unittest
import fitz
from blind_pilot import Node, detect, inspect, scheme_text
from subjects import geography_keys
from test_blind_pilot import page, line


class MainstreamLayouts(unittest.TestCase):
    def test_prefixed_shared_marking_column(self):
        with fitz.open() as doc:
            for number in (1, 2):
                p = page(doc)
                line(p, 60, f'P{number} Q1 Model Solution')
                for i, roman in enumerate(('i', 'ii', 'iii')):
                    line(p, 90 + 15*i, f'(b)({roman})')
                line(p, 90, 'Scale 5C', 330)
                p.draw_line((50, 180), (540, 180))
            nodes, roots, issues, *_ = detect(inspect(doc), True, '2')
            self.assertEqual(issues, [])
            self.assertEqual(roots, ['Q1'])
            for key in ('Q1BI', 'Q1BII', 'Q1BIII'):
                self.assertEqual(nodes[key].start[0], 1)
                self.assertIn('shared-cell', nodes[key].flags)

    def test_grid_isolation_and_missing_key(self):
        with fitz.open() as doc:
            p = page(doc)
            line(p, 60, 'PART ONE - SHORT-ANSWER QUESTIONS')
            for i in range(7):
                for x in (50, 300):
                    p.draw_line((x, 100+i*80), (x+250, 100+i*80))
            for i in range(6):
                line(p, 115+i*80, f'Q.{i+1} Left')
                if i < 5:
                    line(p, 115+i*80, f'Q.{i+7} Right', 310)
            with self.assertRaises(ValueError):
                geography_keys(doc, Node)
            line(p, 515, 'Q.12 Right', 310)
            _, cells = geography_keys(doc, Node)
            pages = inspect(doc)
            self.assertEqual(scheme_text(pages, cells['Q6']).strip(), 'Q.6 Left')
            self.assertEqual(scheme_text(pages, cells['Q12']).strip(), 'Q.12 Right')
