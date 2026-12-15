/** Preview-only routing. Legacy production routes and writes remain unchanged. */
export const workspaceRoutes = {
  'study-planner': {label:'Study planner',kind:'planner',view:'Overview'},
  'timetable': {label:'Timetable',kind:'planner',view:'Timetable'},
  'tasks': {label:'Tasks',kind:'planner',view:'Tasks and study plan'},
  'study': {label:'Study plan',kind:'planner',view:'Study plan'},
  'flashcards': {label:'Flashcards',kind:'backup',view:'flashcards'},
  'tests-and-exams': {label:'Tests and exams',kind:'backup',view:'assessments'},
  'university-tools': {label:'University Tools',kind:'backup',view:'cao',lcOnly:true},
  'cao-planner': {label:'CAO planner',kind:'backup',view:'cao',lcOnly:true},
  'formula-book': {label:'Formula book',kind:'formula',view:null,lcOnly:true},
  'classes': {label:'Classes',kind:'backup',view:'classes'},
  'insights': {label:'Insights',kind:'backup',view:'insights'},
  'exam-prep': {label:'Exam preparation',kind:'exam-prep',view:null},
  'past-papers': {label:'Past papers',kind:'papers',view:null},
  'games': {label:'Fun',kind:'games',view:null},
  'tools': {label:'Study tools',kind:'tools',view:null},
  'sparky': {label:'Sparky',kind:'assistant',view:'sparky'},
  'maths-helper': {label:'Maths Helper',kind:'assistant',view:'maths'},
  'sparky-closet': {label:'Sparky’s Closet',kind:'account',view:'closet'},
  'feature-requests': {label:'Feature requests',kind:'account',view:'requests'},
  'chat-rooms': {label:'Chat rooms',kind:'account',view:'chat'},
  'community': {label:'Community',kind:'account',view:'community'},
  'account-preview': {label:'Account and recovery',kind:'account',view:null}
} as const;
export type WorkspaceRoute=keyof typeof workspaceRoutes;
export function isWorkspaceRoute(value:string|undefined):value is WorkspaceRoute {
 return value!==undefined&&Object.hasOwn(workspaceRoutes,value);
}
export const toolGroups=[
 {label:'Mathematics',slugs:['matrix-calculator','graph-plotter','probability-distribution','differentiation-calculator','integration-calculator','scientific-calculator','quadratic-solver','simultaneous-equation-solver','trigonometry-solver','significant-figures-calculator','statistics-calculator','applied-maths-simulator']},
 {label:'Science',slugs:['chemical-equation-balancer','circuit-simulator','ray-diagram-simulator','physics-virtual-lab','suvat-calculator','chemistry-calculator','unit-converter','periodic-table','biology-diagram-trainer']},
 {label:'Economics',slugs:['economics-simulator','economics-graph-generator','accounting-worksheet']},
 {label:'Languages',slugs:['irish-verb-conjugator','spanish-verb-conjugator','sraith-pictiur-randomiser','oral-practice','listening-practice','translate']},
 {label:'Music',slugs:['music-interval-trainer','music-chord-trainer','music-theory-trainer']},
 {label:'Study and coursework',slugs:['exam-countdown','exam-time-allocation','printable-study-timetable','bibliography-generator','word-counter',"grade-boundaries","study-catch-up-planner","essay-planner","pomodoro-timer","coursework-deadlines","subject-choice-adviser","marks-needed-calculator","leaving-cert-grade-explorer"]}
] as const;
export const legacyRoutes: readonly {label:string;path:string;lcOnly?:boolean}[]=[];
