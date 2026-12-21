"""Subject-specific candidate labels based solely on visible paper wording."""
import re
import unicodedata
from functools import lru_cache

from subjects import TOPICS

VERSION='0.9.7'

EXTRA = {
    'computer science': {
        'Programming':r'python|function call|loop|source code|syntax error|variable|pseudocode',
        'Algorithms':r'algorithm|sorting|binary search|linear search',
        'Data representation':r'binary|hexadecimal|ASCII|bits|bytes',
        'Computer systems':r'CPU|embedded system|processor|RAM|logic gate',
        'Networks':r'network|router|IP address|internet',
        'Society and ethics':r'privacy|ethical|artificial intelligence|social media'},
    'history': {'Historical evidence':r'primary source|secondary source|archaeologists?',
                'Modern Ireland':r'easter rising|civil war in ireland|northern ireland|home rule|war of independence',
                'World wars':r'world war|holocaust|nazi germany',
                'Medieval history':r'medieval|middle ages|feudal'},
    'mathematics': {'Algebra':r'equation|solve for|factorise|simplify|algebraic',
                    'Geometry':r'triangle|circle|angle|perimeter|volume|area|symmetry',
                    'Probability':r'probability|at random',
                    'Statistics':r'mean|median|frequency|pie chart|bar chart',
                    'Financial mathematics':r'interest rate|VAT|discount|profit|tax',
                    'Sequences':r'sequence|pattern|nth term',
                    'Coordinate geometry':r'slope|coordinates|midpoint'},
    'religious education': {'World religions':r'world religions?|islam|judaism|christianity|buddhism|hinduism',
                            'Ethics':r'ethics|moral decision|morality',
                            'Worship':r'prayer|worship|pilgrimage'},
    'english': {'Comprehending':r'^TEXT [123](?= -)', 'Composing':r'SECTION II -?\s*COMPOSING'},
    'accounting': {
        'Final accounts':r'final accounts|published accounts',
        'Control accounts':r'control accounts?',
        'Fixed assets':r'revaluation of fixed assets|depreciation of fixed assets',
        'Financial analysis':r'interpretation of accounts|quick ratio',
        'Incomplete records':r'incomplete records',
        'Tabular statements':r'tabular statements?',
        'Costing':r'marginal costing|absorption costing|job costing',
        'Budgeting':r'budgeting|cash budget',
        'Specialised accounts':r'service firm|farm accounts|club accounts'},
    'geography': {
        'Map and photograph skills':r'ordnance survey|aerial photograph|map skills',
        'Physical geography':r'faulting|rocks|glaciation|karst|physical processes|mass movement|structure of the earth',
        'Regional geography':r'concept of a region',
        'Weather and climate':r'weather|climate|isobars',
        'Graph interpretation':r'graphical interpretation'},
    'home economics': {
        'Nutrition':r'protein|lipids?|vitamins?|minerals?|carbohydrates?|metabolic rate|calcium|iron',
        'Food safety':r'food poisoning|food safety|cross-contamination',
        'Household finance':r'pensions?|budgeting|mortgage|credit union',
        'Housing':r'housing|rented accommodation',
        'Consumer studies':r'consumer rights|consumer protection|appliances?' },
    'biology': {
        'Food and biomolecules':r'reducing sugar|lipids?|phospholipids?|carbohydrates?|proteins?|vitamins?|amino acids?|trace elements?|fat[- ]soluble|fats and oils',
        'Scientific method':r'scientific investigations?|variable from the investigation|controls? (?:are|is) often used|publish the results|scientific method|hypothes[ie]s|control experiment|independent variable|dependent variable|experimental error',
        'Breathing system':r'breathing system|trachea|epiglottis|diaphragm muscle|inhalation',
        'Digestion':r'alimentary canal|digestive system|intestines?|pancreas|digestion|peristalsis|villus|villi',
        'Plant transport':r'xylem|phloem|root hairs?|root of a plant|transpiration|stomata',
        'Plant structure':r'cotyledons?|monocotyledonous|dicotyledonous',
        'Human reproduction':r'contraception|female reproductive system|oestrogen|menstrual|human embryo|infertility',
        'Plant responses':r'growth regulators?|IAA|(?:photo|geo|hydro)?tropisms?|auxins?',
        'Plant reproduction':r'seeds?|embryo sac|dormancy|pollination|pollen|carpel|germination',
        'Genetics':r'mutations?|haploid|diploid|genotype|phenotype|dominant allele|heredity',
        'Ecology':r'conservation practice|edaphic factors?|omnivores?|contest competition|nitrogen fixation|predator|prey|nitrogen cycle|pollutants?|pollution|ecological|biosphere|niche|food web|habitats?|community of organisms',
        'Microbiology':r'yeasts?|rhizopus|fungi|bacteria|microorganisms?|sterility|aseptic',
        'Cell biology':r'osmosis|diffusion|mitochondri(?:a|on)|cytoplasm|plasmolysis|chloroplasts?',
        'Metabolism':r'acetyl co\.? ?a|anabolic|catabolic|metaboli(?:c|sm)|respiration|ATP|photosynthesis|glycolysis',
        'Immunity':r'lymphocytes?|antibodies|antigens?|immunity',
        'Nervous system':r'sense organs?|nervous system|neurons?|neurones?|synapse|reflex arc|CNS',
        'Circulation':r'circulatory system|ventricles?|blood vessels?|systole|diastole|arteries|aorta',
        'Homeostasis':r'homeostasis|ectotherm|endotherm|kidneys?|nephrons?|excretion|thermoregulation',
        'Endocrine system':r'endocrine|insulin|hormones?|pituitary',
        'Skeleton and movement':r'ligaments?|tendons?|skeletal|carpal|joints?',
    },
    'physics': {
        'Mechanics':r'friction|falls for|pile driver|maximum height reached|forces|equilibrium of|weight|moments?|projectiles?|kinetic energy|potential energy|newton|hooke|simple harmonic|oscillat\w+|springs?|centripetal|gravitational',
        'Electricity':r'magnets?|magnetic field|electricity|electrical power|electric kettle|capacitors?|capacitance|coulomb|p-n junction|total charge|electric fields?|electric charge|charge stored|capacitors?|resistors?|potential difference|semiconductor|alternating current|diodes?|a\.c\. generator',
        'Optics':r'light can be dispersed|critical angle|interference pattern|young.s slits|colours of light|reflection of light|snell|refractive|angle of incidence|optical fibres?|total internal reflection|lenses|mirrors?',
        'Waves':r'wave\w*|resonance|diffraction|harmonics?|doppler|amplitude',
        'Thermal physics':r'thermometric|thermocouples?|absolute zero|calorimeter|joulemeter|latent heat|thermal|specific heat capacity|celsius|melt the ice',
        'Particle physics':r'neutrinos?|anti-?particles?|positrons?|leptons?|baryons?',
        'Modern physics':r'photoelectric|photons?|planck|work function|electrons?|x[- ]rays?',
        'Nuclear physics':r'radioisotopes?|half[- ]lives|radioactiv\w*|nuclear|isotopes?|half[- ]life|protons?|neutrons?|nuclear equation|beta decay|alpha decay|alpha particles?|fission|fusion|cockcroft|quarks?',
        'Electromagnetism':r'moving[- ]coil galvanometer|induction motor|d.c. motor|magnetic|electromagnetic induction|faraday|lenz|transformers?|solenoids?',
        'Density and pressure':r'boyle.s law|hydrometers?|density|pressure|buoyancy|archimedes',
    },
    'chemistry': {
        'Organic chemistry':r'soap|homologous series|elimination reaction|C2H5OH|ethyne|structural isomers?|pentane|ethan(?:al|ol|e)|ethene|alkenes?|alkynes?|hydrocarbons?|aldehydes?|ketones?|clove oil|eugenol|esterification|benzene|functional group',
        'Rates of reaction':r'reaction rate|rate of (?:a |the )?(?:reaction|production|decomposition)|catalysts?|catalysis|activation energy|collision theory',
        'Atomic structure':r'flame test|emission spectr(?:a|um)|atomic|periodic table|ionisation|ionisation energy|electronic configuration|protons?|neutrons?',
        'Bonding':r'electronegativity|covalent|ionic bond|polar bond|intermolecular|molecular shape|polar molecule|dipole moment|hydrogen bonding|non-polar solvent|shape of the [a-z0-9]+ molecule',
        'Acids and bases':r'brønsted|endpoint|acts as a base|conjugate pair|conjugate base|ionic product of water|alkaline|neutralisation|hydroxide ions?',
        'Equilibrium':r'reversible reaction|le ch[aâ]telier',
        'Radioactivity':r'radium|radioisotopes?|alpha particles?|radioactiv\w*|radioactive decay',
        'Gas laws':r'ideal gas(?:es)?|real gases|gaseous compound|gas laws?',
        'Fuels':r'fuels?|combustion|octane number',
        'Analytical chemistry':r'colorimet(?:er|ric)|colourimet(?:er|ric)|chemical test for',
        'Water chemistry':r'swimming pool water|free chlorine|dissolved solids|suspended solids|water hardness|hard water|water treatment|water quality|water pollution|dissolved oxygen|sewage|BOD|chlorination|flocculation',
        'Thermochemistry':r'enthalp\w+|heat change|heat of (?:solution|formation|reaction|combustion)|exothermic|endothermic|hess',
        'Redox':r'reducing agent|oxidis\w+|oxidation|redox|application of an electric current|electrolysis|electrolytic|cathode|anode',
        'Chemical formulas and equations':r'balance the (?:following )?chemical equation|chemical formula|balanced (?:chemical )?equation',
        'Metals':r'physical properties of metals|reactivity series',
        'Stoichiometry':r'percentage of \w+ by mass|moles?|molar masses|molar mass|standard solution|molarity|limiting reagent|percentage yield|avogadro',
        'Environmental chemistry':r'ozone layer|nitrogen cycle|greenhouse gases|acid rain|atmospheric pollution',
    },
    'economics': {
        'Consumer behaviour':r'(?:total|marginal) utility|equi-marginal principle',
        'Agricultural economics':r'farmers?|farming|cattle input costs|national herd|milk production|agricultural industry',
        'Tourism':r'tourism numbers|tourist arrivals',
        'Competitiveness':r'competitiveness of firms|international competitiveness',
        'European integration':r'EU.s largest|net beneficiaries|join the EU|membership of the EU|European integration',
        'Health economics':r'obesity|GPs? / doctors|patient lists|healthcare provision',
        'Labour market':r'gig economy|labour market|freelance work',
        'Theory of the firm':r'profit maximisation|objectives of (?:a |the )?firm',
        'Enterprise policy':r'number of closures|business supports?|enterprise grants?',
        'Markets':r'(?:small and )?medium-sized retailers|shortage|herfindahl|market shares|price (?:floor|ceiling|discrimination)|market (?:share|structure|power)|monopolistic|oligopol\w+|perfect competition|cartel|minimum wage',
        'Costs and production':r'(?:variable|fixed|marginal|average|production|total) costs?|cost curve|(?:dis)?economies of scale|diminishing (?:marginal )?returns',
        'Economic concepts':r'specialisation of labour|production possibilit(?:y|ies)|cost[- ]benefit analysis|mixed econom(?:y|ic)|opportunity cost|scarcity|positive economic|normative economic|factors of production|entrepreneurship',
        'Market failure':r'private (?:cost|benefit)s?|environmental groups|social (?:cost|benefit)s?|externalit(?:y|ies)|market failure|merit goods?',
        'Sustainability':r'circular economy|food waste|deposit return scheme|low carbon economy|social sustainability|environmental sustainability|sustainable development|carbon emissions|climate change|carbon tax',
        'Public finance':r'excise dut(?:y|ies)|electricity credit|subsid(?:y|ies)|capital expenditure|public infrastructure|government expenditure|taxes|government debt|budget (?:surplus|deficit)|public expenditure|fiscal policy|exchequer|public spending',
        'Macroeconomics':r'prices of consumer goods|rising food prices|hidden economy|ageing population|circular flow of income|multiplier|recession|national accounts|national income|net factor income|GNI|disposable income|consumption expenditure|marginal propensity|employment|labour force',
        'Money and banking':r'central bank|ECB|interest rates?|monetary policy|commercial banks?|access to cash|cashless|money supply',
        'International trade':r'balance of payments|current account|globalisation|imported|exported|tariffs?|multinational\w*|foreign direct investment|foreign tourists',
        'Development economics':r'less developed countries|LDCs?|debt servicing|development aid|economic development|foreign aid|poverty',
        'Digital economy':r'e[- ]commerce|online (?:shopping|retail|purchases)|bought online|digital economy',
        'Housing':r'housing|homelessness|emergency accommodation|rental market',
    },
    'engineering': {
        'Marine engineering':r'container ships?|shipping containers?|ballast water|propellers?|TEU',
        'Manufacturing':r'surface grinding|blow moulding|injection moulding|acetylene gas',
        'Energy technology':r'hydrogen production|fossil fuels|fuel cells?',
        'Digital technology':r'industry 4\.0|artificial intelligence|smart manufacturing|(?:extended|virtual|augmented|mixed) reality|automation|robotics|3D (?:body )?scanning|3D printing|CAD|CAM',
        'Materials testing':r'tensile|non[- ]destructive|NDT|hardness test|impact test|strain|yield stress',
        'Materials':r'bioplastics?|plastic products?|bronze|iron[- ]carbon|phase diagram|body centred|face centred|crystal lattice|elastomers?|polyurethane|eutect\w+|austenite|ferrite|annealing|heat treatment|surface hardening|induction hardening|flame hardening',
        'Mechanisms':r'gears?|hydraulics?|hydraulic|pneumatic|linkage|lifting platform|bearings?|pulley|ratchet',
    },
    'agricultural science': {
        'Livestock':r'bovine|zoonosis|breeds?|bulls?|genotyping|genotype|breeds? of animals|calf|colostrum|avian flu|poultry|dairy|milk yield|food conversion|monogastric|rumen|scanning female animals|animal health|digestive system',
        'Farm machinery':r'farm machinery|farm equipment',
        'Soil science':r'slurry|nitrates?|soil fertility|nutrient management',
        'Sustainable agriculture':r'peat bogs?|emissions|sustainable|sustainability|integrated management system|biodiversity|organic farming',
        'Scientific method':r'independent variable|dependent variable|qualitative|quantitative|control experiment',
        'Crop production':r'plant lifecycles?|common plants|dry matter production|botanical composition|multi-species|swards?|pest control|pesticides?|weed control|herbicide|germination',
    },
    'construction studies': {
        'Site safety':r'safe working|safety on site|personal protective equipment',
        'Traditional construction':r'vernacular|conservation|traditional buildings',
        'Building services':r'wiring|wastewater|sewage|plumbing|drainage|ventilation|heating system',
        'Design':r'air leakage|airtight|entry of light|daylight|universal design|orientation|natural light',
    },
}

