// Subject guidance and first exam years from the original SUBJECT_TAXONOMY.
export const subjectReference: Readonly<Record<string, {notes?: string; firstExamYear?: number}>> = {
  "maths": {
    "notes": "Weighted toward applying methods to unfamiliar problems rather than pure recall — build a bank of solved past-paper questions by topic, and get fluent with the Formulae and Tables booklet since it's allowed in the exam.",
    "firstExamYear": 2001
  },
  "applied-maths": {
    "notes": "Almost entirely mechanics and problem-solving (projectiles, connected particles, differential equations) — repetition of worked problem types matters far more than reading theory.",
    "firstExamYear": 2001
  },
  "physics": {
    "notes": "The mandatory experiments and their exact procedures/results are examined directly most years — know these as thoroughly as the theory, not just in outline.",
    "firstExamYear": 2001
  },
  "chemistry": {
    "notes": "Mandatory experiments (volumetric analysis etc.) are examined directly, and organic chemistry naming/mechanisms come up heavily — drill both alongside the general theory.",
    "firstExamYear": 2001
  },
  "physics-chemistry": {
    "notes": "Combines core physics and chemistry at a lighter depth than the standalone subjects — the mandatory experiments from both still get examined directly.",
    "firstExamYear": 2001
  },
  "biology": {
    "notes": "Very content-heavy, with named mandatory experiments and diagrams that need to be reproduced precisely — active recall of definitions and labelled diagrams pays off more than rereading notes.",
    "firstExamYear": 2001
  },
  "science": {
    "notes": "Junior Cycle integrated science across biology, chemistry, and physics strands, with practical investigations (CBAs) assessed directly.",
    "firstExamYear": 2017
  },
  "agricultural-science": {
    "notes": "Mixes biology-style content (genetics, physiology, ecology) with applied farming topics and mandatory experiments — worth treating as two subjects in one.",
    "firstExamYear": 2001
  },
  "engineering": {
    "notes": "A practical/CAD coursework project sits alongside a theory paper on mechanisms, materials, and manufacturing — the project needs steady term-time progress, it can't be crammed.",
    "firstExamYear": 2001
  },
  "construction-studies": {
    "notes": "Combines a technical drawing/materials theory paper with a practical woodwork project worth a large share of marks — the project needs consistent time across the year.",
    "firstExamYear": 2001
  },
  "dcg": {
    "notes": "Almost entirely applied technical drawing (projections, geometry, surfaces) — regular hands-on drawing practice matters far more than reading theory.",
    "firstExamYear": 2009
  },
  "technology": {
    "notes": "Coursework-heavy with a design portfolio alongside theory on materials, electronics, and mechanisms.",
    "firstExamYear": 2017
  },
  "computer-science": {
    "notes": "Project-based (a portfolio of programming work) alongside a theory paper — needs ongoing coding practice throughout the year, not just revision at the end.",
    "firstExamYear": 2020
  },
  "english": {
    "notes": "Paper 1 (composition/comprehension) rewards practising full timed writing under exam conditions; Paper 2 (texts) rewards close, quotable knowledge of your specific prepared texts and poems over broad reading.",
    "firstExamYear": 2001
  },
  "irish": {
    "notes": "Split across aural, reading comprehension, and written papers, plus an oral exam worth a large share of marks — oral fluency practice and prepared sample answers matter as much as grammar drilling.",
    "firstExamYear": 2001
  },
  "french": {
    "notes": "Tested across listening, reading, writing, and an oral exam — regular listening/speaking practice matters as much as vocab and grammar, since the oral and aural components carry serious weight.",
    "firstExamYear": 2001
  },
  "german": {
    "notes": "Tested across listening, reading, writing, and an oral exam — regular listening/speaking practice matters as much as vocab and grammar, since the oral and aural components carry serious weight.",
    "firstExamYear": 2001
  },
  "spanish": {
    "notes": "Tested across listening, reading, writing, and an oral exam — regular listening/speaking practice matters as much as vocab and grammar, since the oral and aural components carry serious weight.",
    "firstExamYear": 2001
  },
  "italian": {
    "notes": "Tested across listening, reading, writing, and an oral exam — regular listening/speaking practice matters as much as vocab and grammar, since the oral and aural components carry serious weight.",
    "firstExamYear": 2001
  },
  "japanese": {
    "notes": "Tested across listening, reading, writing, and an oral exam, plus kanji/script recognition — regular listening/speaking and script practice matter as much as vocab and grammar.",
    "firstExamYear": 2001
  },
  "mandarin": {
    "notes": "Tested across listening, reading, writing, and an oral exam, plus character recognition — regular listening/speaking and character practice matter as much as vocab and grammar.",
    "firstExamYear": 2001
  },
  "latin": {
    "notes": "Centres on translating set and unseen text — regular translation practice and vocab drilling matter more than memorising notes.",
    "firstExamYear": 2001
  },
  "ancient-greek": {
    "notes": "Centres on translating set and unseen text — regular translation practice and vocab drilling matter more than memorising notes.",
    "firstExamYear": 2001
  },
  "lote": {
    "notes": "Language exams generally reward regular listening/speaking practice as much as vocab and grammar drilling, since oral and aural components carry serious weight.",
    "firstExamYear": 2001
  },
  "history": {
    "notes": "Split between a research study report (worth a fixed share of marks, completed in advance) and an exam of document-based questions plus essays — essay-writing practice and a bank of case-study evidence per topic pay off most.",
    "firstExamYear": 2001
  },
  "geography": {
    "notes": "Mixes short factual answers with longer case-study essays — keep a named, specific case study ready for each core topic, since generic answers score poorly.",
    "firstExamYear": 2001
  },
  "business": {
    "notes": "Broad and application-based — practise applying concepts to unseen business scenarios in the exam rather than just learning definitions.",
    "firstExamYear": 2001
  },
  "accounting": {
    "notes": "Almost entirely procedural — final accounts, ledgers, and analysis — repeating full past-paper questions under timed conditions matters far more than reading theory.",
    "firstExamYear": 2001
  },
  "economics": {
    "notes": "Heavy on graphs and diagrams (supply and demand, market structures like monopoly and perfect competition, elasticity) that need to be drawn and labelled accurately from memory, alongside a research study project worth a fixed share of marks — treat diagram practice as its own study activity, separate from definitions and theory.",
    "firstExamYear": 2001
  },
  "politics-society": {
    "notes": "Case-study and concept-application based, with an active-citizenship portfolio component completed in advance of the written exam.",
    "firstExamYear": 2018
  },
  "classical-studies": {
    "notes": "Content and source-analysis based — knowing your specific set texts/sources in real detail matters more than broad background reading.",
    "firstExamYear": 2001
  },
  "religious-education": {
    "notes": "Mixes short-answer content recall with longer discursive essays across set topics — a research study/coursework element is completed in advance.",
    "firstExamYear": 2001
  },
  "cspe": {
    "notes": "Junior Cycle subject assessed mostly through school-based coursework (CBAs and an action project) rather than a heavy written exam."
  },
  "philosophy": {
    "notes": "Essay and argument-based — focuses on constructing and critiquing philosophical arguments rather than pure recall.",
    "firstExamYear": 2001
  },
  "art": {
    "notes": "A practical coursework portfolio built over the two years sits alongside a written art history paper — the practical work needs steady term-time progress, it can't be crammed at the end.",
    "firstExamYear": 2001
  },
  "music": {
    "notes": "Composition and practical performance components are prepared and assessed well before the written exam — performance and composition need ongoing practice time, not last-minute study.",
    "firstExamYear": 2001
  },
  "home-economics": {
    "notes": "Combines a practical coursework element (food studies journal/project) with a theory paper spanning food science, textiles, and social studies — the practical work needs steady term-time progress.",
    "firstExamYear": 2001
  },
  "materials-tech-wood": {
    "notes": "A practical project worth a large share of marks sits alongside a theory paper on materials and processes — the project needs consistent time across the year.",
    "firstExamYear": 2001
  },
  "metalwork": {
    "notes": "A practical project worth a large share of marks sits alongside a theory paper on materials and processes — the project needs consistent time across the year.",
    "firstExamYear": 2001
  },
  "drama": {
    "notes": "Performance-based — rehearsal and practical preparation matter as much as any written component."
  },
  "lcvp": {
    "notes": "Almost entirely a portfolio built up over the two Link Modules, plus an interview — steady term-time progress on the portfolio matters far more than last-minute study."
  },
  "pe": {
    "notes": "As an LC exam subject, combines a written paper with practical performance assessment components completed across the year.",
    "firstExamYear": 2020
  },
  "sphe": {},
  "ess": {}
};
