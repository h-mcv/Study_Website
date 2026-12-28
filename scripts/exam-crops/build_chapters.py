"""Run with bank01 directory and questions-v1/index.json. Only IDs and labels leave the bank."""
import json
import re
import sys
from pathlib import Path

# Only refine tags already supported by the classifier. Prefer the actual
# prompt to shared passages and never classify from a model answer.
RULES = {
    'Algebra': {'Inequalities':r'inequal|[≤≥<>]', 'Quadratics':'quadratic|discriminant|x²', 'Simultaneous equations':'simultaneous|system of equations', 'Factorisation':'factoris|factoriz', 'Indices and powers':'indices|power of|exponent', 'Equations':'solve|equation', 'Simplifying expressions':'simpl|expand'},
    'Coordinate geometry': {'The circle':'circle|tangent', 'The line':'slope|line|perpendicular|parallel', 'Distance and midpoint':'distance|midpoint'},
    'Statistics': {'Sampling and surveys':'survey|sample|bias', 'Hypothesis testing':'hypothesis|significan|p.value', 'Confidence intervals':'confidence|margin of error', 'Centre and spread':'mean|median|deviation|quartile', 'Correlation':'correlation|scatter'},
    'Trigonometry': {'Sine and cosine rules':'sine rule|cosine rule|triangle', 'Identities':'identity|prove|show that', 'Radians':'radian|sector', 'Trigonometric equations':'solve'},
    'Probability': {'Conditional probability':'given that|conditional', 'Binomial distribution':'binomial|exactly', 'Normal distribution':'normal distribution', 'Sets and Venn diagrams':'venn|union|intersection'},
    'Sequences and series': {'Geometric sequences':'geometric|common ratio', 'Arithmetic sequences':'arithmetic|common difference', 'Summation':'sum of|series'},
    'Financial mathematics': {'Loans and repayments':'loan|mortgage|repay', 'Compound interest':'interest|savings', 'Depreciation':'depreciat'},
    'Functions': {'Graphs':'graph|sketch', 'Inverse functions':'inverse', 'Domain and range':'domain|range'},
    'Differentiation': {'Turning points':'maximum|minimum|turning|stationary', 'Tangents':'tangent|slope', 'First principles':'first principles'},
    'Integration': {'Area under a curve':'area|bounded', 'Definite integrals':'limit|definite'},
    'Mensuration': {'Volume':'volume|capacity', 'Surface area':'surface', 'Area and perimeter':'area|perimeter'},
    'Complex numbers': {'Polar form':'polar|modulus|argument', 'Argand diagrams':'argand', 'Roots':'roots|moivre'},
    'Mechanics': {'Momentum':'momentum|collision', 'Circular motion':'circular|centripetal', 'Forces and equilibrium':'force|moment of|newton|equilibrium', 'Work and energy':'energy|power|work done', 'Motion':'acceleration|speed|velocity|gravity'},
    'Electricity': {'Capacitance':'capac', 'Resistance and circuits':'resist|circuit|ohm', 'Current and voltage':'current|voltage|potential difference', 'Electrostatics':'charge|coulomb'},
    'Optics': {'Refraction':'refract|critical angle', 'Lenses':'lens', 'Reflection':'mirror|reflect'},
    'Waves': {'Sound':'sound|pitch|audible', 'Interference and diffraction':'interference|diffract|grating', 'Frequency and wavelength':'frequency|wavelength'},
    'Thermal physics': {'Specific heat capacity':'heat capacity', 'Latent heat':'latent', 'Temperature':'thermometer|temperature'},
    'Organic chemistry': {'Alcohols':'alcohol|ethanol', 'Hydrocarbons':'alkane|alkene|ethene|hydrocarbon', 'Organic acids':'carboxyl|ethanoic', 'Functional groups':'functional group|homologous'},
    'Atomic structure': {'Electronic structure':'electron|orbital', 'Spectra and flame tests':'spectr|flame', 'Isotopes':'isotope|mass number'},
    'Acids and bases': {'Titration':'titrat|burette|pipette', 'pH calculations':r'calculate.{0,30}ph\b', 'Indicators':'indicator'},
    'Genetics': {'DNA and RNA':r'\bdna|\brna|transcription', 'Inheritance':'cross|dominant|recessive|allele', 'Genetic engineering':'engineering|modification'},
    'Ecology': {'Food chains and webs':'food|trophic|producer', 'Field studies':'quadrat|transect|habitat', 'Conservation':'pollut|conservation'},
    'Cell biology': {'Cell division':'mitosis|meiosis|division', 'Microscopy':'microscop|magnification', 'Cell structure':'organelle|membrane|nucleus'},
    'Metabolism': {'Photosynthesis':'photosynth|chlorophyll', 'Respiration':'respir|glycolysis|ferment'},
    'Livestock': {'Breeding':'breed|genetic', 'Animal nutrition':'feed|diet|ration', 'Animal health':'disease|vaccin|parasite'},
    'Crop production': {'Grassland':'grass|silage|graz', 'Cereals':'wheat|barley|cereal', 'Crop protection':'pest|weed|herbicide'},
    'Macroeconomics': {'Inflation':'inflation|higher prices|price level', 'Employment':'employment', 'National income':'gdp|gnp|national income|growth'},
    'Markets': {'Elasticity':'elasticity', 'Supply and demand':'supply|demand|equilibrium'},
    'Public finance': {'Taxation':'tax', 'Government spending':'spending|expenditure', 'National debt':'debt|borrowing'},
    'Finance': {'Cash flow':'cash flow|cashflow', 'Accounts and ratios':'ratio|profit|balance sheet', 'Sources of finance':'loan|source|capital'},
    'Management': {'Leadership':'leader|motivat', 'Communication':'communicat', 'Planning':'plan|organis'},
    'Business environment': {'Inflation':'inflation', 'Stakeholders':'stakeholder|interest group', 'Consumer protection':'consumer'},
    'Materials': {'Metals and alloys':'steel|metal|alloy', 'Polymers':'polymer|plastic'},
    'Manufacturing': {'Welding':'weld', 'Machining':'lathe|turning|milling', 'Casting':'cast|mould'},
    'Poetry': {'Unseen poetry':'unseen', 'Poetic techniques':'imagery|image|language|technique', 'Poet and theme':'poet|theme'},
    'Comparative study': {'Cultural context':'cultural context', 'Theme or issue':'theme|issue', 'Literary genre':'literary genre', 'Vision and viewpoint':'vision|viewpoint'},
    'Composing': {'Short stories':'short story', 'Personal essays':'personal essay', 'Speeches':'speech|debate', 'Articles':'article'},
}
LANGUAGE = {'Letters and emails':'e-?mail|letter|courriel|brief an|lettre|litir|ríomhphost|correo', 'Diary entries':'diary|tagebuch|journal intime|dialann', 'Matching words and pictures':'match|pictures', 'Advertisements':'advert|publicité|anzeige|fógra', 'News and articles':'article|newspaper|zeitung|alt nuachtáin', 'Interviews':'interview|entrevista|agallamh', 'Grammar':'grammar|verb|adjective|gramadach', 'Opinions':'opinion|your views|meinung|do thuairim', 'Stories':'story|scéal|récit', 'Notes and messages':'message|write a note'}
ENGLISH = {'Drama':'shakespeare|drama|playwright', 'Film studies':'film|cinema', 'Poetry':'poetry|poem', 'Visual literacy':'visual|photograph|poster', 'Fiction':'character|setting|story|novel', 'Writing':'writ|creat|imagin', 'Language analysis':'language|analys'}
HISTORY = {'The Great Famine':'famine', 'Home Rule':'home rule', 'The Easter Rising':'1916|easter rising', 'The Anglo-Irish Treaty':'treaty', 'The Civil War':'civil war', 'Civil rights':'civil rights|montgomery', 'The Cold War':'cold war|berlin|cuba', 'Vietnam':'vietnam', 'The Second World War':'second world war|world war ii', 'Nazi Germany':'hitler|nazi', 'The Soviet Union':'stalin|soviet', 'Decolonisation':'independence|decolonis', 'Migration':'emigra|immigra'}

