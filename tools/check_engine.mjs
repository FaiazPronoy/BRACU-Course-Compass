// The grade engine is shared with BRACU CGPA Analyzer by copy. This fails when a copy
// changes without its recorded fingerprint being updated on purpose.
//   node tools/check_engine.mjs            check against the fingerprints
//   node tools/check_engine.mjs --update   record the current files
//   node tools/check_engine.mjs ../BRACU-CGPA-Analyzer/src/engine   compare with the other repo
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const engine = path.join(here, '..', 'client', 'src', 'lib', 'engine');
const record = path.join(engine, 'FINGERPRINTS.json');
const FILES = ['grades.ts', 'boost.ts', 'gradesheet.ts', 'programs.ts', 'targets.ts'];

const hash = (dir, file) => crypto.createHash('sha256')
  .update(fs.readFileSync(path.join(dir, file), 'utf8').replace(/\r\n/g, '\n'))
  .digest('hex');

const arg = process.argv[2];
if (arg === '--update') {
  fs.writeFileSync(record, `${JSON.stringify(Object.fromEntries(FILES.map((f) => [f, hash(engine, f)])), null, 2)}\n`);
  console.log('Fingerprints updated.');
  process.exit(0);
}

const expected = arg ? Object.fromEntries(FILES.map((f) => [f, hash(path.resolve(arg), f)])) : JSON.parse(fs.readFileSync(record, 'utf8'));
const changed = FILES.filter((f) => hash(engine, f) !== expected[f]);
if (changed.length) {
  console.error(`The grade engine has drifted: ${changed.join(', ')}`);
  process.exit(1);
}
console.log('The grade engine matches.');
