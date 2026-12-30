// Builds ../index.html (the 3D engine atlas) from the data modules.
// Run: node src/build.mjs    
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { phasesA } from './phases-a.mjs';
import { phasesB } from './phases-b.mjs';
import { phasesC } from './phases-c.mjs';
import { projects } from './projects.mjs';
import { docs } from './docs.mjs';
import { more } from './learn.mjs';
import { sections } from './sections/index.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const phases = [...phasesA, ...phasesB, ...phasesC].map(p => ({ ...p, num: p.id.slice(1) }));
const TITLE = 'SQLite Engine Atlas';

// ---------- helpers ----------
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = s => String(s).replace(/<[^>]+>/g, '');
const docUrl = slug => /^https?:/.test(slug) ? slug : `https://sqlite.org/${slug}`;
const docMap = new Map(docs.map(([slug, title, ph]) => [slug, { slug, title, ph }]));
const pad3 = n => String(n).padStart(3, '0');
const shortTitle = t => t.replace(/ — .*/, '');

// every doc appears somewhere: unlisted docs go to their primary phase as "skim"
const listed = new Set(phases.flatMap(p => p.read.map(r => r[0])));
for (const p of phases) p.skim = [];
for (const d of docs) {
  if (listed.has(d[0])) continue;
  const p = phases.find(x => x.num === d[2]);
  if (!p) throw new Error(`doc ${d[0]} has unknown phase ${d[2]}`);
  p.skim.push(d[0]);
}

// further reading = original "beyond the docs" + the new sweep, deduped by URL
for (const p of phases) {
  const seen = new Set(), out = [];
  for (const b of [...p.beyond, ...(more[p.num] || [])]) {
    const key = b[2].replace(/\/+$/, '').replace(/^https?:\/\/(www\.)?/, '');
    if (seen.has(key)) continue; seen.add(key); out.push(b);
  }
  p.further = out;
  p.sections = sections[p.num] || [];
  if (!p.sections.length) throw new Error('no study sections for ' + p.num);
}

function barcode(str, h = 22) {
  let x = 0; const bars = [];
  const bits = [...str].flatMap(ch => { const c = ch.charCodeAt(0); return [c & 3, (c >> 2) & 3, (c >> 4) & 3, (c >> 6) & 1]; });
  for (let i = 0; i < bits.length; i++) { const w = 1 + bits[i] % 3; if (i % 2 === 0) bars.push(`<rect x="${x}" width="${w}" height="${h}"/>`); x += w + 1; }
  return `<svg class="barcode" viewBox="0 0 ${x} ${h}" width="${x}" height="${h}" aria-hidden="true" focusable="false" preserveAspectRatio="none">${bars.join('')}</svg>`;
}

