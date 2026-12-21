import unittest
import fitz
from blind_pilot import detect, inspect, links, scheme_regions
from test_blind_pilot import page, line


class SharedCells(unittest.TestCase):
    def test_split_cover_continuation_and_internal_diagram(self):
        with fitz.open() as doc:
            for number in (1, 2):
                cover = page(doc)
                line(cover, 200, f'Paper {number}', 220)
                line(cover, 250, 'Marking scheme', 220)
                first = page(doc)
                line(first, 60, 'Q1 Model Solution')
                line(first, 90, '(a)')
                line(first, 105, '(i)')
                first.draw_line((100, 103), (380, 103))
                line(first, 120, '(ii)')
                line(first, 90, 'Scale 5B', 300)
                first.draw_line((50, 180), (540, 180))
                second = page(doc)
                second.draw_line((50, 55), (540, 55))
                line(second, 70, '(b)')
                line(second, 84, '(c)')
                line(second, 70, 'Scale 10D', 320)
                second.draw_line((50, 200), (540, 200))
            pages = inspect(doc)
            self.assertFalse(detect(pages, True, None)[0])
            nodes, roots, issues, *_ = detect(pages, True, '2')
            self.assertEqual(issues, [])
            self.assertEqual(set(nodes), {'Q1', 'Q1A', 'Q1AI', 'Q1AII', 'Q1B', 'Q1C'})
            self.assertEqual([r['page'] for r in scheme_regions(nodes,'Q1',pages)], [5,6])
            self.assertEqual(scheme_regions(nodes,'Q1B',pages), scheme_regions(nodes,'Q1C',pages))
            for key in ('Q1B','Q1C'):
                self.assertEqual(links(nodes,nodes,key)[1], 'shared-marking-unit-candidate')

    def test_graph_uses_previous_table(self):
        from blind_pilot import context_for, text_for
        with fitz.open() as doc:
            p = page(doc)
            line(p, 60, 'Question 1 (30 marks)')
            line(p, 100, '(a) Complete the table below.')
            line(p, 130, 'x 1 2 3')
            line(p, 200, '(b) Plot the points above on the diagram below.')
            line(p, 400, '(c) On the diagram above, draw a curve.')
            line(p, 500, '(d) Find the mean.')
            pages = inspect(doc)
            nodes = detect(pages)[0]
            for key in ('Q1B', 'Q1C'):
                self.assertIn('x 1 2 3', text_for(pages, context_for(nodes,key,pages)))
            self.assertNotIn('x 1 2 3', text_for(pages, context_for(nodes,'Q1D',pages)))

    def test_partial_roman_group_and_split_cover(self):
        from blind_pilot import scheme_text
        with fitz.open() as doc:
            cover = page(doc)
            line(cover, 100, 'Mathematics')
            line(cover, 200, 'Paper 2')
            line(page(doc), 90, 'Structure of the marking scheme - Paper 2')
            p = page(doc)
            line(p, 60, 'Q1 Model Solution')
            line(p, 90, '(a)')
            line(p, 105, '(i)')
            line(p, 120, '(ii)')
            line(p, 90, 'Scale 10C', 330)
            p.draw_line((50, 180), (540, 180))
            line(p, 195, '(a)(iii)')
            line(p, 195, 'Scale 5B', 330)
            p.draw_line((50, 280), (540, 280))
            pages = inspect(doc)
            nodes, _, issues, *_ = detect(pages, True, '2')
            self.assertEqual(issues, [])
            self.assertEqual(nodes['Q1A'].children, ['Q1AI','Q1AII','Q1AIII'])
            for key in ('Q1AI','Q1AII'):
                self.assertEqual(links(nodes,nodes,key)[1], 'shared-marking-unit-candidate')
                self.assertNotIn('5B', scheme_text(pages,scheme_regions(nodes,key,pages)))
            self.assertEqual(links(nodes,nodes,'Q1AIII')[1], 'exact-label-candidate')
            self.assertFalse(detect(pages,True,'1')[0])

    def test_units_and_wrapped_references_are_not_questions(self):
        with fitz.open() as doc:
            p = page(doc)
            line(p, 60, 'Question 1 (30 marks)')
            line(p, 100, '(a) Find the distance.')
            line(p, 150, '(m)', 90)
            line(p, 200, '(b) Answer parts')
            line(p, 220, '(b)(i), (b)(ii) using the graph.', 85)
            line(p, 250, '(i) Find the slope.', 85)
            line(p, 300, '(ii) Find the intercept.', 85)
            line(page(doc), 80, 'You may use this page for extra work.')
            nodes, _, issues, *_ = detect(inspect(doc))
            self.assertEqual(issues, [])
            self.assertEqual(list(nodes), ['Q1','Q1A','Q1B','Q1BI','Q1BII'])
            self.assertEqual(nodes['Q1BII'].end,(1,0))
            self.assertGreater(nodes['Q1BI'].start[1], 225)

    def test_continuation_setup_is_shared_within_root(self):
        from blind_pilot import context_for, text_for, rectangles
        with fitz.open() as doc:
            p = page(doc)
            line(p, 60, 'Question 1 (30 marks)')
            line(p, 100, '(a) Find the distance.')
            line(p, 730, 'This question continues on the next page.')
            p = page(doc)
            line(p, 70, 'A runner takes part in a race which is 15 kilometres long.')
            line(p, 160, '(b) Find the speed.')
            line(p, 280, '(c) Find the time.')
            line(p, 430, 'Question 2 (30 marks)')
            line(p, 480, '(a) Find the radius.')
            line(page(doc), 70, 'Blank page')
            pages = inspect(doc)
            nodes = detect(pages)[0]
            prev = nodes['Q1A']
            self.assertNotIn('runner', text_for(pages,rectangles(pages,prev.start,prev.end)))
            for key in ('Q1B','Q1C'):
                self.assertIn('runner', text_for(pages,context_for(nodes,key,pages)))
            self.assertNotIn('runner', text_for(pages,context_for(nodes,'Q2A',pages)))
