export const previewTools = {
  'matrix-calculator': 'Matrix calculator',
  'graph-plotter': 'Graph plotter',
  'probability-distribution': 'Probability distribution calculator',
  'chemical-equation-balancer': 'Chemical equation balancer',
  'differentiation-calculator': 'Differentiation calculator',
  'integration-calculator': 'Integration calculator',
  'exam-countdown': 'Exam countdown',
  'exam-time-allocation': 'Examination time allocation calculator',
  'irish-verb-conjugator': 'Irish verb conjugator',
  'spanish-verb-conjugator': 'Spanish verb conjugator',
  'bibliography-generator': 'Bibliography generator',
  'printable-study-timetable': 'Printable study timetable',
  'circuit-simulator': 'Circuit simulator',
  'ray-diagram-simulator': 'Ray diagram simulator',
  'economics-simulator': 'Economics simulator',
  'economics-graph-generator': 'Economics graph generator',
  'physics-virtual-lab': 'Physics virtual laboratory',
  'quadratic-solver': 'Quadratic solver',
  'simultaneous-equation-solver': 'Simultaneous equation solver',
  'suvat-calculator': 'SUVAT calculator',
  'trigonometry-solver': 'Trigonometry solver',
  'chemistry-calculator': 'Chemistry calculator',
  'significant-figures-calculator': 'Significant figures calculator',
  'unit-converter': 'Unit converter',
  'word-counter': 'Word counter',
  'statistics-calculator': 'Statistics calculator',
  'periodic-table': 'Periodic table',
  'scientific-calculator': 'Scientific calculator',
  'cao-points-calculator': 'CAO points calculator',
  "grade-boundaries": "Grade boundaries",
  "study-catch-up-planner": "Study catch-up planner",
  "essay-planner": "Essay planner",
  "pomodoro-timer": "Pomodoro focus timer",
  "coursework-deadlines": "Coursework deadline calendar",
  "subject-choice-adviser": "Subject choice adviser",
  "cao-eligibility-checker": "CAO eligibility checker",
  "sraith-pictiur-randomiser": "Sraith Pictiúr randomiser",
  "marks-needed-calculator": "Marks-needed calculator",
  "applied-maths-simulator": "Applied Maths simulator",
  "accounting-worksheet": "Accounting worksheet generator",
  "biology-diagram-trainer": "Biology diagram trainer",
  "music-interval-trainer": "Music interval trainer",
  "music-chord-trainer": "Music chord trainer",
  "music-theory-trainer": "Music theory trainer",
  "oral-practice": "Oral practice",
  "listening-practice": "Listening practice",
  "translate": "Translate",
  "leaving-cert-grade-explorer": "Leaving Certificate grade explorer"
} as const;

export type PreviewTool = keyof typeof previewTools;

export function isPreviewTool(value: string | undefined): value is PreviewTool {
  return value !== undefined && Object.hasOwn(previewTools, value);
}

export const directPreviewTools = new Set<PreviewTool>(['quadratic-solver','simultaneous-equation-solver','suvat-calculator','trigonometry-solver','chemistry-calculator','significant-figures-calculator','unit-converter','word-counter','statistics-calculator','periodic-table','scientific-calculator','cao-points-calculator','translate','leaving-cert-grade-explorer']);
export function previewToolPath(tool:PreviewTool){return (directPreviewTools.has(tool)?'/':'/tools/')+tool;}

export function toolAvailable(tool:PreviewTool,variant:string){return tool!=='cao-eligibility-checker'&&variant!=='hub'&&(variant==='lc'||!new Set<PreviewTool>(['cao-points-calculator',"coursework-deadlines","subject-choice-adviser","cao-eligibility-checker","sraith-pictiur-randomiser","marks-needed-calculator","applied-maths-simulator","leaving-cert-grade-explorer"]).has(tool));}

/** Exam practice shown on the Tools page at its existing /tools/ address. Junior
 * Cycle oral work has no set exam structure, so only Leaving Cert lists it. */
const listedPracticeTools=new Set<PreviewTool>(['oral-practice','listening-practice']);

/** Keep additional tools implemented but out of the public directory and search for now. */
export function toolVisible(tool:PreviewTool,variant:string){return (directPreviewTools.has(tool)||listedPracticeTools.has(tool)&&(variant==='lc'||tool==='listening-practice'))&&toolAvailable(tool,variant);}
