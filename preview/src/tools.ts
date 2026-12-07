export const previewTools = {
  'matrix-calculator': 'Matrix calculator',
  'graph-plotter': 'Graph plotter',
  'probability-distribution': 'Probability distribution calculator',
  'chemical-equation-balancer': 'Chemical equation balancer',
  'differentiation-calculator': 'Differentiation calculator',
  'integration-calculator': 'Integration calculator'
} as const;

export type PreviewTool = keyof typeof previewTools;

export function isPreviewTool(value: string | undefined): value is PreviewTool {
  return value !== undefined && Object.hasOwn(previewTools, value);
}
