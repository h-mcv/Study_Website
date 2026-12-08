export const previewTools = {
  'unit-converter': 'Unit converter',
  'word-counter': 'Word counter and readability',
  'significant-figures-calculator': 'Significant figures and scientific notation',
  'statistics-calculator': 'Statistics calculator',
  'trigonometry-solver': 'Trigonometry solver',
  'suvat-calculator': 'SUVAT calculator',
  'chemistry-calculator': 'Chemistry calculator',
  'quadratic-solver': 'Quadratic solver',
  'simultaneous-equation-solver': 'Simultaneous equation solver',
  'periodic-table': 'Periodic table',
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
  'physics-virtual-lab': 'Physics virtual laboratory'
} as const;

export type PreviewTool = keyof typeof previewTools;

export function isPreviewTool(value: string | undefined): value is PreviewTool {
  return value !== undefined && Object.hasOwn(previewTools, value);
}

export const directToolAliases = ["unit-converter","word-counter","significant-figures-calculator","statistics-calculator","trigonometry-solver","suvat-calculator","chemistry-calculator","quadratic-solver","simultaneous-equation-solver","periodic-table"] as const;
