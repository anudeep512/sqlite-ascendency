// Checks every study section: all seven parts are present, the "compare" function
// really exists in this source tree, and the example prints what the page says.
//   node src/check-sections.mjs            structure and source links only
//   node src/check-sections.mjs --run      also run every example and compare
//   node src/check-sections.mjs --write    run, then save outputs and line numbers
//   add topic numbers (04 12) to limit it. BUILD=dir with sqlite3 and sqlite3.c in it.
import { readFileSync, writeFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir, cpus } from 'node:os';
import { sections } from './sections/index.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), REPO = join(HERE, '..', '..');
const STORE = join(HERE, 'sections', 'recorded.json');
const args = process.argv.slice(2), write = args.includes('--write'), run = write || args.includes('--run');
const only = args.filter(a => /^\d\d$/.test(a));
const BUILD = resolve(process.env.BUILD || '.');
const rec = existsSync(STORE) ? JSON.parse(readFileSync(STORE, 'utf8')) : {};
const problems = [], bad = (id, m) => problems.push(`${id}: ${m}`);
const sh = (cmd, cwd) => new Promise(res => execFile('bash', ['-c', cmd], { cwd, timeout: 60000, env: { ...process.env, BUILD, LC_ALL: 'C.UTF-8' } },
  (err, so, se) => res({ code: err ? err.code ?? 1 : 0, out: so.replace(/[ \t]+$/gm, '').trimEnd(), err: se.trim() })));

function findLine(file, fn) {
  const path = join(REPO, file);
  if (!existsSync(path)) return 0;
  const L = readFileSync(path, 'utf8').split('\n');
  if (/^\w+$/.test(fn) && /\.[ch]$/.test(file)) { // the definition, not a prototype or a call
    for (let i = 0; i < L.length; i++) {
      if (!/^[A-Za-z]/.test(L[i]) || !new RegExp(`\\b${fn}\\(`).test(L[i])) continue;
      for (let j = i; j < i + 25 && j < L.length; j++) { if (/;\s*(\/\*.*)?$/.test(L[j]) && !/\{/.test(L[j])) break; if (/\{\s*$/.test(L[j])) return i + 1; }
    }
    return 0;
  }
  return L.findIndex(l => l.includes(fn)) + 1;
}
const jobs = [];
for (const [n, list] of Object.entries(sections)) list.forEach((s, i) => {
  const id = `${n}.${i + 1}`;
  if (only.length && !only.includes(n)) return;
  for (const k of ['t', 'q', 'why', 'idea', 'fig', 'eg', 'build', 'cmp', 'check', 'deeper']) if (!s[k] || !s[k].length && Array.isArray(s[k])) bad(id, `missing ${k}`);
  if (!/\?$/.test(s.q)) bad(id, 'the question is not a question');
  for (const k of ['task', 'in', 'out']) if (!s.build?.[k]) bad(id, `build has no ${k}`);
  if (!(s.build?.hints?.length >= 2)) bad(id, 'build needs at least two hints');
  if (s.check?.length !== 3 || s.check.some(c => c.length !== 2)) bad(id, 'needs three questions with answers');
  for (const d of s.deeper || []) if (!d.where || !d.get) bad(id, `reference without an exact place: ${d.title}`);
  for (const l of (s.fig || '').split('\n')) if (l.length > 66) bad(id, `diagram line too wide (${l.length}): ${l}`);
  const line = findLine(s.cmp.f, s.cmp.fn);
  if (!line) bad(id, `${s.cmp.fn} not found in ${s.cmp.f}`);
  if (write) rec[id] = { ...rec[id], line }; else if (rec[id]?.line !== line) bad(id, `${s.cmp.fn} is at line ${line}, page says ${rec[id]?.line}`);
  if (run) jobs.push([id, s.eg]);
});
if (run) {
  const o = await sh('test -x sqlite3 && test -f sqlite3.c && (test sqlite3.o -nt sqlite3.c || cc -O1 -c -DSQLITE_ENABLE_FTS5 sqlite3.c)', BUILD);
  if (o.code) { console.error(`BUILD=${BUILD} needs sqlite3 and sqlite3.c`, o.err); process.exit(2); }
  const CMD = { sql: '"$BUILD/sqlite3" -batch :memory: < eg.sql', py: 'python3 eg.py', sh: 'bash eg.sh' };
  await Promise.all(Array.from({ length: Math.min(8, cpus().length) }, async () => {
    for (let j; (j = jobs.shift());) {
      const [id, eg] = j, dir = mkdtempSync(join(tmpdir(), 'eg-'));
      writeFileSync(join(dir, `eg.${eg.lang}`), eg.code.trim() + '\n');
      const cmd = eg.lang === 'c' ? `cc -Wall -Wno-unused ${eg.api ? '-I"$BUILD" eg.c "$BUILD/sqlite3.o"' : 'eg.c'} -o eg -lpthread -ldl -lm && ./eg` : CMD[eg.lang];
      const x = await sh(cmd, dir);
      rmSync(dir, { recursive: true, force: true });
      if (x.code || x.err) bad(id, `example exit ${x.code} ${x.err}`);
      if (write) { rec[id].out = x.out; console.log(`--- ${id}\n${x.out}`); }
      else if (x.out !== rec[id]?.out) bad(id, `example printed\n${x.out}\nbut the page says\n${rec[id]?.out}`);
    }
  }));
}
if (write) writeFileSync(STORE, JSON.stringify(Object.fromEntries(Object.entries(rec).sort()), null, 1) + '\n');
console.log(problems.length ? problems.join('\n') : `ok: ${Object.values(sections).flat().length} sections${run ? ', examples run' : ''}`);
process.exit(problems.length ? 1 : 0);
