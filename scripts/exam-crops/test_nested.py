"""Paired hierarchy, figure isolation and rubric regressions."""
import unittest
import fitz

import subjects
from blind_pilot import Node, boundary_warnings, inspect
from test_blind_pilot import line, page


class Nested(unittest.TestCase):
    def pair(self, prompts, answers=None, engineering=False):
        with fitz.open() as paper, fitz.open() as scheme:
            for doc,rows in ((paper,prompts),(scheme,answers or prompts)):
                p=page(doc)
                for i,(text,x) in enumerate(rows):
                    line(p,70+50*i,text,x)
            q={'Q1':Node('Q1',None,(0,40),(0,600))}
            s={'Q1':Node('Q1',None,(0,40),(0,600))}
            keys=subjects.aligned_parts(q,s,['Q1'],inspect(paper),inspect(scheme),
                                        Node,paper,scheme,engineering=engineering)
            self.assertEqual(keys,list(dict.fromkeys(keys)))
            self.assertEqual(set(keys),set(s))
            return q

    def test_roman_then_alpha(self):
        q=self.pair([('1. (i) Find',28),('(a) speed',85),('(b) time',85),
                     ('(ii) Verify.',56),('(iii) Explain.',56)])
        self.assertEqual(q['Q1'].children,['Q1I','Q1II','Q1III'])
        self.assertEqual(q['Q1I'].children,['Q1IA','Q1IB'])
        self.assertEqual(q['Q1IB'].end,q['Q1II'].start)

    def test_alpha_then_roman_and_inline_label(self):
        q=self.pair([('Q1 (a)(i) Find',56),('(ii) Show',85),('(b) Draw',56)])
        self.assertEqual(q['Q1A'].children,['Q1AI','Q1AII'])
        self.assertEqual(q['Q1AI'].start,q['Q1A'].start)

    def test_mismatch_keeps_parent(self):
        prompts=[('(a) (i) Draw.',56),('(ii) Label.',85),('(b) Explain.',56)]
        q=self.pair(prompts,[prompts[0],prompts[2]])
        self.assertEqual(q['Q1A'].children,[])
        self.assertEqual(q['Q1'].children,['Q1A','Q1B'])

    def test_alphabet_continues_after_h(self):
        q=self.pair([(f'({letter}) Explain.',56) for letter in 'abcdefghij'])
        self.assertEqual(q['Q1'].children[-2:],['Q1I','Q1J'])

    def test_gutter_and_external_graphic(self):
        with fitz.open() as doc:
            p=page(doc)
            line(p,82,'(a) Describe.',60)
            line(p,135,'(b) Explain.',60)
            p.draw_rect((380,55,500,200))
            pages=inspect(doc)
            n=Node('Q1',None,(0,55),(0,280))
            rows=subjects.part_rows(n,pages)
            self.assertIsNotNone(subjects.side_figure(n,pages,rows,doc))
            self.assertFalse(boundary_warnings(pages,[{'page':1,'rect':[0,11,55,13]}]))
            p.draw_line((350,100),(410,100))
            self.assertIsNone(subjects.side_figure(n,inspect(doc),rows,doc))

    def test_separate_rubric_and_alternative(self):
        with fitz.open() as doc:
            for header in ['Question 1','QUESTION 2','Question 2 (Alternative)']:
                p=page(doc)
                line(p,70,header)
                line(p,100,'PERFORMANCE CRITERIA')
            pages=inspect(doc)
            self.assertEqual(subjects.performance_criteria(pages,['Q1','Q2']),
                             {'Q1':[0],'Q2':[1,2]})
            with self.assertRaises(ValueError):
                subjects.performance_criteria(pages,['Q3'])

    def test_lettered_alternatives_stay_in_same_scheme_region(self):
        q=self.pair([('(a) Explain.',56),('(b) Answer A or B.',56)],
                    [('(a) Answer.',56),('(b) A First option.',56),('(b) B Second option.',56)])
        self.assertEqual(q['Q1'].children,['Q1A','Q1B'])
        self.assertEqual(q['Q1B'].end,(0,600))

    def test_deeper_letter_is_not_a_sibling(self):
        q=self.pair([('(a) (i) Find',28),('(a) time',85),('(b) speed',85),
                     ('(ii) Explain.',56),('(b) Draw.',28)])
        self.assertEqual(q['Q1'].children,['Q1A','Q1B'])
        self.assertEqual(q['Q1A'].children,['Q1AI','Q1AII'])

    def test_paired_alternatives_stay_together(self):
        rows=[('(a) Explain.',56),('(b) State.',56),('(c) First option.',56),
              ('OR',250),('(c) Second option.',56)]
        q=self.pair(rows,engineering=True)
        self.assertEqual(q['Q1'].children,['Q1A','Q1B','Q1C'])
        self.assertEqual(q['Q1C'].end,q['Q1'].end)
        self.assertFalse(q['Q1C'].children)
        self.assertTrue(q['Q1C'].flags)
        self.assertFalse(self.pair(rows,rows[:3],engineering=True)['Q1'].children)
        self.assertFalse(self.pair(rows[:3]+rows[4:],engineering=True)['Q1'].children)
