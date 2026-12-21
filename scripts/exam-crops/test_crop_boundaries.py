import unittest
import fitz
from blind_pilot import boundary_warnings, exclude_figure, inspect, join_image_tiles
from crop_export import compose_context
from question_types import estimate_difficulty
from test_blind_pilot import page, line


class BoundaryTests(unittest.TestCase):
    def test_adjacent_image_tiles(self):
        tiles=[fitz.Rect(310, y, 500, y+80) for y in (70,150,230,340)]
        self.assertEqual(join_image_tiles(tiles[::-1]),[fitz.Rect(310,70,500,310), tiles[-1]])
        self.assertEqual(len(join_image_tiles([tiles[0],fitz.Rect(320,150,500,230)])),2)

    def test_preserve_full_width_intro(self):
        regions=[{'page':1,'rect':[0,10,100,90]}]
        figure={'page':1,'rect':[65,20,100,70]}
        self.assertEqual([r['rect'] for r in exclude_figure(regions,figure)],
                         [[0,10,100,20],[0,20,65,70],[0,70,100,90]])

    def test_blank_font_margin_vs_visible_cut(self):
        with fitz.open() as doc:
            p=page(doc)
            line(p,100,'MMMM',size=20)
            pages=inspect(doc)
            def warnings(y,render):
                region={'page':1,'rect':[0,0,100,100*y/p.rect.height]}
                return boundary_warnings(pages,[region],doc if render else None)
            self.assertTrue(warnings(103,False))
            self.assertFalse(warnings(103,True))
            self.assertTrue(warnings(92,True))

    def test_keep_column_tail_with_prompt(self):
        with fitz.open() as doc:
            for width,height in [(150,100),(180,3),(300,90)]:
                p=doc.new_page(width=width,height=height)
                p.draw_line((0,1),(50,1))
            for limit,count in [(250,1),(180,2)]:
                output,layout=compose_context(doc,1,limit,join_tail=True)
                with output:
                    self.assertEqual(len(output),count)
                    self.assertEqual([r['role'] for r in layout],['context','question','question'])
                    if count==1:
                        self.assertEqual(layout[1]['rectPt'][3],layout[2]['rectPt'][1])

    def test_difficulty_abstains_for_groups_and_cuts(self):
        item=dict(children=[],flags=[],questionText='Define force.',questionTypeEvidence={'Definition':'Define'})
        self.assertEqual(estimate_difficulty(item)['level'],'Easy')
        for change in [dict(children=['Q1A']),dict(flags=['paper:possible-text-cut:page-2']),
                       dict(externalDependencies=['Q1']),dict(questionTypeEvidence={})]:
            self.assertEqual(estimate_difficulty({**item,**change})['level'],'Unrated')
