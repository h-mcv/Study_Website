// Source-level catalogue verification using the existing TypeScript compiler.
// This is not a substitute for rendering and exercising each demo.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = dirname(fileURLToPath(import.meta.url));
const files = readdirSync(root).filter(name => name.endsWith('.tsx')).sort();
const expected = Array.from({ length: 50 }, (_, i) => String(i + 1).padStart(2, '0'));
const catalogue = [];
const demos = [];
let syntaxCount = 0;
const demoFiles = new Set(['DesignPlayground.tsx', 'MoreDemo.tsx', 'EducationDemo.tsx']);

for (const name of files) {
  const path = join(root, name);
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  // Parse diagnostics concern source syntax only; check-ui.sh performs the
  // separate semantic type check.
  const diagnostics = source.parseDiagnostics ?? [];
  assert.equal(diagnostics.length, 0, name + ': ' + diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('; '));
  syntaxCount++;

  function visit(node) {
    if (name === 'DesignPlayground.tsx' && ts.isVariableDeclaration(node) &&
        ts.isIdentifier(node.name) && node.name.text === 'CATALOG') {
      assert(node.initializer && ts.isArrayLiteralExpression(node.initializer), 'CATALOG must be an array literal');
      for (const element of node.initializer.elements) {
        assert(ts.isCallExpression(element) && ts.isIdentifier(element.expression) && element.expression.text === 'family', 'Expected a family() descriptor');
        assert.equal(element.arguments.length, 6, 'Each family must document six fields');
        assert(element.arguments.every(a => ts.isStringLiteralLike(a) && a.text.trim().length > 0), 'Every family field must be nonempty text');
        catalogue.push(element.arguments[0].text);
      }
    }
    if (demoFiles.has(name) && ts.isSwitchStatement(node) && ts.isIdentifier(node.expression) && node.expression.text === 'id') {
      for (const clause of node.caseBlock.clauses) {
        if (ts.isCaseClause(clause) && ts.isStringLiteralLike(clause.expression)) {
          demos.push(clause.expression.text);
          assert(clause.statements.length > 0, name + ': empty demo case ' + clause.expression.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

assert.deepEqual(catalogue, expected, 'Catalogue must cover IDs 01–50 exactly in order');
assert.deepEqual(demos.slice().sort(), expected, 'Each family needs exactly one demo case');
console.log(JSON.stringify({ syntaxFiles: syntaxCount, catalogueFamilies: catalogue.length, demoCases: demos.length }, null, 2));
