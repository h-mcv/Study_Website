import unittest

import fitz

from blind_pilot import PageInfo, Row
from split import before_next_intro, divide, tokens

WHOLE = [{'page': 1, 'rect': [0, 0, 100, 100]}]


def page(lines, dividers=(), graphics=()):
    """lines: (x, y, text) on a 600 x 800 page."""
    rows = [Row(0, x, y, y + 10, text, text, [(fitz.Rect(x, y, x + 200, y + 10), text)]) for x, y, text in lines]
    return [PageInfo(600, 800, rows, 0, 800, [], [fitz.Rect(g) for g in graphics], '', False, list(dividers))]


def texts(pages, regions):
    return [r.text for region in regions for r in pages[0].rows
            if region['rect'][1] * 8 - .1 <= r.y < region['rect'][3] * 8 - .1]


class SplitTests(unittest.TestCase):
    paper = [(60, 40, 'Question 1'), (60, 60, 'A diagram of a cell.'), (60, 100, '(a) Name the part.'),
             (60, 200, '(b) (i) State one use.'), (84, 300, '(ii) State another.')]

    def run_split(self, paper, scheme, **table):
        pp, sp = page(paper), page(scheme, **table)
        return pp, sp, divide(pp, sp, WHOLE, WHOLE, 'science', 'jc', 'Question 1')

    def test_labels_at_the_start_of_a_line(self):
        self.assertEqual(tokens('(b) (ii) Name one'), ['b', 'ii'])
        self.assertEqual(tokens('(a), (b) Scale 5C'), ['a', 'b'])
        self.assertEqual(tokens('(c)(i) & (c)(ii)'), ['c', 'i', 'c', 'ii'])
        self.assertEqual(tokens('Name part (a)'), [])

    def test_each_part_keeps_the_opening_and_its_own_answer(self):
        pp, sp, parts = self.run_split(self.paper, [(60, 50, '(a) Nucleus'), (60, 150, '(b) (i) Storage'),
                                                    (60, 250, '(ii) Transport')])
        self.assertEqual([p['label'] for p in parts], ['(a)', '(b)(i)', '(b)(ii)'])
        self.assertIn('A diagram of a cell.', texts(pp, parts[2]['context']))
        self.assertEqual(texts(pp, parts[2]['own']), ['(ii) State another.'])
        self.assertEqual(texts(sp, parts[0]['answer']), ['(a) Nucleus'])
        self.assertEqual(texts(sp, parts[1]['answer']), ['(b) (i) Storage'])

    def test_new_wording_between_parts_goes_to_the_later_part(self):
        paper = [(60, 40, 'Question 1'), (60, 100, '(a) Name the part.'), (60, 180, 'Study the map below.'),
                 (60, 260, '(b) Name a country.')]
        pp, _, parts = self.run_split(paper, [(60, 50, '(a) Nucleus'), (60, 150, '(b) France')])
        self.assertNotIn('Study the map below.', texts(pp, parts[0]['own']))
        self.assertIn('Study the map below.', texts(pp, parts[1]['context']))

    def test_parts_answered_in_one_table_row_share_it(self):
        scheme = [(60, 105, '(a) Nucleus'), (60, 130, '(b) (i) Storage'), (60, 150, '(ii) Transport')]
        lines = [(50, 100, 550), (50, 200, 550)]
        _, sp, parts = self.run_split(self.paper, scheme, dividers=lines, graphics=[(55, 100, 55.5, 200)])
        self.assertTrue(all(p['shared'] for p in parts))
        self.assertEqual({len(texts(sp, p['answer'])) for p in parts}, {3})

    def test_stays_whole_when_it_cannot_be_sure(self):
        scheme = [(60, 50, '(a) Nucleus')]
        self.assertIsInstance(self.run_split(self.paper, scheme)[2], str)
        repeated = self.paper + [(60, 400, '(a) A second exercise.')]
        self.assertIsInstance(self.run_split(repeated, scheme)[2], str)

    def test_scheme_stops_before_the_next_introduction(self):
        sp = page([(60, 50, 'mass = density x volume [3]'),
                   (60, 90, 'An insulated metal sphere has a diameter of 10 cm.')])
        kept = before_next_intro(sp, WHOLE, 'An insulated metal sphere has a diameter of 10 cm and is charged.')
        self.assertEqual(texts(sp, kept), ['mass = density x volume [3]'])


if __name__ == '__main__':
    unittest.main()
