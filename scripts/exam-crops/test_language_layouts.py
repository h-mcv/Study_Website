import unittest
from types import SimpleNamespace
import fitz
from blind_pilot import Node,inspect
from language_layouts import paired,cover_years
from test_blind_pilot import line,page
from topics import scope_topics


class LanguageTests(unittest.TestCase):
    def test_dates(self):
        for heading in ('Junior Cycle Final Examination 2025','An tSraith Shóisearach, 2025',
                        'Scrúdú na hArdteistiméireachta, 2025','An Ardteistiméireacht 2025'):
            self.assertEqual(cover_years(SimpleNamespace(text=heading+'\nExample date 2005')),{'2025'})
        self.assertEqual(cover_years(SimpleNamespace(text='2024J010C1EL Junior Cycle 2025')),{'2024','2025'})

    def test_footer_reference(self):
        with fitz.open() as doc:
            p=page(doc)
            line(p,745,'Refer to the poems on your Leaving Certificate English course.')
            self.assertIn('poems',inspect(doc)[0].text)

    def test_language_split_and_transcript(self):
        def source(scheme,skip=False):
            with fitz.open() as doc:
                for _ in range(3):
                    page(doc)
                for j,heading in enumerate(['Section A Listening','Section B Reading','Section C Writing']):
                    p=page(doc)
                    line(p,75,heading)
                    line(p,110,f'Question {j*2+1}')
                    if not (skip and j==1):
                        line(p,300,f'Question {j*2+2}')
                if scheme:
                    line(page(doc),60,'Frage 1 Dialog A')
                return inspect(doc)
        q,s=paired(source(False),source(True,True),'german',True,Node)
        self.assertEqual(list(q),['Q1A','Q1B','Q2','Q3A','Q3B'])
        self.assertIn('requires-listening-audio',q['Q1A'].flags)
        self.assertIn('intact-language-section',q['Q2'].flags)
        self.assertEqual(s['Q3B'].end[0],5)

    def test_topic_refresh_keeps_parent_section(self):
        evidence={'Listening':dict(source='section',phrase='Listening')}
        self.assertEqual(scope_topics('french',dict(topicEvidence=evidence,
                         topicCandidates=['Listening'],questionText='Question 4',contextText='')),evidence)

    def test_scanned_strip_preserves_text(self):
        from blind_pilot import blank_header_strip
        with fitz.open() as doc:
            p=page(doc)
            rect=fitz.Rect(50,50,550,74)
            self.assertTrue(blank_header_strip(p,rect))
            line(p,65,'Question 5')
            self.assertFalse(blank_header_strip(p,rect))