EXTRA['business']={
    'Ownership and growth':r'indigenous (?:firm|business)|partnership|co-operative|franchise|merger|takeover|privatisation|inorganic growth|limited company',
    'International business':r'protectionism|protectionist|invisible exports?|global business(?:es)?|import substitution|balance of payments|embargo|quota|european parliament|international trade|european union|WTO',
    'Operations':r'mass production|batch production|quality control|total quality management',
    'Business environment':r'inflation|ethical business|corporate social responsibility',
    'Stakeholders':r'interest groups?|stakeholders?',
    'Business terminology':r'list of business terms|what do the following letters stand for',
    'Marketing':r'product life cycle|marketing|brands?|advertising|consumers?|promotion|pricing|public relations',
    'Management':r'organisational structure|management|manager|leadership|delegation|matrix organisation|team structure|meetings?|communication|teamwork|team development|mcgregor',
    'Enterprise':r'entrepreneurs?|enterprise|business plan|innovation|community development|set up in a local community',
    'Finance':r'bad debts?|liquidity|cash flow|profit|capital|gearing|debt/equity|investment|loan|tax|balance sheet|insurance',
    'Data protection':r'GDPR|data protection|data subject',
    'Human resources':r'minimum wage|employees?|recruitment|trade union|industrial relations|dismissal|joint labour committee',
}
EXTRA['applied mathematics']={
    'Mechanics':r'velocity|acceleration|gravity|forces?|momentum|impulse|collisions?|projectiles?|particles?|friction|motion|collides|speed|elastic constant|work done',
    'Networks':r'networks?|vertices|spanning tree|critical path|dijkstra|kruskal',
    'Dynamic programming':r'optimal strategy|stage and state|bellman',
    'Matrices':r'matrix|matrices|determinant',
    'Difference equations':r'recurrence|difference equation',
    'Differential equations':r'differential equation|rate of change',
}


