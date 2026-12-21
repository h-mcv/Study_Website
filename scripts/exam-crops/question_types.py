"""Candidate response formats from the question itself, including a trailing shared command."""
import re
from topics import normalize

PATTERNS = {
    'Calculation': r'determine (?:from the diagram )?the (?:ratio|ultimate tensile strength)|calculate|compute|evaluate numerically|work out|find the (?:value|magnitude|speed|mass|probability|length)|determine the (?:value|magnitude|speed|mass|probability|length)',
    'Graph': r'plot|(?:draw|sketch|construct) (?:a |the )?(?:\w+ ){0,3}(?:graph|curve|histogram)',
    'Diagram': r'draft and label|(?:draw|sketch)(?! (?:a |the )?(?:\w+ ){0,3}(?:graph|curve|histogram))|(?:label|complete) (?:the |a )?diagram|with the aid of (?:a |the )?(?:\w+ ){0,3}diagram',
    'Definition': r'define|what is meant by|explain (?:the |each )?(?:economic |underlined )?terms?',
    'Explanation': r'explain(?! (?:the |each )?(?:economic |underlined )?terms?)|describe|outline|why|give (?:a|one|two|three) reasons?|account for',
    'Short answer': r'what do the following letters stand for|(?<!the )(?<!a )name|(?<!the )(?<!steady )state(?! of)|(?<!a )list|identify|give (?:an?|one|two|three) examples?|what is (?!meant by)',
    'Discussion': r'discuss|justify|critically evaluate|assess|compare|distinguish|do you agree',
    'Proof or derivation': r'prove|derive|show that',
    'Completion': r'fill in|complete (?:the |each )?(?:following |missing )?(?:table|sentences?|statements?|blanks?|spaces?)',
    'Matching': r'match (?:the |each )?(?:two lists|items?|columns?|following)',
    'Selection': r'tick|circle (?:the|one)|choose (?:the|one)|true or false|select (?:the|one)',
}
RULES = {label: re.compile(rf'\b(?:{pattern})\b', re.I) for label, pattern in PATTERNS.items()}


def response_types(prompt, context=""):
    text = normalize(prompt)
    hits = {label: match[0] for label, rule in RULES.items() if (match := rule.search(text))}

    # A standalone command immediately before an enumerated noun phrase
    # applies to each item. Never scan earlier sibling instructions.
    if not hits and re.match(r"^\([a-zivx]+\) (?:the |a |an )", text, re.I):
        command = re.search(r"\b(calculate|determine|name|list)[:.]?$", normalize(context), re.I)
        if command:
            label = 'Calculation' if command[1].lower() in ('calculate','determine') else 'Short answer'
            hits[label] = command[1]
    return hits


def estimate_difficulty(scope):
    """Uncalibrated task-demand estimate. Never treat this as student performance."""
    tasks=set(scope.get('questionTypeEvidence',{}))
    words=len(normalize(scope['questionText']).split())
    if scope['children']:
        return {'level':'Unrated','reason':'Group contains separately graded parts'}
    if not tasks or any('cut:' in f or 'unmatched' in f for f in scope['flags']):
        return {'level':'Unrated','reason':'Missing task cues or uncertain crop'}
    if scope.get('externalDependencies'):
        return {'level':'Unrated','reason':'Requires an earlier result'}
    if any(f.startswith('alternative-options') for f in scope['flags']):
        return {'level':'Unrated','reason':'Choice between different tasks'}
    if 'Proof or derivation' in tasks:
        return {'level':'Hard','reason':'Proof or derivation requested'}
    if 'Calculation' in tasks and tasks.intersection({'Discussion','Graph'}):
        return {'level':'Hard','reason':'Calculation with graph or justification'}
    if tasks <= {'Short answer','Definition','Selection','Matching'} and words<=25:
        return {'level':'Easy','reason':'Brief recall or selection prompt'}
    if tasks.intersection({'Explanation','Calculation','Graph','Diagram','Discussion'}):
        return {'level':'Medium','reason':'Applied or explanatory task'}
    return {'level':'Unrated','reason':'Insufficient evidence for a single level'}
