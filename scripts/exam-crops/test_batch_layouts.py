"""Synthetic regressions for paired section boundaries and marking scales."""
import unittest
import fitz

from blind_pilot import Node, context_for, inspect, printed_scales, text_for, uniform_panel_gap
from language_layouts import expand_sections
from test_blind_pilot import page, line


class PairedSections(unittest.TestCase):
    def group(self, labels):
        with fitz.open() as doc:
            p=page(doc)
            line(p,95,'Shared passage for both tasks.')
            for i,label in enumerate(labels):
                line(p,150+80*i,'QUESTION '+label+' - 40 marks')
                line(p,175+80*i,'Prompt '+label)
            return inspect(doc),{'Q1':Node('Q1',None,(0,65),(0,600))}

    def test_sibling_context(self):
        pp,qn=self.group('AB')
        sp,sn=self.group('AB')
        expand_sections(pp,sp,qn,sn,'english',False,Node)
        self.assertEqual(qn['Q1'].children,['Q1A','Q1B'])
        shared=text_for(pp,context_for(qn,'Q1B',pp))
        self.assertIn('Shared passage',shared)
        self.assertNotIn('Prompt A',shared)

    def test_incomplete_or_reordered_scheme_preserves_whole(self):
        for labels in ('A','BA','ABB'):
            pp,qn=self.group('AB')
            sp,sn=self.group(labels)
            expand_sections(pp,sp,qn,sn,'english',False,Node)
            self.assertFalse(qn['Q1'].children or sn['Q1'].children)

    def test_alternative_progressions(self):
        scale='Scale 10D (0, 3, 5, 10)'
        self.assertEqual(printed_scales(scale+'\nOr\n'+scale),['10D'])
        self.assertEqual(printed_scales(scale+'\n'+scale),['10D','10D'])
        self.assertEqual(printed_scales(scale+'\nOr\nScale 10D (0, 4, 6, 10)'),['10D','10D'])

    def test_panel_with_crossing_ink(self):
        with fitz.open() as doc:
            p=page(doc)
            p.draw_rect((60,100,540,450),fill=(1,.92,.95))
            gap=fitz.Rect(50,149,550,151)
            self.assertTrue(uniform_panel_gap(p,gap))
            p.draw_line((270,125),(270,200))
            self.assertFalse(uniform_panel_gap(p,gap))

    def test_grid_rules_and_crossing_text(self):
        from blind_pilot import table_gap
        from types import SimpleNamespace
        row=b'\xff'*200+b'\x00'*2+b'\xff'*198
        rule=b'\x00'*400
        sample=SimpleNamespace(width=400,height=3,samples=row+rule+row)
        self.assertTrue(table_gap(sample))
        sample.samples=row+rule+b'\x00'+row[1:]
        self.assertFalse(table_gap(sample))

    def test_candidate_export_filters(self):
        from export_topics import eligible
        scope=dict(children=[],flags=[],externalDependencies=[],markingUnitMembers=['Q1'],
                   schemeMatch='exact-label-candidate',schemeFile='scheme.pdf',topicCandidates=['Reading'])
        self.assertTrue(eligible(scope))
        for field in ('flags','children','externalDependencies','includedQuestionKeys'):
            self.assertFalse(eligible(dict(scope,**{field:['dependency']})))
        self.assertFalse(eligible(dict(scope,markingUnitMembers=['Q1','Q2'])))