const ICON = {
  target: `<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="3.4" fill="currentColor"/><path d="M10 0v4M10 16v4M0 10h4M16 10h4" stroke="currentColor" stroke-width="1.5"/></svg>`,
  route: `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 2.5v11M3 4h10M3 8h7M3 12h10" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="1.5" y="2.5" width="3" height="3" fill="currentColor"/><rect x="1.5" y="10.5" width="3" height="3" fill="currentColor"/></svg>`,
  archive: `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M2 2.5h5v11H2zM9 2.5h5v11H9zM3.5 5h2M10.5 5h2M3.5 7h2M10.5 7h2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  outpost: `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3.5 15V1.5M3.5 2h9l-2.5 3 2.5 3h-9" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  save: `<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 1.5v8M4.5 6.5 8 10l3.5-3.5M2 11v3h12v-3" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  close: `<svg viewBox="0 0 14 14" aria-hidden="true" focusable="false"><path d="M2 2l10 10M12 2 2 12" stroke="currentColor" stroke-width="2"/></svg>`,
  chev: `<svg class="chev" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" stroke-width="1.75"/></svg>`,
  up: `<svg class="chev" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M2 7.5 6 3.5 10 7.5" fill="none" stroke="currentColor" stroke-width="1.75"/></svg>`,
  arrow: `<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M1 6h9M6.5 2.5 10 6 6.5 9.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  back: `<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M11 6H2M5.5 2.5 2 6l3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  check: `<svg viewBox="0 0 14 14" aria-hidden="true" focusable="false"><path d="M2.5 7.5 5.75 10.5 11.5 3.5" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="square"/></svg>`,
  ext: `<svg class="i-ext" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M4.5 2.5h5v5M9.5 2.5 3 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="square"/></svg>`,
  copy: `<svg viewBox="0 0 14 14" aria-hidden="true" focusable="false"><path d="M4.5 4.5h7v7h-7zM2.5 9.5v-7h7" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>`,
  xhair: `<svg viewBox="0 0 34 34" aria-hidden="true" focusable="false"><circle cx="17" cy="17" r="10" fill="none" stroke="currentColor" stroke-width="1.75"/><circle cx="17" cy="17" r="2.4" fill="currentColor"/><path d="M17 1v8M17 25v8M1 17h8M25 17h8" stroke="currentColor" stroke-width="1.75"/></svg>`,
};
const ext = (href, label) => `<a class="xl" href="${esc(href)}" target="_blank" rel="noopener">${label}<span class="xm" aria-hidden="true"></span><span class="vh"> (opens in a new tab)</span></a>`;
const GH = 'https://github.com/sqlite/sqlite/blob/master/';
function sourceLabel(path) {
  if (path === 'sqlite.org/src/timeline') return ext('https://sqlite.org/src/timeline', '<code>sqlite.org/src/timeline</code>');
  return path.split(/(\s—\s|\s\+\s|\s\/\s|,\s*|\s+)/).map(tok => {
    const m = tok.match(/^((?:src|tool|ext|test)\/[\w.\-\/]*[\w\/]|main\.mk|Makefile\.in)$/);
    if (m && !tok.includes('*')) {
      const isDir = tok.endsWith('/');
      return ext(isDir ? GH.replace('/blob/', '/tree/') + tok : GH + tok, `<code>${esc(tok)}</code>`);
    }
    if (/^(?:src|tool|ext|test)\//.test(tok)) return `<code>${esc(tok)}</code>`;
    if (/^\s—\s$/.test(tok)) return ' · ';
    return esc(tok);
  }).join('');
}
const tick = (key, label) => `<label class="tk"><input type="checkbox" data-k="${esc(key)}"><span class="bx"></span><span class="vh">${label}</span></label>`;
const TIER = { warm: 'Warm', deep: 'Deep', brutal: 'Brutal' };

// ---------- sectors: the 3D model ----------
const SECTORS = [
  ['api', 'Interface', 'core', 'spokes', 'The public C API: open, prepare, step, bind, column, finalize.', ['03']],
  ['fe', 'Front end', 'core', 'tokens', 'SQL text becomes tokens, then Lemon-parsed trees, then resolved names.', ['06', '07']],
  ['cg', 'Code generator', 'core', 'traces', 'Trees become VDBE programs; the planner picks loops and indexes.', ['08', '09']],
  ['vm', 'Bytecode engine', 'core', 'grid', 'A register machine runs the program, one opcode at a time.', ['10', '11']],
  ['bt', 'B-tree', 'core', 'tree', 'Tables and indexes as b-trees of pages: cursors, cells, balance.', ['12']],
  ['pg', 'Pager', 'core', 'pages', 'Page cache, transactions, rollback journal and write-ahead log.', ['13', '14']],
  ['os', 'OS interface', 'core', 'rings', 'The VFS: files, locks, shared memory, randomness and time.', ['15']],
  ['fd', 'Foundations', 'orbit', '', 'C, Unix I/O, SQL, transactions, theory and the workbench.', ['00', '01', '02', '04', '05']],
  ['mt', 'Memory & threads', 'orbit', '', 'Allocators, mutexes and threading modes.', ['16']],
  ['vt', 'Extensions', 'orbit', '', 'Virtual tables, FTS5, R*Tree, sessions and loadable extensions.', ['17']],
  ['qa', 'Quality', 'orbit', '', 'Testing, fuzzing, verification and performance work.', ['18', '19']],
  ['by', 'Beyond', 'orbit', '', 'Replication, distributed SQLite and owning a fork.', ['20', '21']],
].map(([id, name, kind, motif, role, ph]) => ({ id, name, kind, motif, role, phases: ph }));
const secOf = {};
for (const s of SECTORS) for (const n of s.phases) secOf[n] = s;
for (const p of phases) if (!secOf[p.num]) throw new Error('phase without sector ' + p.num);
for (const s of SECTORS) {
  const files = [], seen = new Set();
  for (const n of s.phases) for (const [path] of phases.find(p => p.num === n).code) {
    for (const m of path.matchAll(/(?:src|ext|tool|test)\/[\w.\-]+(?:\/[\w.\-]+)*/g)) {
      const f = m[0]; if (seen.has(f) || f.includes('*')) continue; seen.add(f);
      files.push([f.split('/').pop(), GH + f]);
    }
  }
  s.files = files.slice(0, 12);
}

// ---------- splatter decal ----------
function rngB(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function splat(seed) {
  const R = rngB(seed), w = 200, h = 110, cx = 132, cy = 56, r0 = 34;
  let d = '';
  for (let t = 0; t <= 90; t++) {
    const a = t / 90 * Math.PI * 2;
    const r = r0 * (1 + 0.08 * Math.sin(5 * a + 1) + 0.05 * Math.sin(13 * a) + (R() < 0.16 ? R() * 0.32 : 0) - (R() < 0.1 ? R() * 0.12 : 0));
    d += (t ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a) * 0.92).toFixed(1);
  }
  let s = '';
  for (let i = 0; i < 7; i++) {
    const y = cy - r0 * 0.55 + R() * r0 * 1.0, len = 40 + R() * 110, th = 0.8 + R() * 3.2;
    s += `<rect x="${(cx - len - r0 * 0.4).toFixed(1)}" y="${y.toFixed(1)}" width="${(len + r0 * 0.6).toFixed(1)}" height="${th.toFixed(1)}"/>`;
  }
  for (let i = 0; i < 26; i++) {
    const a = R() * Math.PI * 2, rr = r0 * (1.05 + R() * 0.7);
    s += `<circle cx="${(cx + Math.cos(a) * rr).toFixed(1)}" cy="${(cy + Math.sin(a) * rr * 0.9).toFixed(1)}" r="${(0.5 + R() * 2.2).toFixed(1)}"/>`;
  }
  let holes = '';
  for (let i = 0; i < 30; i++) {
    const a = R() * Math.PI * 2, rr = Math.sqrt(R()) * r0 * 0.82;
    holes += `<circle cx="${(cx + Math.cos(a) * rr).toFixed(1)}" cy="${(cy + Math.sin(a) * rr).toFixed(1)}" r="${(0.5 + R() * 1.6).toFixed(1)}"/>`;
  }
  return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false"><g fill="#FF5A2E"><path d="${d}Z"/>${s}</g><g fill="#000">${holes}</g></svg>`;
}

// ---------- hex plate (Phase 12 specimen) ----------
const HEADER = [83,81,76,105,116,101,32,102,111,114,109,97,116,32,51,0, 16,0,1,1,0,64,32,32,0,0,0,2,0,0,0,2, 0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,4, 0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0, 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0, 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2, 0,46,153,177,13,0,0,0,1,15,153,0,15,153,0,0, 0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0];
const FIELDS = [
  ['magic', 0, 15, 'Header string', '"SQLite format 3\\0" — every database starts with these 16 bytes'],
  ['psize', 16, 17, 'Page size', '0x1000 = 4096 bytes per page (big-endian)'],
  ['ver', 18, 19, 'Write / read version', '1 / 1 = legacy rollback journal; 2 / 2 means WAL'],
  ['resv', 20, 20, 'Reserved bytes per page', '0 — encryption and checksum VFSes put data here'],
  ['frac', 21, 23, 'Payload fractions', '64 / 32 / 32 — fixed; decide when cells spill to overflow pages'],
  ['chg', 24, 27, 'File change counter', '2 — bumped on every commit in rollback mode'],
  ['npg', 28, 31, 'Database size', '2 pages (valid because version-valid-for matches)'],
  ['free', 32, 39, 'Freelist trunk · count', '0 · 0 — no free pages yet'],
  ['cookie', 40, 43, 'Schema cookie', '1 — prepared statements expire when this changes'],
  ['fmt', 44, 47, 'Schema format', '4 — descending indexes and boolean literals allowed'],
  ['cache', 48, 51, 'Default cache size', '0 — suggestion for PRAGMA cache_size'],
  ['vac', 52, 55, 'Largest root page', '0 — non-zero only in auto-vacuum databases'],
  ['enc', 56, 59, 'Text encoding', '1 = UTF-8 (2 = UTF-16le, 3 = UTF-16be)'],
  ['uver', 60, 63, 'user_version', '0 — yours to use for schema migrations'],
  ['incr', 64, 67, 'Incremental vacuum', '0 — off'],
  ['appid', 68, 71, 'application_id', '0 — lets a file declare its application format'],
  ['zero', 72, 91, 'Reserved for expansion', '20 bytes, must be zero'],
  ['vvf', 92, 95, 'Version-valid-for', '2 — equals the change counter, so the size field is trusted'],
  ['lib', 96, 99, 'SQLITE_VERSION_NUMBER', '0x002E99B1 = 3054001, written by SQLite 3.54.1'],
  ['btype', 100, 100, 'B-tree page type', '0x0D = leaf table b-tree page (this is sqlite_schema)'],
  ['fb', 101, 102, 'First freeblock', '0 — no freeblocks on this page'],
  ['ncell', 103, 104, 'Cell count', '1 cell: the CREATE TABLE row for "lesson"'],
  ['cstart', 105, 106, 'Cell content area', '0x0F99 = byte 3993; cells grow from the end of the page'],
  ['frag', 107, 107, 'Fragmented free bytes', '0'],
  ['cptr', 108, 109, 'Cell pointer array', '[0] = 3993 — offset of the one cell'],
  ['free2', 110, 127, 'Unallocated space', 'zeros all the way to byte 3993'],
];
const fieldOf = i => FIELDS.find(f => i >= f[1] && i <= f[2]);
function hexRows(per) {
  const rows = [];
  for (let r = 0; r < 128 / per; r++) {
    const bytes = [], ascii = [];
    for (let c = 0; c < per; c++) {
      const i = r * per + c, b = HEADER[i], f = fieldOf(i), fi = FIELDS.indexOf(f);
      const cls = `b f-${f[0]}${fi % 2 ? ' alt' : ''}${b === 0 ? ' z' : ''}`;
      bytes.push(`<span class="${cls}" data-f="${f[0]}">${b.toString(16).padStart(2, '0').toUpperCase()}</span>`);
      ascii.push(`<span class="${cls}" data-f="${f[0]}">${b >= 32 && b < 127 ? esc(String.fromCharCode(b)) : '.'}</span>`);
    }
    rows.push(`<div class="hx-row"><span class="hx-off">${(r * per).toString(16).padStart(4, '0').toUpperCase()}</span><span class="hx-bytes">${bytes.join('')}</span><span class="hx-ascii">${ascii.join('')}</span></div>`);
  }
  return rows.join('');
}
function hexPlate() {
  const legend = FIELDS.map(f => `<li><button type="button" data-f="${f[0]}" aria-describedby="hx-readout"><span class="lo">${f[1] === f[2] ? pad3(f[1]) : `${pad3(f[1])}–${pad3(f[2])}`}</span><span class="ln">${esc(f[3])}</span></button></li>`).join('');
  const fieldData = Object.fromEntries(FIELDS.map(f => [f[0], [f[1], f[2], f[3], f[4]]]));
  return `<figure class="hexplate" aria-label="The first 128 bytes of a real database, decoded">
  <div class="hx-head"><span>Page 1</span><span>lesson.db</span><span>4096 B</span><span>SQLite 3.54.1</span>${barcode('PAGE1-LESSONDB', 14)}</div>
  <div class="hx-grid hx-16" aria-hidden="true">${hexRows(16)}</div>
  <div class="hx-grid hx-8" aria-hidden="true">${hexRows(8)}</div>
  <p class="hx-readout" id="hx-readout"><span class="ro-off">000–015</span><span class="ro-name">Header string</span><span class="ro-val">"SQLite format 3\\0"</span></p>
  <ol class="hx-legend" aria-label="Byte fields: point at one to highlight its bytes">${legend}</ol>
  <script type="application/json" id="hx-fields">${JSON.stringify(fieldData).replace(/</g, '\\u003c')}</script>
</figure>`;
}
const HX_RULES = FIELDS.map(f => `.hexplate[data-f="${f[0]}"] .f-${f[0]}`).join(',') + '{background:var(--lime);color:var(--lime-ink)!important}';

// ---------- workbench (Phase 05 specimen) ----------
const CMDS = [
  ['wb-1', 'Toolchain (WSL2 Ubuntu or any Linux)', `sudo apt update
sudo apt install build-essential tcl-dev gdb valgrind fossil rr`],
  ['wb-2', 'Canonical source with Fossil', `mkdir -p ~/sqlite && cd ~/sqlite
fossil clone https://sqlite.org/src sqlite.fossil
mkdir src && cd src && fossil open ../sqlite.fossil`],
  ['wb-3', 'Debug build, out of tree', `mkdir -p ~/sqlite/bld && cd ~/sqlite/bld
CFLAGS="-O0 -g -DSQLITE_DEBUG -DSQLITE_ENABLE_EXPLAIN_COMMENTS -DSQLITE_ENABLE_TREETRACE -DSQLITE_ENABLE_WHERETRACE -DSQLITE_ENABLE_STMT_SCANSTATUS -DSQLITE_ENABLE_DBSTAT_VTAB -DSQLITE_ENABLE_DBPAGE_VTAB -DSQLITE_ENABLE_BYTECODE_VTAB" ../src/configure
make sqlite3 testfixture`],
  ['wb-4', 'First session in the debugger', `gdb --args ./sqlite3 /tmp/lesson.db
(gdb) break sqlite3VdbeExec
(gdb) run
sqlite> CREATE TABLE t(x); INSERT INTO t VALUES(1); SELECT * FROM t;
(gdb) bt`],
  ['wb-5', 'Run the developer tests', `cd ~/sqlite/bld
make devtest
# or one file at a time:
./testfixture ../src/test/select1.test`],
];
function workbench() {
  return CMDS.map(([id, title, code]) => {
    const html = esc(code).split('\n').map(l => l.startsWith('#') ? `<span class="c">${l}</span>` : l).join('\n');
    const copyText = code.split('\n').filter(l => !l.startsWith('(gdb)') && !l.startsWith('sqlite>')).join('\n');
    return `<div class="cmd"><div class="cmd-h"><h4>${esc(title)}</h4><button type="button" class="copy" data-target="${id}" aria-label="Copy: ${esc(title)}">${ICON.copy}<span class="lbl">Copy</span></button></div><pre id="${id}" data-copy="${esc(copyText)}"><code>${html}</code></pre></div>`;
  }).join('');
}

// ---------- study sections (the seven-part format; data in src/sections/) ----------
const recorded = JSON.parse(readFileSync(join(HERE, 'sections', 'recorded.json'), 'utf8'));
const PIN = 'https://github.com/anudeep512/sqlite-ascendency/blob/60cc07c577458a1705bf93ae9e2060647d1e580b/';
const LANG = { c: 'C', sql: 'SQL', py: 'Python', sh: 'Shell' };
const RUN = { sql: '"$BUILD/sqlite3" :memory: < eg.sql', py: 'python3 eg.py', sh: 'bash eg.sh' };
// Section text may use a few inline tags; everything else is escaped.
const rich = t => String(t).replace(/&(?!(?:[a-z]+|#\d+);)/g, '&amp;').replace(/<(?!\/?(?:code|em|strong|sup|sub)>)/g, '&lt;');
const block = t => esc(t.replace(/^\n+/, '').trimEnd());
const answer = (label, a) => `<details class="ans"><summary>${label}${ICON.chev}</summary><p>${rich(a)}</p></details>`;
function studySection(n, x, i) {
  const id = `${n}.${i + 1}`, rec = recorded[id], uid = `eg-${n}-${i + 1}`;
  if (!rec) throw new Error(`no recorded example for ${id}: run check-sections.mjs --write ${n}`);
  const run = x.eg.lang === 'c' ? (x.eg.api ? 'cc -I"$BUILD" eg.c "$BUILD/sqlite3.c" -o eg -lpthread -ldl -lm && ./eg' : 'cc eg.c -o eg -lpthread && ./eg') : RUN[x.eg.lang];
  const usesBuild = /\$BUILD/.test(run + x.eg.code);
  const part = (k, name, body, tk = '') => `<section class="pt"><h5><span class="pn">${k}</span>${name}${tk}</h5>${body}</section>`;
  const tk = (k, what) => tick(`s:${n}:${i}:${k}`, `Done: ${what} ${id}`);
  const refs = x.deeper.map(d => `<li><span class="ty">${d.kind}</span><div>${ext(d.url, esc(d.title))}<p class="wh"><b>Read:</b> ${rich(d.where)}</p><p>${rich(d.get)}</p>${d.note ? `<p class="nt">${esc(d.note)}</p>` : ''}</div></li>`).join('');
  return `<li class="st-sec"><details${i === 0 ? ' open' : ''}><summary><span class="st-n">${id}</span><div class="st-t"><h4>${esc(x.t)}</h4><span>${rich(x.q)}</span></div>${ICON.chev}</summary>
  <div class="st-b">
    ${part(1, 'The question', `<p class="big">${rich(x.q)}</p>`)}
    ${part(2, 'Why it matters', `<p>${rich(x.why)}</p>`)}
    ${part(3, 'The idea', `${x.idea.map(p => `<p>${rich(p)}</p>`).join('')}
      <pre class="fig" tabindex="0" role="img" aria-label="Diagram: ${esc(x.t)}">${block(x.fig)}</pre>
      <div class="cmd"><div class="cmd-h"><h6>Try it: eg.${x.eg.lang}</h6><button type="button" class="copy" data-target="${uid}" aria-label="Copy the ${LANG[x.eg.lang]} example">${ICON.copy}<span class="lbl">Copy</span></button></div><pre id="${uid}" tabindex="0"><code>${block(x.eg.code)}</code></pre>
      <div class="cmd-h"><h6>Run it in an empty folder</h6></div><pre tabindex="0"><code>${esc(run)}</code></pre>
      <div class="cmd-h"><h6>It prints</h6></div><pre class="outp" tabindex="0"><code>${esc(rec.out)}</code></pre></div>
      ${usesBuild ? '<p class="fine2"><code>$BUILD</code> is the folder where you built SQLite. The commands are in <a class="xl" href="#/s/fd/05">topic P05</a>.</p>' : ''}`)}
    ${part(4, 'Build it', `<p>${rich(x.build.task)}</p>
      <div class="io"><div><h6>Input</h6><pre tabindex="0">${block(x.build.in)}</pre></div><div><h6>Expected result</h6><pre tabindex="0">${block(x.build.out)}</pre></div></div>
      <details class="ans"><summary>Hints${ICON.chev}</summary><ul>${x.build.hints.map(h => `<li>${rich(h)}</li>`).join('')}</ul></details>`, tk('b', 'built'))}
    ${part(5, 'Compare with the real code', `<p class="src">${ext(`${PIN}${x.cmp.f}#L${rec.line}`, `<code>${esc(x.cmp.f)}</code>, line ${rec.line}`)}: <code>${esc(cmpName(x.cmp.fn))}</code></p><p>${rich(x.cmp.q)}</p>${answer('Answer', x.cmp.a)}`, tk('c', 'compared'))}
    ${part(6, 'Check yourself', `<ol class="ck">${x.check.map(([q, a]) => `<li><p>${rich(q)}</p>${answer('Answer', a)}</li>`).join('')}</ol>`, tk('k', 'checked'))}
    ${part(7, 'Go deeper', `<ul class="refl">${refs}</ul>`)}
  </div></details></li>`;
}
const cmpName = f => f.replace(/^static (?:int|void) /, '').replace(/^(?:int|void) \*?/, '').replace(/\($/, '').replace(/^#+ (?!define)/, '').replace(/: $/, '');

// ---------- dossiers ----------
const ORDER = phases.map(p => p.num);
function dossier(p, idx) {
  const n = p.num, s = secOf[n];
  const readLi = slug => { const d = docMap.get(slug); const t = d ? d.title : slug; return `<li>${tick(`r:${n}:${slug}`, `Read: ${esc(t)}`)}${ext(docUrl(slug), esc(t))}</li>`; };
  const code = p.code.map(([path, what], i) => path.startsWith('(')
    ? `<li><span class="nb" aria-hidden="true"></span><div><p class="src">${esc(path)}</p><p class="what">${what}</p></div></li>`
    : `<li>${tick(`c:${n}:${i}`, `Studied: ${esc(strip(path))}`)}<div><p class="src">${sourceLabel(path)}</p><p class="what">${what}</p></div></li>`).join('');
  const nSrc = p.code.filter(c => !c[0].startsWith('(')).length;
  const exs = p.ex.map(([tier, title, body], i) => `<li>${tick(`x:${n}:${i}`, `Done: exercise ${n}.${i + 1}`)}<details><summary><span class="tier ${tier}">${TIER[tier]}</span><span class="ex-t">${title}</span>${ICON.chev}</summary><p>${body}</p></details></li>`).join('');
  const checks = p.check.map((q, i) => `<li>${tick(`q:${n}:${i}`, `Answered: checkpoint ${n}.${i + 1}`)}<p>${q}</p></li>`).join('');
  const further = p.further.map(([type, t, u, note]) => `<li><span class="ty">${esc(type)}</span><div>${ext(u, esc(t))}${note ? `<p>${note}</p>` : ''}</div></li>`).join('');
  const prev = phases[idx - 1], next = phases[idx + 1];
  const specimen = n === '12' ? `<section class="ds-sec"><h3>Specimen · page 1, decoded</h3>${hexPlate()}</section>`
    : n === '05' ? `<section class="ds-sec"><h3>Workbench · copy and run</h3><div class="cmds">${workbench()}</div></section>` : '';
  return `<article class="dossier" id="d${n}" aria-labelledby="d${n}-h" hidden>
  <header class="ds-bar"><span>P${n}</span><span>${esc(s.name)}</span><span class="ds-pct" data-pp="${n}">0%</span><button type="button" class="ds-x" data-close aria-label="Close topic, back to the ${esc(s.name)} map">${ICON.close}</button></header>
  <div class="ds-scroll">
    <div class="ds-hero">
      <h2 id="d${n}-h" tabindex="-1">${esc(p.title)}</h2>
      <p class="ds-obj">${p.objective}</p>
      <div class="ds-meter"><span class="ds-track" aria-hidden="true"><span class="ds-fill" data-pf="${n}"></span></span><output data-pp="${n}">0%</output><span class="vh"> complete</span></div>
    </div>
    <section class="ds-sec"><h3>Study sections <span class="n">${p.sections.length}</span></h3><ol class="study">${p.sections.map((x, i) => studySection(n, x, i)).join('')}</ol></section>
    ${specimen}
    <details class="further extra"><summary>More practice <span class="n">${p.ex.length + p.check.length}</span><span class="opt">harder exercises, and questions on the whole topic</span>${ICON.chev}</summary><div>
      <h3>Exercises</h3><ol class="exs">${exs}</ol>
      <h3>Questions on the whole topic</h3><ol class="rows checks">${checks}</ol></div></details>
    <details class="further extra"><summary>Reference <span class="n">${p.read.length + p.skim.length + nSrc}</span><span class="opt">sqlite.org pages and source files, for looking things up</span>${ICON.chev}</summary><div>
      <h3>sqlite.org pages</h3><ul class="chips">${p.read.map(r => readLi(r[0])).join('')}</ul>${p.skim.length ? `<details class="skim"><summary>+ ${p.skim.length} more ${ICON.chev}</summary><ul class="chips">${p.skim.map(readLi).join('')}</ul></details>` : ''}
      <h3>Source files</h3><ul class="rows">${code}</ul></div></details>
    ${p.further.length ? `<details class="further"><summary>More to explore <span class="n">${p.further.length}</span><span class="opt">talks, articles and projects</span>${ICON.chev}</summary><ul>${further}</ul></details>` : ''}
    <nav class="ds-nav" aria-label="Neighbouring topics">${prev ? `<a href="#/s/${secOf[prev.num].id}/${prev.num}"><span>Previous · P${prev.num}</span><b>${esc(shortTitle(prev.title))}</b></a>` : ''}${next ? `<a class="next" href="#/s/${secOf[next.num].id}/${next.num}"><span>Next · P${next.num}</span><b>${esc(shortTitle(next.title))}</b></a>` : ''}</nav>
  </div>
</article>`;
}

// ---------- sheets ----------
function routeSheet() {
  const body = `<ol class="route">${phases.map(p => { const s = secOf[p.num]; return `<li data-done="${p.num}"><a href="#/s/${s.id}/${p.num}"><span class="rt-n">P${p.num}</span><span class="rt-t">${esc(p.title)}</span><span class="rt-s">${esc(s.name)}</span><span class="rt-bar" aria-hidden="true"><span class="bar-fill" data-pf="${p.num}"></span></span><span class="rt-p" data-pp="${p.num}">0%</span></a></li>`; }).join('')}</ol>`;
  return `<section class="sheet" id="sh-route" aria-labelledby="sh-route-h" hidden>
  <header class="sh-bar"><h2 id="sh-route-h" tabindex="-1">Route</h2><span>${phases.length} topics</span><button type="button" class="ds-x" data-close-sheet aria-label="Close route">${ICON.close}</button></header>
  <div class="sh-body">
    <p class="sh-title">Top to bottom</p>
    <p class="sh-lede">The order to take the topics in. Each one opens on its component’s map. Tick as you go: the percentages here, on the model and in the top bar all move together.</p>
    ${body}

  </div>
</section>`;
}
function archiveSheet() {
  const groups = phases.map(p => {
    const ds = docs.filter(d => d[2] === p.num);
    if (!ds.length) return '';
    return `<div class="lib-group"><h3><a href="#/s/${secOf[p.num].id}/${p.num}">P${p.num} ${esc(shortTitle(p.title))}</a><span>${ds.length}</span></h3><ul>${ds.map(([slug, title]) => `<li data-slug="${esc(slug)}"><span class="st" aria-hidden="true"></span><a href="${esc(docUrl(slug))}" target="_blank" rel="noopener">${esc(title)}<span class="vh"> (opens in a new tab)</span></a><span class="vh lib-state">, not read yet</span></li>`).join('')}</ul></div>`;
  }).join('');
  return `<section class="sheet" id="sh-archive" aria-labelledby="sh-archive-h" hidden>
  <header class="sh-bar"><h2 id="sh-archive-h" tabindex="-1">Archive</h2><span>Read <output id="lib-count">0 / ${docs.length}</output></span><button type="button" class="ds-x" data-close-sheet aria-label="Close archive">${ICON.close}</button></header>
  <div class="sh-body">
    <p class="sh-title">Every sqlite.org document</p>
    <p class="sh-lede">All ${docs.length}, grouped by the topic that owns them. A square fills when you tick the document inside a topic.</p>
    <div class="lib" style="margin-top:28px">${groups}</div>
  </div>
</section>`;
}
function outpostSheet() {
  const yours = projects.filter(p => p[9] === 'yours').length;
  const rows = projects.map(([id, name, pitch, hard, ph, , diff, ms, refs, src]) => {
    const ticks = Array.from({ length: 5 }, (_, i) => `<i class="${i < diff ? 'on' : ''}"></i>`).join('');
    return `<li class="cap" data-src="${src}" id="${id.toLowerCase()}"><details>
      <summary><span class="cp-id">${id}</span><h3 class="cp-name">${esc(name)}</h3>
        <span class="cp-diff"><span class="vh">Difficulty ${diff} of 5</span><span class="dt${diff === 5 ? ' max' : ''}" aria-hidden="true">${ticks}</span></span>
        <span class="cp-ph" aria-label="Builds on topics ${ph.join(', ')}">${ph.map(n => `<span>P${n}</span>`).join('')}</span>
        <output class="cp-count">0%</output>${ICON.chev}</summary>
      <div class="cp-body">
        <div><p class="cp-pitch">${pitch}</p><p class="cp-hard"><b>Hard part.</b> ${hard}</p></div>
        <div class="cp-side"><h4>Milestones</h4><ol class="rows">${ms.map((m, i) => `<li>${tick(`m:${id}:${i}`, `Milestone ${i + 1} of ${id} done`)}<p>${m}</p></li>`).join('')}</ol>
        <h4>Prior art</h4><ul class="refs">${refs.map(([t, u]) => `<li>${ext(u, esc(t))}</li>`).join('')}</ul></div>
      </div></details></li>`;
  }).join('');
  return `<section class="sheet" id="sh-outposts" aria-labelledby="sh-outposts-h" hidden>
  <header class="sh-bar"><h2 id="sh-outposts-h" tabindex="-1">Outposts</h2><span>Milestones <output id="cap-pct">0%</output></span><button type="button" class="ds-x" data-close-sheet aria-label="Close outposts">${ICON.close}</button></header>
  <div class="sh-body">
    <p class="sh-title">Capstone builds</p>
    <ol class="caps">${rows}</ol>
  </div>
</section>`;
}

// ---------- engine scene labels & tray ----------
const nodes = SECTORS.map(s => `<a class="node${s.kind === 'orbit' ? ' sat' : ''}" href="#/s/${s.id}" data-go="#/s/${s.id}" data-s="${s.id}"><span>${esc(s.name)}</span><span class="nd-p" data-sp="${s.id}">0%</span></a>`).join('');
const tray = SECTORS.map(s => `<a class="tcard" href="#/s/${s.id}" data-go="#/s/${s.id}"><span class="tc-h"><span>${esc(s.name)}</span><span class="tc-kind" data-sp="${s.id}">0%</span></span><span class="tc-thumb" data-s="${s.id}" aria-hidden="true"></span><span class="tc-go" aria-hidden="true">${ICON.arrow}</span></a>`).join('');

const DATA = {
  title: TITLE, docCount: docs.length, order: ORDER,
  phases: Object.fromEntries(phases.map(p => [p.num, { t: shortTitle(p.title), s: secOf[p.num].id }])),
  sectors: SECTORS.map(({ id, name, kind, motif, role, phases: ph, files }) => ({ id, name, kind, motif, role, phases: ph, files })),
};

// ---------- assemble ----------
const fontsCss = readFileSync(join(HERE, 'fonts.css'), 'utf8').trim();
const css = readFileSync(join(HERE, 'atlas.css'), 'utf8').replace('/*__FONTS__*/', fontsCss).replace('/*__HXRULES__*/', HX_RULES);
const js = readFileSync(join(HERE, 'client.js'), 'utf8');
const secTotal = phases.reduce((s, p) => s + p.sections.length, 0);
const exTotal = phases.reduce((s, p) => s + p.ex.length, 0);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${TITLE}</title>
<meta name="description" content="A 3D, hands-on atlas of SQLite: every engine component, ${phases.length} topics, all ${docs.length} sqlite.org documents, ${secTotal} short study sections, ${exTotal} exercises and ${projects.length} capstone builds.">
<meta name="theme-color" content="#000000">
<link rel="preload" href="fonts/Archivo-normal-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="fonts/MartianMono-normal-latin.woff2" as="font" type="font/woff2" crossorigin>
<style>${css}</style>
<noscript><style>.scene,.hud,.bbar,.sector{display:none!important}.panel{position:static;transform:none;visibility:visible;width:auto;margin:56px 8px 8px}.dossier[hidden],.sheet[hidden]{display:flex!important}.sheet{position:static;margin:8px}body{overflow:auto}</style></noscript>
</head>
<body>
<a class="skip" href="#/route">Skip to the topic list</a>
<header class="top">
  <a class="tb-home" href="#/" aria-label="Engine overview">${ICON.target}</a>
  <h1 class="tb-title"><span class="main">SQLite</span><span class="sub">Engine atlas</span></h1>
  <p class="tb-pct"><span class="lbl">Complete</span><output id="g-pct">0.0%</output></p>
  <nav class="tb-btns" aria-label="Sections">
    <a class="tb-btn" href="#/route" data-go="#/route">${ICON.route}<span class="lbl">Route</span></a>
    <a class="tb-btn" href="#/outposts" data-go="#/outposts">${ICON.outpost}<span class="lbl">Outposts</span></a>
    <div class="save-wrap">
      <button type="button" class="tb-btn" id="save-btn" aria-expanded="false" aria-controls="save-panel">${ICON.save}<span class="lbl">Save</span><span class="vh"> progress</span></button>
      <div class="save-panel" id="save-panel" hidden>
        <p>Ticks live in this browser only. Export a copy to back them up or move them.</p>
        <button type="button" id="pm-export">Export <span>.json</span></button>
        <label for="pm-import">Import <span>.json</span><input type="file" id="pm-import" accept="application/json,.json"></label>
        <button type="button" id="pm-reset" class="danger">Clear all ticks</button>
        <p class="status" id="pm-status" role="status"></p>
      </div>
    </div>
  </nav>
</header>

<div class="hud" aria-hidden="true">
  <div class="ruler" id="ruler"><div class="rl-strip" id="rl-strip"></div><span class="rl-c"></span></div>
  <div class="hud-chips"><span class="chip"><b>Zoom</b><output id="h-zoom">50%</output></span><span class="chip"><b>X</b><output id="h-x">-0</output></span><span class="chip"><b>Y</b><output id="h-y">0</output></span><span class="chip"><b>R</b><output id="h-r">000°</output></span></div>
</div>

<main id="main">
<section class="scene" id="scene" aria-label="The SQLite engine as a 3D model. Each layer and orbiting module opens its map.">
  <div class="stage">
    <canvas id="gl" aria-hidden="true"></canvas>
    <div class="decal" id="decal" aria-hidden="true">${splat(1729)}</div>
    <div class="xhair" id="xhair" aria-hidden="true">${ICON.xhair}</div>
    <div class="labels" id="labels">${nodes}</div>
    <p class="scene-help">Drag to rotate · scroll to zoom · pick a layer</p>
  </div>
  <div class="tray" id="tray" hidden>${tray}</div>
  <div class="bbar" id="bb-engine">
    <a class="bb" id="resume-btn" href="#/" data-go="#/"><span class="t">Resume</span>${ICON.arrow}</a>
    <button type="button" class="bb" id="tray-btn" aria-expanded="false" aria-controls="tray"><span class="t">All components</span>${ICON.up}</button>
  </div>
</section>

<section class="sector" id="sector" aria-labelledby="sec-h" hidden>
  <div class="board-wrap" id="board-wrap"><div class="board" id="board"></div></div>
  <div class="sec-info"><h2 id="sec-h" tabindex="-1">Sector</h2><p class="role" id="sec-role"></p><p class="meta"><span id="sec-n">0 topics</span><span><output id="sec-p" data-sp="api">0%</output> complete</span></p></div>
  <p class="sec-help">Drag to pan · pick a marker<br>Diamonds open source files</p>
  <div class="dd" id="dd-topics" hidden></div>
  <div class="dd" id="dd-map" hidden></div>
  <div class="bbar bb-sector" id="bb-sector" hidden>
    <a class="bb ghost" href="#/" aria-label="Back to the engine">${ICON.back}<span class="t">Engine</span></a>
    <button type="button" class="bb" aria-expanded="false" aria-controls="dd-topics"><span class="t">Topics</span>${ICON.up}</button>
    <button type="button" class="bb" id="bb-map" aria-expanded="false" aria-controls="dd-map"><span class="t">Map</span>${ICON.up}</button>
  </div>
</section>

<aside class="panel" id="panel" aria-label="Topic dossier">
${phases.map(dossier).join('\n')}
</aside>

${routeSheet()}
${outpostSheet()}
</main>
<script type="application/json" id="atlas-data">${JSON.stringify(DATA).replace(/</g, '\\u003c')}</script>
<script>${js}</script>
</body>
</html>
`;

writeFileSync(join(ROOT, 'index.html'), html);
const furtherTotal = phases.reduce((s, p) => s + p.further.length, 0);
console.log(`index.html written: ${(html.length / 1024).toFixed(0)} KB · topics ${phases.length} · sectors ${SECTORS.length} · docs ${docs.length} · exercises ${exTotal} · further reading ${furtherTotal} · capstones ${projects.length}`);
