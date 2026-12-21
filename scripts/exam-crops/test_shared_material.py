"""Synthetic isolation and dependency checks for student-facing material."""
import unittest

import fitz

from blind_pilot import Node, dependencies, figure_check, inspect, prior_material
from test_blind_pilot import line, page


class SharedMaterial(unittest.TestCase):
    def test_require_complete_isolated_image(self):
        with fitz.open() as doc:
            p=page(doc)
            bitmap=fitz.Pixmap(fitz.csRGB,fitz.IRect(0,0,100,100),False)
            bitmap.clear_with(50)
            p.insert_image((350,100,450,200),pixmap=bitmap)
            figure={'rect':[50,8,90,30]}
            self.assertEqual(figure_check(p,figure),'contained-raster')
            self.assertEqual(figure_check(p,{'rect':[65,8,90,30]}),'review')
            line(p,110,'Part (c)',460)
            self.assertEqual(figure_check(p,figure),'review')

    def test_reference_is_same_parent_only(self):
        dep={'from':['Q2A'],'evidence':'Explain your proposed\nlayout.'}
        n=Node('Q2B','Q2',(0,200))
        prior={'parent':'Q2','children':[]}
        self.assertIs(prior_material(n,dep,{'Q2A':prior}),prior)
        self.assertIsNone(prior_material(n,dep,{'Q2A':dict(prior,parent='Q1')}))
        self.assertIsNone(prior_material(n,dict(dep,evidence='Hence find x.'),{'Q2A':prior}))

    def test_references_follow_printed_order(self):
        with fitz.open() as doc:
            p=page(doc)
            line(p,90,'(i) Draw a graph.')
            line(p,190,'(ii) Calculate the slope of the graph.')
            line(p,290,'(iii) Use your answer in part (i).')
            nodes={'Q1':Node('Q1',None,(0,40),(0,400),children=['Q1I','Q1II','Q1III'])}
            for k,y in [('Q1III',230),('Q1II',130),('Q1I',40)]:
                nodes[k]=Node(k,'Q1',(0,y),(0,y+90))
            deps=dependencies(nodes,inspect(doc))
            self.assertEqual(deps['Q1II']['from'],['Q1I'])
            self.assertEqual(deps['Q1III']['from'],['Q1I'])

    def test_period_is_not_automatically_a_reference(self):
        with fitz.open() as doc:
            p=page(doc)
            line(p,90,'(a) Describe sound.')
            line(p,190,'(b) Given f = 2 Hz, calculate the period of motion.')
            nodes={'Q1':Node('Q1',None,(0,40),(0,240),children=['Q1A','Q1B']),
                   'Q1A':Node('Q1A','Q1',(0,40),(0,120)),
                   'Q1B':Node('Q1B','Q1',(0,120),(0,240))}
            self.assertFalse(dependencies(nodes,inspect(doc)))

    def test_choice_separator_stays_in_parent(self):
        import subjects
        with fitz.open() as doc:
            p=page(doc)
            line(p,80,'(a) Describe.')
            p=page(doc)
            line(p,55,'Or',240)
            line(p,100,'(b) Explain.')
            pages=inspect(doc)
            node=Node('Q1',None,(0,40),(1,500))
            rows=subjects.part_rows(node,pages)
            spans=subjects.part_spans(node,pages,rows,False,doc)
            self.assertEqual(len(spans),2)
            self.assertLess(spans[0][1],(1,pages[1].rows[0].y))
            self.assertGreater(spans[1][0],(1,pages[1].rows[0].bottom))
            self.assertEqual(node.end,(1,500))
