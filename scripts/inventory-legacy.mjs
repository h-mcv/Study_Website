import fs from 'node:fs/promises';

const sources = ['index.html', 'mobile/index.html'];

for (const source of sources) {
  const html = await fs.readFile(new URL('../' + source, import.meta.url), 'utf8');
  const locations = new Map();
  const lines = html.split('\n');

  for (const [index, line] of lines.entries()) {
    const matches = [
      ...line.matchAll(/\bdata-action\\?["']?\s*=\s*\\?["']([a-z][a-z0-9-]+)\\?["']/g),
      ...line.matchAll(/\b(?:action|a)\s*===\s*['"]([a-z][a-z0-9-]+)['"]/g)
    ];
    for (const [, action] of matches) {
      const current = locations.get(action) || new Set();
      current.add(index + 1);
      locations.set(action, current);
    }
  }

  console.log(`# ${source} (${locations.size} static action names)`);
  for (const [action, lineNumbers] of [...locations].sort(([first], [second]) => first.localeCompare(second))) {
    console.log(`${action}\t${[...lineNumbers].join(',')}`);
  }
}
