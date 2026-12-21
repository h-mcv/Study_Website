"""Synthetic regressions for subject identity, part matching and section limits."""
import tempfile
import unittest
from pathlib import Path

import fitz
from blind_pilot import run
from test_blind_pilot import page, line


def source(path, subject, scheme=False, numbers=(1,2), letters='ab', year=2025):
    with fitz.open() as doc:
        cover=page(doc)
        line(cover,70,f'Leaving Certificate Examination, {year}')
        line(cover,120,subject)
        line(cover,160,'Higher Level')
        if scheme:
            line(cover,200,'Marking Scheme')
        for n in numbers:
            p=page(doc)
            line(p,65,f'{n}.',28)
            line(p,65,'Part introduction',60)
            for i,letter in enumerate(letters):
                line(p,120+i*80,f'({letter}) '+('Official solution' if scheme else 'Find the velocity.'))
        line(page(doc),80,'Acknowledgements')
        doc.save(path)
    return path


class Subjects(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        self.paper=source(self.root/'paper.pdf','Physics')
        self.out=self.root/'review'

    def extract(self, subject='Physics', **options):
        scheme=source(self.root/'scheme.pdf',subject,True,**options)
        return run(self.paper,scheme,self.out,120)

    def test_paired_parts_preserve_intro(self):
        result=self.extract()
        scopes={s['key']:s for s in result['scopes']}
        self.assertEqual(len(scopes),6)
        self.assertIn('Part introduction',scopes['Q1B']['contextText'])
        self.assertNotIn('(a)',scopes['Q1B']['schemeText'])
        self.assertNotIn('Acknowledgements',scopes['Q2']['questionText'])
        self.assertNotIn('Official solution',scopes['Q1B']['questionText'])

    def test_alternatives_stay_whole(self):
        self.assertEqual(self.extract(letters='abb')['summary']['questionPDFs'],2)

    def test_different_subject(self):
        with self.assertRaisesRegex(ValueError,'subjects differ'):
            self.extract('Chemistry')
        self.assertFalse(self.out.exists())

    def test_different_year(self):
        with self.assertRaisesRegex(ValueError,'year or level'):
            self.extract(year=2024)
        self.assertFalse(self.out.exists())

    def test_numbering_gap(self):
        with self.assertRaisesRegex(ValueError,'Numbering gap'):
            self.extract(numbers=(1,3))
        self.assertFalse(self.out.exists())

    def test_lettered_alternatives_inside_roman_prompt(self):
        from blind_pilot import Node, inspect
        from subjects import part_rows
        with fitz.open() as doc:
            p=page(doc)
            line(p,65,'1. (i) Find the speed.')
            line(p,120,'(ii) Work out')
            line(p,150,'(a) the velocity')
            line(p,200,'(b) the acceleration')
            line(p,250,'(iii) Verify the result.')
            self.assertEqual(part_rows(Node('Q1',None,(0,0),(0,300)),inspect(doc)),[])

    def test_oxidation_state_is_not_a_roman_prompt(self):
        from blind_pilot import Node, inspect
        from subjects import part_rows
        with fitz.open() as doc:
            p=page(doc)
            line(p,65,'1. A solution of iron(II) was prepared.')
            line(p,150,'(a) (i) Name the reagent.')
            line(p,200,'(b) Calculate the mass.')
            self.assertEqual(len(part_rows(Node('Q1',None,(0,0),(0,300)),inspect(doc))),2)
