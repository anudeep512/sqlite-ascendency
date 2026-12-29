// Sections for topics P19 to P21. Shape documented in ../../README.md.
import { book, paper, doc, post, luke, ci } from './refs.mjs';
const r = String.raw;
export default {
'19': [
{
  t: 'Count the work, not the seconds',
  q: 'How can you tell whether a change made a query faster when each run gives a different time?',
  why: 'Timings jump around because of other programs, heat and caches. A 1% improvement disappears in that noise. SQLite has become much faster through hundreds of changes that small, which is possible only if you measure something steady.',
  idea: ['Count something that does not vary. The number of <strong>bytecode instructions</strong> a query runs is the same every time, and SQLite counts it for you. For changes in the C code, count <strong>CPU instructions</strong> with Cachegrind.', 'Use the count to compare, and the clock at the end to confirm. Fewer steps with the same time means that you improved the wrong thing.'],
  fig: r`
question                       measure
is the plan better?            VM steps, rows scanned, sorts
is the C code better?          CPU instructions (cachegrind)
does the user notice?          time, many runs, take the best`,
  eg: { lang: 'c', api: true, code: r`
#include <stdio.h>
#include "sqlite3.h"
static sqlite3 *db;
static void measure(const char *zName, const char *zSql){
  sqlite3_stmt *s;
  sqlite3_prepare_v2(db, zSql, -1, &s, 0);
  while( sqlite3_step(s)==SQLITE_ROW ){}
  printf("%-14s %8d VM steps %7d rows scanned %3d sorts\n", zName,
    sqlite3_stmt_status(s, SQLITE_STMTSTATUS_VM_STEP, 0),
    sqlite3_stmt_status(s, SQLITE_STMTSTATUS_FULLSCAN_STEP, 0),
    sqlite3_stmt_status(s, SQLITE_STMTSTATUS_SORT, 0));
  sqlite3_finalize(s);
}
int main(void){
  const char *q = "SELECT b FROM t WHERE a=7 ORDER BY b";
  sqlite3_open(":memory:", &db);
  sqlite3_exec(db, "CREATE TABLE t(a,b);"
    "WITH RECURSIVE n(i) AS (VALUES(1) UNION ALL SELECT i+1 FROM n WHERE i<10000)"
    "INSERT INTO t SELECT i%100, i*7919%10007 FROM n", 0, 0, 0);
  measure("no index", q); measure("again", q);
  sqlite3_exec(db, "CREATE INDEX i1 ON t(a)", 0, 0, 0);   measure("index (a)", q);
  sqlite3_exec(db, "CREATE INDEX i2 ON t(a,b)", 0, 0, 0); measure("index (a,b)", q);
  return sqlite3_close(db);
}` },
  build: {
    task: 'Find out how noisy your own machine is, then make one real improvement and prove it both ways.',
    in: r`one query that runs for about 0.5 s, 30 times
a change of your choice: an index, a rewrite, or -O2 to -O3`,
    out: r`clock: min, median, max before and after
count: VM steps, or instructions from
       valgrind --tool=cachegrind ./a.out
one sentence: is the change larger than the noise?`,
    hints: ['Report the minimum. Noise can only add time.', 'If before and after overlap, you have not shown anything yet.', 'SQLite’s own benchmark is <code>test/speedtest1.c</code>.'],
  },
  cmp: { f: 'src/vdbeapi.c', fn: 'int sqlite3_stmt_status', q: 'Most counters are read from an array. Which one is computed in a completely different way?', a: 'SQLITE_STMTSTATUS_MEMUSED. It runs the function that deletes a statement, in a mode that only adds up the sizes and frees nothing.' },
  check: [
    ['Why is the minimum time better than the average?', 'Disturbances only make a run slower, so the minimum is closest to the true cost.'],
    ['When does an instruction count mislead?', 'When waiting dominates: cache misses, disk reads or fsync.'],
    ['Which single counter shows that an index is missing?', 'Rows scanned by a full scan (FULLSCAN_STEP) being much larger than the rows returned.'],
  ],
  deeper: [
    doc('cpu.html', 'Measuring and Reducing CPU Usage in SQLite', '§2.3, §2.4 and §4', 'The author’s own method, and why small steps add up.'),
    ci('optimization', 'Ch. 30 "Optimization", section 30.1', 'Benchmarks and profilers, with two worked examples after it.'),
  ],
},
{
  t: 'Why bulk inserts are slow, and how to fix it',
  q: 'Why does loading 100,000 rows take minutes in one program and under a second in another?',
  why: 'It is the most common SQLite performance problem, and usually one line fixes it.',
  idea: ['Without BEGIN, <strong>every INSERT is its own transaction</strong>, and every transaction must wait for the disk several times. The disk is the slow part, not SQLite.', 'So put many inserts in a single transaction. After that, prepare the statement once and reuse it, insert in key order, and create indexes after loading. The first step gives by far the most.'],
  fig: r`
autocommit:   insert sync sync sync | insert sync sync sync | ...
one BEGIN:    insert insert insert insert ... | sync sync sync

changes to the header's counter:  N          versus  1`,
  eg: { lang: 'py', code: r`
import sqlite3
counter = lambda: int.from_bytes(open("b.db","rb").read(28)[24:28], "big")
db = sqlite3.connect("b.db", isolation_level=None)
db.execute("PRAGMA synchronous=OFF")      # keep the demo quick
db.execute("CREATE TABLE t(id INTEGER PRIMARY KEY, x)")
rows = [(f"row {i}",) for i in range(1000)]
def load(label):
    before = counter()
    for r in rows: db.execute("INSERT INTO t(x) VALUES(?)", r)
    if db.in_transaction: db.execute("COMMIT")
    print(f"{label:<18} 1000 rows, {counter()-before:>4} commits")
load("autocommit")
db.execute("BEGIN"); load("one transaction")` },
  build: {
    task: 'Load 1,000,000 rows into a table with two indexes, and measure what each improvement gives.',
    in: r`CREATE TABLE t(id INTEGER PRIMARY KEY, name TEXT, score REAL)
indexes on name and on score`,
    out: r`step | seconds | rows per second
1 autocommit (measure 1,000 rows only, then estimate)
2 one transaction
3 + one prepared statement
4 + indexes created after loading
5 + journal_mode=WAL, synchronous=NORMAL`,
    hints: ['Do the steps one at a time, or you will not know which one helped.', 'Random index keys jump around the tree. That is why creating the index afterwards, from sorted data, is faster.', 'For step 3, check that you call <code>sqlite3_reset()</code> and not prepare again.'],
  },
  cmp: { f: 'src/vdbeaux.c', fn: 'int sqlite3VdbeHalt', q: 'This runs at the end of every statement. Which test decides whether it also commits?', a: 'db->autoCommit must be on, and this must be the only statement still writing. BEGIN switches autoCommit off, so statements inside a transaction end without a commit.' },
  check: [
    ['What does BEGIN actually change?', 'It turns off autocommit. Locks are normally taken later, at the first read or write.'],
    ['Why is the index faster to build afterwards?', 'SQLite sorts all the keys and writes the index pages in order, almost full.'],
    ['Should you load a billion rows in one transaction?', 'Usually in batches. One huge transaction blocks others for a long time and makes a large journal or WAL.'],
  ],
  deeper: [
    doc('atomiccommit.html', 'Atomic Commit In SQLite', '§3 "Single File Commit"', 'Exactly what you pay for on each commit.'),
    luke('dml/insert', 'Ch. "Insert, Delete and Update", section "Insert"', 'What each additional index costs, with a chart.'),
    book('dbi', 'Ch. 4 "Implementing B-Trees", heading "Bulk Loading"', 'Building a tree from sorted data.'),
  ],
},
],
'20': [
{
  t: 'What should a replica copy?',
  q: 'To keep a second copy of a database up to date, should you send it the SQL, the rows or the pages?',
  why: 'rqlite, dqlite, Litestream and LiteFS give different answers. Once you know the three choices, you can predict each tool’s strengths and limits without reading its documentation.',
  idea: ['<strong>Send the SQL.</strong> Small messages, but each copy must reach the same result. <code>random()</code> and the current time break this. <strong>Send the pages.</strong> Every copy is byte for byte the same, whatever the SQL was, but one changed byte sends a whole page. <strong>Send the rows.</strong> In between: small and exact, but it needs primary keys, and schema changes are difficult.'],
  fig: r`
app
 | SQL                  <-- rqlite sends this
parser, planner, VM
 | rows                 <-- the session extension sends this
B-tree and pager
 | pages                <-- Litestream and LiteFS send this
disk`,
  eg: { lang: 'py', code: r`
import sqlite3, shutil
P = 4096
sql = ["INSERT INTO t(k,v) VALUES(1, random())",
       "UPDATE t SET v=v+1 WHERE id=500"]
db = sqlite3.connect("main.db")
db.execute("CREATE TABLE t(id INTEGER PRIMARY KEY, k, v)")
db.executemany("INSERT INTO t(k,v) VALUES(0,?)", ((i,) for i in range(5000)))
db.commit()
for name in ("by_sql.db", "by_page.db"): shutil.copy("main.db", name)
old = open("main.db","rb").read()
for s in sql: db.execute(s)
db.commit(); new = open("main.db","rb").read()
# replica 1: run the same SQL again
r1 = sqlite3.connect("by_sql.db"); [r1.execute(s) for s in sql]; r1.commit()
# replica 2: copy only the pages that changed
changed = [i for i in range(len(new)//P) if new[i*P:i*P+P] != old[i*P:i*P+P]]
with open("by_page.db","r+b") as f:
    for i in changed: f.seek(i*P); f.write(new[i*P:i*P+P])
rows = lambda f: sqlite3.connect(f).execute("SELECT * FROM t").fetchall()
print("by SQL:  sent", sum(map(len, sql)), "bytes, same data:", rows("by_sql.db")==rows("main.db"))
print("by page: sent", len(changed)*P, "bytes, same data:", rows("by_page.db")==rows("main.db"))` },
  build: {
    task: 'Build a very small Litestream: a program that follows the WAL file and keeps a second copy up to date.',
    in: r`main.db in WAL mode; a writer adds 10 rows per second
your program checks main.db-wal every 200 ms`,
    out: r`copy.db: integrity_check = ok at every moment
at most 1 second behind
stop the writer: row counts are equal`,
    hints: ['Use your WAL reader from topic 14, and apply only up to the last commit frame.', 'What if a checkpoint restarts the log before you have read it? Hold a read transaction to prevent that.', 'New salts in the header mean that the log has started again.'],
  },
  cmp: { f: 'src/main.c', fn: 'int sqlite3WalDefaultHook', q: 'This hook runs after each commit in WAL mode. Why would a replication tool replace it?', a: 'By default it runs a checkpoint once the log reaches a certain size (1,000 pages). A replication tool wants to decide that itself, so that frames are not overwritten before they have been sent.' },
  check: [
    ['Which method needs no understanding of SQL at all?', 'Sending pages.'],
    ['What must a tool that sends SQL do about random() and datetime(\'now\')?', 'Replace them with fixed values before sending, or forbid them.'],
    ['Does replication replace backups?', 'No. A wrong DELETE is copied faithfully. You need to be able to go back to an earlier time.'],
  ],
  deeper: [
    book('dbi', 'Ch. 5 "Transaction Processing and Recovery", heading "Operation Versus Data Log"', 'The same choice inside a single database.'),
  ],
},
{
  t: 'Two people change the same data',
  q: 'Two copies were changed while they were apart. How do you find out whether the changes clash?',
  why: 'Offline apps, multi-writer databases and even git have to solve this. How finely you compare decides how often people are told about a conflict that is not real.',
  idea: ['If both sides changed different rows, both changes can stay. If they changed the same row, someone has to decide.', 'Comparing whole <strong>pages</strong> is simple, but rows that merely live on the same page look like a conflict. Comparing <strong>rows by primary key</strong> is more precise. SQLite’s session extension records the old and new values of each row. When a change is applied elsewhere, it checks that the old values are still there.'],
  fig: r`
start     row 1 = 10      row 2 = 20      (same page)
A sets    row 1 = 11
B sets                    row 2 = 22

by page:  both changed page 7      -> conflict (false alarm)
by row:   row 1 and row 2          -> no conflict, keep both`,
  eg: { lang: 'py', code: r`
import sqlite3, shutil
def read(f):
    raw = open(f,"rb").read()
    pages = {i: raw[i*4096:i*4096+4096] for i in range(1, len(raw)//4096)}
    return pages, dict(sqlite3.connect(f).execute("SELECT id, v FROM t"))
diff = lambda old, new: {k for k in old.keys()|new.keys() if old.get(k)!=new.get(k)}
def edit(src, dst, sql):
    shutil.copy(src, dst); c = sqlite3.connect(dst); c.execute(sql); c.commit()
db = sqlite3.connect("base.db")
db.execute("CREATE TABLE t(id INTEGER PRIMARY KEY, v)")
db.executemany("INSERT INTO t VALUES(?,?)", ((i, i*10) for i in range(1,2001)))
db.commit(); base = read("base.db")
def compare(label, a, b):
    edit("base.db", "a.db", a); edit("base.db", "b.db", b)
    A, B = read("a.db"), read("b.db")
    hit = lambda n: bool(diff(base[n], A[n]) & diff(base[n], B[n]))
    print(f"{label:<17} pages clash: {hit(0)!s:<6} rows clash: {hit(1)}")
up = "UPDATE t SET v={} WHERE id={}".format
compare("rows 1 and 2",    up(1,1), up(2,2))
compare("rows 1 and 2000", up(1,1), up(2,2000))
compare("the same row",    up(1,1), up(2,1))` },
  build: {
    task: 'Write <code>changeset(old, new)</code> and <code>apply(db, changes, on_conflict)</code> in Python. Each change holds the key, the old values and the new values.',
    in: r`base: {1:10, 2:20, 3:30}
A: row 1 -> 11, delete 3
B: row 1 -> 12, row 3 -> 33, insert 4 -> 40`,
    out: r`apply A's changes to B:
row 1: conflict (expected 10, found 12)
row 3: conflict (expected 30, found 33)
row 2 and row 4: untouched`,
    hints: ['There are four cases: the row is missing, the old values differ, the new key already exists, a constraint fails.', '<code>on_conflict</code> returns "skip", "replace" or "abort".', 'Check your work: applying a changeset and then its reverse gives the start again.'],
  },
  cmp: { f: 'ext/session/sqlite3session.c', fn: 'static int sessionConflictHandler', q: 'It calls your function with eType, or with eType+1. What is the difference?', a: 'It first looks for a row with the same primary key. If there is one, it reports DATA or CONFLICT. If there is none, it reports the next number: NOTFOUND or CONSTRAINT.' },
  check: [
    ['Why does the session extension need a declared PRIMARY KEY?', 'Without it, there is no way to say which row on the other side is the same one.'],
    ['Both sides ran v = v + 1 on the same row. What is lost if the last one wins?', 'One of the two additions. The stored values do not show what was meant.'],
    ['Is a page-level false alarm harmful?', 'The data stays correct, but one transaction has to be repeated without good reason.'],
  ],
  deeper: [
    doc('sessionintro.html', 'The Session Extension', '§2.1 "Changesets and Patchsets", §2.2 "Conflicts" and §3.2', 'The conflict types, and how to apply changes.'),
    book('dbi', 'Ch. 5 "Transaction Processing and Recovery", heading "Optimistic Concurrency Control"', 'Work first, check for clashes at the end.'),
    book('dsc', 'Ch. 18, sections 18.5 and 18.6', 'Timestamp and validation methods. Read alongside CMU 15-445 lecture #19.'),
  ],
},
],
'21': [
{
  t: 'Making a bug small',
  q: 'You have a 500-line script that shows a bug. How do you find the three lines that matter?',
  why: 'A small example is the best thing you can give a maintainer. SQLite’s authors do not usually accept patches from outside, but a short, clear bug report is often fixed quickly.',
  idea: ['Remove half and see whether the bug is still there. If it is, keep the smaller half. If not, try the other half, then smaller pieces. This is <strong>delta debugging</strong>, and a program can do it for you.', 'You need one exact test: "does this script still show <em>this</em> bug?" If the test is loose, you will end up with a small example of a different problem.'],
  fig: r`
60 lines          bug: yes
[ first 30 ]      bug: no
[ last 30 ]       bug: no      both halves are needed
remove 15 at a time, then 7, then 3, then 1
3 lines           bug: yes, and no line can be removed`,
  eg: { lang: 'py', code: r`
import sqlite3
noise = lambda i: [f"CREATE TABLE n{i}(a, b)", f"INSERT INTO n{i} VALUES({i}, 'x')",
                   f"CREATE INDEX i{i} ON n{i}(b)", f"UPDATE n{i} SET a=a+1"]
script = sum((noise(i) for i in range(14)), [])
script[9:9]   = ["CREATE TABLE t(k TEXT PRIMARY KEY, v)"]
script[23:23] = ["INSERT INTO t VALUES('1', 'one')"]
script[41:41] = ["INSERT INTO t VALUES(1.0, 'float')"]
script[50:50] = ["INSERT INTO t VALUES(1, 'int')"]
runs = 0
def shows_bug(lines):
    global runs; runs += 1
    db = sqlite3.connect(":memory:")
    try:
        for s in lines: db.execute(s)
    except sqlite3.Error as e: return "UNIQUE constraint failed: t.k" in str(e)
    return False
def shrink(lines):
    size = len(lines)//2
    while size:
        i, cut = 0, False
        while i < len(lines):
            rest = lines[:i] + lines[i+size:]
            if shows_bug(rest): lines, cut = rest, True
            else: i += size
        if not cut or size > 1: size //= 2
    return lines
assert shows_bug(script)
small = shrink(script)
print(f"{len(script)} statements -> {len(small)}, after {runs} runs")
print(*small, sep="\n")` },
  build: {
    task: 'Go one level further: shrink <em>inside</em> each statement, and write the result up as a report that somebody else can run.',
    in: r`any wrong result or crash: use a bug you planted yourself
in src/, or an old one from the SQLite forum`,
    out: r`report: version (SELECT sqlite_source_id()), the script,
what you got, what you expected, and why
the script runs with:  sqlite3 :memory: < bug.sql`,
    hints: ['Split a statement into tokens and use the same <code>shrink</code> on the list.', 'Most cuts give a syntax error. That simply counts as "bug not shown".', 'Check first that the bug is still there in the newest version.'],
  },
  cmp: { f: 'doc/writing-test-cases.md', fn: '### A complete example', q: 'Read the example test. What does the project expect besides the SQL that shows the problem?', a: 'The expected output, written in the same file next to each statement, so that the test can be run and checked by itself.' },
  check: [
    ['Why test for the exact error message and not just "an error"?', 'Otherwise removing a CREATE TABLE gives "no such table", which looks like success.'],
    ['When is the example minimal?', 'When removing any one piece makes the bug disappear.'],
    ['Why is a small example more likely to be fixed?', 'The cause is usually visible in it, and it can become a permanent test.'],
  ],
  deeper: [
    doc('testing.html', 'How SQLite Is Tested', '§5 "Regression Testing"', 'What happens to your report afterwards: a permanent test.'),
    paper('tlp', '§4', 'How researchers reduced and reported the bugs they found.'),
  ],
},
{
  t: 'Keeping your own changes',
  q: 'How do you keep a private change to SQLite and still take every new release?',
  why: 'SQLite is public domain, but it takes few outside patches. If you add a feature for yourself, you must carry it from release to release. Done badly, this becomes harder every time.',
  idea: ['Keep two branches. One, <strong>vendor</strong>, holds only untouched releases. The other, <strong>private</strong>, holds the release plus your changes.', 'When a new version appears, commit it to vendor and merge vendor into private. Git then knows which changes are yours and which are new. You are asked only where both touched the same lines.'],
  fig: r`
vendor    3.50 ---------> 3.51 ---------> 3.52
             \               \               \
private       +-- mine --------+-- merge ------+-- merge`,
  eg: { lang: 'sh', code: r`
export GIT_AUTHOR_NAME=me GIT_COMMITTER_NAME=me \
  GIT_AUTHOR_EMAIL=me@example.com GIT_COMMITTER_EMAIL=me@example.com
git init -q -b vendor repo && cd repo
printf 'version 1\n\nopen()\nread()\nclose()\n' > lib.c
git add . && git commit -qm "vendor 1"
git switch -qc private
sed -i 's/read()/read() + my_log()/' lib.c && git commit -qam "log every read"
git switch -q vendor                       # a new release arrives
printf 'version 2\n\nopen()\nread()\nclose()\nbackup()\n' > lib.c
git commit -qam "vendor 2"
git switch -q private && git merge -q -m "take vendor 2" vendor
echo "private now:"; sed 's/^/  /' lib.c
echo "my changes, and nothing else:"
git diff vendor private | grep '^[-+][^-+]' | sed 's/^/  /'` },
  build: {
    task: 'Do it with the real amalgamation: two releases of <code>sqlite3.c</code>, and one small change of your own.',
    in: r`sqlite-amalgamation for two versions, from sqlite.org/download.html
your change: a new SQL function twice(x)`,
    out: r`git diff vendor private: only your lines
SELECT twice(21) -> 42 in both versions
sqlite_source_id() ends in "alt1" or is changed by hand`,
    hints: ['Put as much as possible in a separate file of your own. A new file never conflicts.', 'Could your change be an extension instead? Then you need no private branch at all.', 'Run your tests on vendor too, so that you know which failures are yours.'],
  },
  cmp: { f: 'tool/mksourceid.c', fn: '%.60salt1', q: 'When does this program put "alt1" at the end of the source id, and whom does that help?', a: 'When a file does not match the checksum in the manifest, which means that the source was changed. Anyone who gets a bug report can see at once that this is not an official build.' },
  check: [
    ['Why never edit the vendor branch?', 'Then the difference between the branches is exactly your change, always.'],
    ['When should a change be an extension and not a patch?', 'Whenever the public API is enough: functions, collations, virtual tables, a VFS.'],
    ['What makes merges easy in the long run?', 'Small changes in few places, with new code in its own file.'],
  ],
  deeper: [
    doc('privatebranch.html', 'Maintaining Private Branches Of SQLite', '§2, then §3.4 to §3.7', 'The same workflow from SQLite’s authors, using Fossil.'),
  ],
},
],
};
