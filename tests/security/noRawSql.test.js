import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

async function javascriptFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const target = path.join(directory, entry.name);
      if (entry.isDirectory()) return javascriptFiles(target);
      return entry.name.endsWith('.js') ? [target] : [];
    })
  );
  return nested.flat();
}

describe('política sin SQL crudo en src', () => {
  test('no contiene APIs ni sentencias SQL literales', async () => {
    const files = await javascriptFiles(path.resolve('src'));
    const forbidden = [
      /\bsequelize\s*\.\s*query\s*\(/i,
      /\b(?:pool|client)\s*\.\s*query\s*\(/i,
      /\bSELECT\s+/,
      /\bINSERT\s+/,
      /\bUPDATE\s+/,
      /\bDELETE\s+/
    ];
    const violations = [];
    for (const file of files) {
      const source = await readFile(file, 'utf8');
      for (const pattern of forbidden) {
        if (pattern.test(source)) violations.push(`${path.relative(process.cwd(), file)}: ${pattern}`);
      }
    }
    expect(violations).toEqual([]);
  });
});