CORRECTIONS = Path(__file__).with_name('topic-corrections.json')

def match(rules, text):
    return next((name for name, pattern in rules.items() if re.search(pattern, text, re.I)), '')

def classify(row, scope):
    tags = {}
    subject = row['subject']
    for original in row['topics']:
        chapter = original.replace('‐', '-').replace('and the world,', 'and the World,')
        prompt = scope['questionText']
        if subject == 'english' and chapter.startswith('Section '):
            chapter = match(ENGLISH, chapter) or match(ENGLISH, prompt) or 'Reading comprehension'
        if subject in ('irish','german','italian','french','spanish'):
            rules = LANGUAGE
        elif subject == 'history':
            rules = HISTORY
        else:
            rules = RULES.get(chapter, {})
        detail = match(rules, prompt) or match(rules, scope.get('contextText') or '')
        tags[chapter] = detail
    return tags

def main(root, index):
    scopes = {}
    for pair in json.loads((root/'inventory.json').read_text()):
        if pair.get('reason') or pair.get('duplicate'):
            continue
        report = root/'pairs'/pair['key']/'report.json'
        if report.exists():
            for scope in json.loads(report.read_text())['scopes']:
                scopes[pair['paper'],scope['key']] = scope
    result = {}
    for row in json.loads(index.read_text()):
        result[row['id']] = classify(row, scopes[row['paper'],row['key']])
    # Labels checked by hand against the question itself replace the keyword guess.
    result.update((key, value) for key, value in json.loads(CORRECTIONS.read_text()).items() if key in result)
    out = Path(__file__).resolve().parents[2]/'preview/src/features/papers/chapters.json'
    out.write_text(json.dumps(result, ensure_ascii=False, indent=1)+'\n')
    print(len(result), 'questions,', sum(any(t.values()) for t in result.values()), 'with subtopics')

if __name__ == '__main__':
    main(*map(Path,sys.argv[1:]))