def normalize(text):
    text=unicodedata.normalize('NFKC',text).translate(str.maketrans({
        'Ɵ':'ti','Ʃ':'tt','Ō':'ft','–':'-','‑':'-','‐':'-','’':"'",'\u00ad':''}))
    return re.sub(r'\s+',' ',text).strip()


@lru_cache(maxsize=32)
def rules(subject):
    if subject=='science':
        return {key:value for name in ('biology','chemistry','physics')
                for key,value in rules(name).items()}
    if subject=='business studies':
        return rules('business')
    merged=dict(TOPICS.get(subject,{}))
    for label,pattern in EXTRA.get(subject,{}).items():
        new=rf'\b(?:{pattern})\b'
        merged[label]=merged[label]+'|'+new if label in merged else new
    return {label:re.compile(rx,re.I) for label,rx in merged.items()}


def classify(subject, prompt, context):
    """No marking notes, other siblings, year or question number are inputs."""
    evidence={}
    for source,text in [('prompt',prompt),('context',context)]:
        clean=normalize(text)
        for label,pattern in rules(subject).items():
            if label not in evidence and (hit:=pattern.search(clean)):
                evidence[label]={'source':source,'phrase':hit[0]}
    # A new subpart may change topic entirely. Prefer its own wording in
    # economics, where shared charts often belong to earlier subparts.
    if subject=='economics':
        direct={k:v for k,v in evidence.items() if v['source']=='prompt'}
        if direct:
            return direct
        if 'Health economics' in evidence and re.search(r'\bpatients?\b',prompt,re.I):
            return {'Health economics':evidence['Health economics']}
    if subject=='biology' and evidence.get('Scientific method',{}).get('source')=='prompt':
        return {k:v for k,v in evidence.items() if v['source']=='prompt'}
    if subject=='chemistry':
        if 'Rates of reaction' in evidence and evidence.get('Chemical formulas and equations',{}).get('source')=='context':
            evidence.pop('Chemical formulas and equations')
        if re.search(r'half[- ]equation',normalize(prompt),re.I) and 'Redox' in evidence:
            return {'Redox':evidence['Redox']}
    if subject=='physics' and 'Nuclear physics' in evidence:
        if evidence.get('Thermal physics',{}).get('source')=='prompt' and evidence['Nuclear physics']['source']=='context':
            evidence.pop('Nuclear physics')
        if evidence.get('Particle physics',{}).get('source')=='prompt':
            return {k:v for k,v in evidence.items() if v['source']=='prompt'}
        if evidence.get('Electricity',{}).get('source')=='context' and re.search(r'conserved in the reaction',normalize(prompt),re.I):
            evidence.pop('Electricity')
    return evidence


def section_map(pages):
    """Apply a printed discipline heading until the next section of a combined paper."""
    result={}
    current=None
    for pi,page in enumerate(pages):
        for row in page.rows:
            header=re.fullmatch(r'SECTION\s+(?:I{1,2}|[12])\s*[-:]?\s*(PHYSICS|CHEMISTRY)',
                                normalize(row.text),re.I)
            if header:
                current=header[1].lower()
        if current:
            result[pi]=current
    return result


def scope_topics(subject,scope):
    """Section headings may live on a prior page outside this question's crop."""
    evidence=scope.get('topicEvidence',{})
    if subject in ('english','irish','french','german','italian','spanish','history') and len(evidence)==1:
        label,hit=next(iter(evidence.items()))
        if hit=={'source':'section','phrase':label} and scope.get('topicCandidates')==[label]:
            return evidence
    return classify(subject,scope['questionText'],scope['contextText'])
