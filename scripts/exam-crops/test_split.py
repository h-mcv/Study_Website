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
        self.assertEqual(tokens('9. (a) In the manufacture'), ['a'])
        self.assertEqual(tokens('Question 16 (b) 30'), ['b'])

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

    def test_a_letters_own_lead_in_is_not_repeated_or_passed_on(self):
        paper = [(60, 40, 'Question 1'), (60, 100, '(a) A gas decomposes.'), (60, 150, 'The data is in the table.'),
                 (60, 200, '(i) Plot a graph.'), (60, 300, '(b) Name the catalyst.')]
        pp, _, parts = self.run_split(paper, [(60, 50, '(a) (i) Graph'), (60, 150, '(b) Platinum')])
        self.assertEqual(texts(pp, parts[0]['context']).count('The data is in the table.'), 1)
        self.assertNotIn('The data is in the table.', texts(pp, parts[1]['context']))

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

    def test_a_figure_starting_above_its_label_stays_with_it(self):
        paper = page(self.paper, graphics=[(300, 185, 400, 260)])
        sp = page([(60, 50, '(a) Nucleus'), (60, 150, '(b) (i) Storage'), (60, 250, '(ii) Transport')])
        parts = divide(paper, sp, WHOLE, WHOLE, 'science', 'jc', 'Question 1')
        self.assertLess(parts[0]['own'][-1]['rect'][3] * 8, 186)
        self.assertLess(parts[1]['own'][0]['rect'][1] * 8, 186)

    def test_lettered_items_inside_a_numeral_do_not_start_new_letters(self):
        paper = [(28, 40, '8. (i) Explain resistance.'), (84, 80, '(a) resistance,'), (84, 100, '(b) voltage.'),
                 (56, 200, '(ii) Derive the formula.')]
        _, _, parts = self.run_split(paper, [(60, 50, '(i) Opposition'), (60, 150, '(ii) Formula')])
        self.assertEqual([p['label'] for p in parts], ['(i)', '(ii)'])

    def test_history_documents_travel_with_every_question(self):
        paper = page([(60, 40, 'Documents-based question'), (60, 100, '1. What does the writer see?'),
                      (60, 200, '2. Compare the two accounts.'), (60, 300, 'Document A'),
                      (60, 340, 'Fires were burning.')])
        sp = page([(60, 50, '1. Smoke'), (60, 150, '2. Both agree')])
        parts = divide(paper, sp, WHOLE, WHOLE, 'history', 'lc', 'Documents-based question')
        for part in parts:
            self.assertIn('Fires were burning.', texts(paper, part['context']))
        self.assertEqual(texts(paper, parts[1]['own']), ['2. Compare the two accounts.'])


if __name__ == '__main__':
    unittest.main()
