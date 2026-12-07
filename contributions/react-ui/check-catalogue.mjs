// Source-level catalogue verification using the existing TypeScript compiler.
// This is not a substitute for rendering and exercising each demo.
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API } from 'typescript/unstable/sync';
import * as ts from 'typescript/unstable/ast';

const designSystem = new URL('../../preview/design-system/', import.meta.url);
const root = fileURLToPath(new URL('react-ui/', designSystem));
const config = fileURLToPath(new URL('tsconfig.json', designSystem));
const files = readdirSync(root).filter(name => name.endsWith('.tsx')).sort();
const expected = Array.from({ length: 50 }, (_, i) => String(i + 1).padStart(2, '0'));
const catalogue = [];
const demos = [];
let syntaxCount = 0;
const demoFiles = new Set(['DesignPlayground.tsx', 'MoreDemo.tsx', 'EducationDemo.tsx']);

const api = new API();
const snapshot = api.updateSnapshot({ openProjects: [config] });
try {
  const project = snapshot.getProject(config);
  assert(project, 'Design-system TypeScript project must load');
  for (const name of files) {
    const path = join(root, name);
    const source = project.program.getSourceFile(path);
    assert(source, path + ' must be part of the TypeScript project');
    // Parse diagnostics concern source syntax only; check-ui.sh performs the
    // separate semantic type check.
    const diagnostics = project.program.getSyntacticDiagnostics(path);
    assert.deepEqual(diagnostics, [], name + ': expected valid TSX syntax');
    syntaxCount++;

    function visit(node) {
      if (name === 'DesignPlayground.tsx' && ts.isVariableDeclaration(node) &&
          ts.isIdentifier(node.name) && node.name.text === 'CATALOG') {
        assert(node.initializer && ts.isArrayLiteralExpression(node.initializer), 'CATALOG must be an array literal');
        for (const element of node.initializer.elements) {
          assert(ts.isCallExpression(element) && ts.isIdentifier(element.expression) && element.expression.text === 'family', 'Expected a family() descriptor');
          assert.equal(element.arguments.length, 6, 'Each family must document six fields');
          assert(element.arguments.every(a => ts.isStringLiteralLikeNode(a) && a.text.trim().length > 0), 'Every family field must be nonempty text');
          catalogue.push(element.arguments[0].text);
        }
      }
      if (demoFiles.has(name) && ts.isSwitchStatement(node) && ts.isIdentifier(node.expression) && node.expression.text === 'id') {
        for (const clause of node.caseBlock.clauses) {
          if (ts.isCaseClause(clause) && ts.isStringLiteralLikeNode(clause.expression)) {
            demos.push(clause.expression.text);
            assert(clause.statements.length > 0, name + ': empty demo case ' + clause.expression.text);
          }
        }
      }
      ts.visitEachChild(node, visit);
      return node;
    }
    visit(source);
  }
} finally {
  snapshot.dispose();
  api.close();
}

assert.deepEqual(catalogue, expected, 'Catalogue must cover IDs 01–50 exactly in order');
assert.deepEqual(demos.slice().sort(), expected, 'Each family needs exactly one demo case');
console.log(JSON.stringify({ syntaxFiles: syntaxCount, catalogueFamilies: catalogue.length, demoCases: demos.length }, null, 2));
