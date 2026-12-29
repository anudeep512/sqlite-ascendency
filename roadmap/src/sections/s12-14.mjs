// Sections for topics P12 to P14. Shape documented in ../../README.md.
import { book, paper, doc, post, ostep } from './refs.mjs';
const r = String.raw;
export default {
'12': [
{
  t: 'Reading a page by hand',
  q: 'If you had only the raw bytes of a database file, could you find the rows?',
  why: 'Everything else in storage builds on this layout. When a file is damaged, or a tool gives a strange answer, the bytes are the final word, and you can read them yourself.',
  idea: ['The first byte of a B-tree page says what kind it is: <strong>13</strong> a table leaf, <strong>5</strong> a table interior page, <strong>10</strong> an index leaf, <strong>2</strong> an index interior page. Then come the number of cells and where the cell area starts.', 'After this 8-byte header (12 on interior pages) comes the list of cell pointers, 2 bytes each. Page 1 is special: its first 100 bytes are the file header, so its B-tree header starts at byte 100.'],
  fig: r`
offset 0   type (13, 5, 10 or 2)
       1   first free block
       3   number of cells
       5   where the cell area starts
       7   fragmented free bytes
       8   right-most child (interior pages only)
       8 or 12: cell pointers, 2 bytes each, in key order`,
  eg: { lang: 'py', code: r`
import sqlite3
db = sqlite3.connect("p.db")
db.execute("PRAGMA page_size=512")
db.execute("CREATE TABLE t(id INTEGER PRIMARY KEY, x)")
db.execute("CREATE INDEX tx ON t(x)")
db.executemany("INSERT INTO t VALUES(?,?)", [(i, f"row {i}") for i in range(1,61)])
db.commit()
data = open("p.db", "rb").read()
be = lambda b: int.from_bytes(b, "big")
KIND = {13:"table leaf", 5:"table interior", 10:"index leaf", 2:"index interior"}
size = be(data[16:18])
for n in range(len(data)//size):
    p = data[n*size:(n+1)*size]
    h = 100 if n==0 else 0
    print(f"page {n+1}: {KIND[p[h]]:<15}{be(p[h+3:h+5]):>3} cells")` },
  build: {
    task: 'Extend the program: starting from the root page of <code>t</code>, find the row with id 42 by following child pointers, and print every page you visit.',
    in: r`p.db from the example, root page 2, key 42`,
    out: r`root 2 (interior), then one leaf page
row 42`,
    hints: ['An interior cell is a 4-byte child page number and then a varint key.', 'Go to the first child whose key is greater than or equal to 42. If there is none, use the right-most child at offset 8.', 'A leaf cell is: payload size, rowid, record. You decoded the record in topic 10.'],
  },
  cmp: { f: 'src/btree.c', fn: 'static int decodeFlags', q: 'How does one type byte become the fields intKey, intKeyLeaf and leaf? What happens with a value such as 7?', a: 'From 10 up it is a leaf, and only 13 (table) and 10 (index) are accepted. Below that it is an interior page, and only 5 (table) and 2 (index) are accepted. Anything else is reported as corruption, so 7 gives SQLITE_CORRUPT.' },
  check: [
    ['Why does page 1 have its B-tree header at byte 100?', 'The first 100 bytes hold the database header.'],
    ['Where is the row data in a table B-tree?', 'Only in the leaves. Interior pages hold keys and child page numbers.'],
    ['Why can an index interior page answer a lookup by itself, when a table interior page cannot?', 'In an index B-tree, interior cells hold real entries. In a table B-tree they are only signposts.'],
  ],
  deeper: [
    doc('fileformat2.html', 'Database File Format', '§1.3 "The Database Header" and §1.6 "B-tree Pages"', 'Every field and its offset. Keep it open while you code.'),
    post('SQLite Internals: Pages & B-trees, Ben Johnson', 'https://fly.io/blog/sqlite-internals-btree/', '"Inspecting the page format"', 'The same exercise with a hex dump.'),
    book('foss', 'Section 7 "File & Record Format", heading "Btree page format"', 'A second walk through the header.'),
    book('dbi', 'Ch. 4 "Implementing B-Trees", headings "Page Header" and "Rightmost Pointers"', 'What other databases put in the same place.'),
  ],
},
{
  t: 'Rows larger than a page',
  q: 'Where does SQLite put a 1 MB value when a page is 4 KB?',
  why: 'Large values change performance in a way that is easy to miss. If the big column comes before a small one, reading the small one may mean walking a long chain of pages.',
  idea: ['The cell keeps the first part of the record. The rest goes to <strong>overflow pages</strong>, linked in a chain. Each starts with the number of the next page.', 'How much stays local? On a table leaf, a payload of up to <code>usable − 35</code> bytes stays whole. If it is larger, SQLite keeps an amount that fills the last overflow page exactly, provided that this is no more than the limit. Otherwise it keeps a small minimum.'],
  fig: r`
leaf page 2                page 7          page 8
+----------------------+   +----------+   +----------+
| ... | size rowid     |   | next=8   |   | next=0   |
|     | first bytes  7 ----> 4092     |-->  4092     |
+----------------------+   | bytes    |   | bytes    |
                           +----------+   +----------+`,
  eg: { lang: 'py', code: r`
import sqlite3
U = 4096                                    # usable bytes per page
def local(P):                               # table leaf rule
    X, M = U-35, (U-12)*32//255 - 23
    if P <= X: return P
    K = M + (P-M) % (U-4)
    return K if K <= X else M
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE t(x)")
print("payload  local  overflow pages")
for n in (4000, 4058, 4059, 5000, 8000, 100_000):
    db.execute("DELETE FROM t"); db.execute("INSERT INTO t VALUES(zeroblob(?))", (n,))
    db.execute("VACUUM") if db.commit() is None else 0
    P = n + (3 if n < 8186 else 4)          # header: length + serial type
    L = local(P)
    chain = (P-L + U-5)//(U-4)
    assert db.execute("PRAGMA page_count").fetchone()[0] == 2 + chain
    print(f"{P:>7}  {L:>5}  {chain:>5}")` },
  build: {
    task: 'Measure the cost of column order. Two tables hold the same 2,000 rows, one with a 100 KB blob before a small integer and one with it after.',
    in: r`CREATE TABLE a(big, n);   CREATE TABLE b(n, big);
SELECT sum(n) FROM a;     SELECT sum(n) FROM b;`,
    out: r`a table: query | time | pages read
b reads about 1,000 pages: two rows fit on each leaf
a reads about 50,000 pages, the whole chain for every row`,
    hints: ['Count reads with <code>.stats on</code> ("Page cache misses"). Close and reopen the database first.', 'With <code>auto_vacuum</code> on, SQLite can sometimes guess the next overflow page. Leave it off here.', 'Is there any fix that does not change the column order? Try an index on <code>n</code>.'],
  },
  cmp: { f: 'src/btree.c', fn: 'btreePayloadToLocal', q: 'Match maxLocal, minLocal and surplus to X, M and K in the example. Why is a remainder used at all?', a: 'surplus = minLocal + (nPayload − minLocal) % (usableSize − 4). The remainder is the part that would not fill a whole overflow page. Keeping it in the cell avoids a nearly empty last page.' },
  check: [
    ['How do you find byte 1,000,000 of a large blob?', 'By following the chain from the start. Each page tells you only the next one.'],
    ['Why does an index page keep much less of a large key than a table leaf?', 'An index page must hold at least four entries, so that the tree stays shallow.'],
    ['What is stored in the first 4 bytes of the last overflow page?', 'Zero, meaning there is no next page.'],
  ],
  deeper: [
    doc('fileformat2.html', 'Database File Format', '§1.7 "Cell Payload Overflow Pages", and the X, M and K rules at the end of §1.6', 'The exact thresholds for tables and for indexes.'),
    book('dbi', 'Ch. 4 "Implementing B-Trees", heading "Overflow Pages"', 'Why most databases solve it in this way.'),
  ],
},
{
  t: 'What happens when a page is full',
  q: 'Where do the extra rows go when a page has no room, and how does the tree stay balanced?',
  why: 'It explains why inserting in key order is fast and compact, while random keys such as UUIDs give a larger, slower database.',
  idea: ['When a page overflows, its cells are shared with its neighbours, and with a new page if needed. The parent gets a new key for the new page. If that makes the parent overflow, the same thing happens one level up. A tree grows taller only at the root, so all leaves are always at the same depth.', 'Adding at the far right is a special case. SQLite leaves the full page as it is and starts a new one. Pages then end up almost 100% full.'],
  fig: r`
random insert into a full page      append at the right end

   [ 10 | 50 ]                         [ 10 | 50 ]
  /     |     \                       /     |     \
.. [full page] ..                   ..     ..  [full]
      split                                 leave as is
 [half ] [half ]                         [full] [ new ]`,
  eg: { lang: 'py', code: r`
import sqlite3, random
random.seed(1)
def fill(keys):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE t(id INTEGER PRIMARY KEY, x)")
    db.executemany("INSERT INTO t VALUES(?, zeroblob(100))", ((k,) for k in keys))
    pages = db.execute("PRAGMA page_count").fetchone()[0]
    return pages, 100*len(keys)*106//(pages*4096)
up = list(range(50_000)); mixed = up[:]; random.shuffle(mixed)
for name, keys in (("ascending", up), ("random", mixed)):
    pages, full = fill(keys)
    print(f"{name:<10} {pages:>5} pages, about {full}% full")` },
  build: {
    task: 'Write a tiny B+tree in memory, with at most 4 keys per page: insert, split and search. Print the tree after every split.',
    in: r`insert 1, 2, 3 ... 20 in order, then the same keys shuffled`,
    out: r`every leaf at the same depth in both cases
all 20 keys found; key 21 not found
count the leaves: fewer when ascending, if you add the append rule`,
    hints: ['Let insert return either nothing or <code>(separator key, new page)</code>, and let the parent deal with it.', 'If the root splits, make a new root with two children. That is the only way the tree grows.', 'Write a checker first: keys sorted, all depths equal, every page within its limits.'],
  },
  cmp: { f: 'src/btree.c', fn: 'static int balance_quick', q: 'What does it do with the old page, and which condition in balance() decides to use it?', a: 'It leaves the old page alone, puts the one overflowing cell on a new right sibling and adds a key to the parent. It is used only for a table leaf where the overflow cell is the last one on the right-most page.' },
  check: [
    ['Why do all leaves have the same depth?', 'Height only changes at the root, which adds or removes one level for every path at once.'],
    ['Why do random keys make a larger file?', 'Splits in the middle leave pages partly empty, and later inserts only gradually fill them.'],
    ['Why does balance_nonroot() share cells among up to three siblings?', 'Neighbours often have room, so a new page can be avoided and pages stay fuller.'],
  ],
  deeper: [
    book('dbi', 'Ch. 4 "Implementing B-Trees", headings "Propagating Splits and Merges", "Rebalancing" and "Right-Only Appends"', 'The three ideas in this section. The last names SQLite’s quickbalance directly.'),
    book('dsc', 'Ch. 14, sections 14.3 and 14.4', 'B+trees with worked insert and delete examples. Read alongside CMU 15-445 lecture #08.'),
  ],
},
{
  t: 'Free pages and VACUUM',
  q: 'You deleted a million rows. Why is the file exactly as large as before?',
  why: 'People are often surprised that DELETE frees no disk space, and that VACUUM can need twice the size of the database while it runs. Both follow from how free pages are kept.',
  idea: ['When a page is no longer used, SQLite does not shrink the file. It puts the page on the <strong>freelist</strong> and uses it for later inserts. The list is made of <em>trunk</em> pages, and each trunk is mostly a list of <em>leaf</em> page numbers. A leaf page’s contents do not matter, so freeing it needs no write to the page itself.', '<code>VACUUM</code> copies everything that is still used into a new file, in order, and then copies it back.'],
  fig: r`
file header: first trunk = 9, free pages = 5

trunk 9                   trunk 4
+--------------------+    +------------------+
| next trunk = 4     |--> | next trunk = 0   |
| 2 leaves: 12, 13   |    | 1 leaf: 6        |
+--------------------+    +------------------+`,
  eg: { lang: 'sh', code: r`
sql(){ "$BUILD/sqlite3" v.db "$1"; }
show(){ echo "$1: $(($(stat -c %s v.db)/4096)) pages," \
  "$(sql 'PRAGMA freelist_count') free"; }
sql "CREATE TABLE t(id INTEGER PRIMARY KEY, x);
     INSERT INTO t SELECT value, zeroblob(400)
       FROM generate_series(1,10000);"
show "filled       "
sql "DELETE FROM t WHERE id>1000";  show "deleted 90%  "
sql "INSERT INTO t SELECT value, zeroblob(400)
       FROM generate_series(1001,5000);"
show "added some   "
sql "VACUUM";                       show "after VACUUM "` },
  build: {
    task: 'Write a program that walks the freelist in the raw file and prints every trunk with its leaves.',
    in: r`v.db right after the DELETE
file header bytes 32-35: first trunk page
file header bytes 36-39: total number of free pages`,
    out: r`trunk N: k leaves
trunks + leaves = the number in the header
             = PRAGMA freelist_count`,
    hints: ['A trunk page is a list of 4-byte big-endian numbers: next trunk, leaf count, then the leaves.', 'Page N starts at byte <code>(N−1) × page size</code>.', 'Guard against a loop: a damaged file can point back to an earlier trunk.'],
  },
  cmp: { f: 'src/btree.c', fn: 'static int freePage2', q: 'When does a freed page become a new trunk rather than a leaf of the first one?', a: 'When there is no trunk yet, or when the first trunk is full. "Full" is usableSize/4 − 8 leaves, slightly less than fits, because older versions of SQLite had a bug with completely full trunks.' },
  check: [
    ['Why does DELETE not make the file smaller?', 'Freed pages are usually spread through the file, and they will probably be needed again. Moving the others would cost a lot.'],
    ['What does auto_vacuum=FULL do, and what does it cost?', 'It moves pages so that the file can be cut at each commit. It needs extra pointer-map pages and can fragment the tables.'],
    ['Is deleted data gone from the file?', 'Not necessarily. Old bytes can remain on free pages, unless secure_delete is on or you run VACUUM.'],
  ],
  deeper: [
    doc('fileformat2.html', 'Database File Format', '§1.5 "The Freelist" and §1.8 "Pointer Map or Ptrmap Pages"', 'The trunk layout, and what auto_vacuum adds.'),
    doc('lang_vacuum.html', 'VACUUM', '§2 "Description" and §3 "How VACUUM works"', 'When it helps, and why it needs free disk space.'),
    book('dbi', 'Ch. 4 "Implementing B-Trees", headings "Vacuum and Maintenance" and "Page Defragmentation"', 'The same housekeeping in other engines.'),
  ],
},
],
'13': [
{
  t: 'The order of a commit',
  q: 'In what order must SQLite write to disk so that a power cut at any moment does no harm?',
  why: 'Each step here exists because leaving it out loses data. Learn this order and you can judge any storage system’s claim to be safe.',
  idea: ['Rollback journal mode is simple to state: <strong>save the old pages before changing the new ones</strong>. If something goes wrong, copy the old pages back.', 'The disk may reorder writes, so SQLite calls <code>fsync</code> wherever the order matters. The transaction is committed at one precise moment: when the journal is deleted. Before that, a crash means going back. After it, the change is permanent.'],
  fig: r`
1 write old pages to t.db-journal
2 fsync journal          (old pages are safe)
3 write page count in journal header, fsync again
4 write new pages to t.db
5 fsync t.db             (new pages are safe)
6 delete t.db-journal    <== COMMIT happens here`,
  eg: { lang: 'sh', code: r`
"$BUILD/sqlite3" c.db "CREATE TABLE t(x); INSERT INTO t VALUES(1)"
strace -y -e trace=openat,pwrite64,fdatasync,fsync,unlink \
  "$BUILD/sqlite3" c.db "UPDATE t SET x=2" 2>&1 |
awk '/c\.db/ && !/ENOENT/ {
  what = /journal/ ? "journal " : "database"
  if (/^openat.*journal/)      print "create journal"
  else if (/^pwrite64/) { match($0, /, [0-9]+, [0-9]+\)/)
    split(substr($0, RSTART+2), a, /[,) ]+/)
    printf "write  %s %5d bytes at %d\n", what, a[1], a[2] }
  else if (/^f/)               print "sync   " what
  else if (/^unlink/)          print "delete journal  <- commit" }'` },
  build: {
    task: 'Break it on paper. For each of the 6 steps, suppose the power fails just after it. Say what is on disk, and what the next program to open the file should do.',
    in: r`steps 1 to 6 in the diagram
then: the same table with both journal syncs removed`,
    out: r`after 1-5: a journal exists, so roll back: old data
after 6:   no journal: new data
without syncs: find the case that leaves a mix of old and new`,
    hints: ['Without a sync, the disk may do step 4 before step 1.', 'In step 5, pages of <code>t.db</code> may be half old and half new. Does that matter?', 'The journal header holds the original file size too. Why?'],
  },
  cmp: { f: 'src/pager.c', fn: 'static int syncJournal', q: 'Why is the number of records written to the header only after the first sync, followed by a second sync?', a: 'So that the count is never on disk before the records it describes. If the count came first, recovery could copy garbage back into the database. The step is skipped if the file system promises that appends are safe.' },
  check: [
    ['At exactly which moment does the transaction become permanent?', 'When the journal is deleted, truncated or has its header zeroed, depending on journal_mode.'],
    ['Why must the old page be saved before the new one is written?', 'Otherwise a crash could destroy the only copy of the old data.'],
    ['What does PRAGMA synchronous=OFF risk?', 'After a power cut the file can be corrupt, not merely out of date. A crash of the program alone is still safe.'],
  ],
  deeper: [
    doc('atomiccommit.html', 'Atomic Commit In SQLite', '§3.5 to §3.11, then §6.1 and §6.2', 'The commit in pictures, step by step. The best page in all of the documentation.'),
    ostep('file-journaling', 'Ch. 42 "Crash Consistency: FSCK and Journaling", section 42.3', 'The same problem inside a file system, solved in the same way.'),
    book('dbi', 'Ch. 5 "Transaction Processing and Recovery", headings "Recovery" and "Steal and Force Policies"', 'Names for the choices made here.'),
  ],
},
{
  t: 'Repairing after a crash',
  q: 'How does the next program know that the last one crashed, and what does it do?',
  why: 'Recovery runs without telling you, the first time anyone opens the file. This is why deleting a leftover journal file "to clean up" can destroy a database.',
  idea: ['A journal file that is still there is a sign of an unfinished transaction. It is called <strong>hot</strong> if nobody is currently writing. Then the first reader takes an exclusive lock, copies the old pages back, cuts the file to its old length, and deletes the journal.', 'If that crashes too, nothing is lost. Copying the same pages again gives the same result.'],
  fig: r`
open t.db
   |
journal exists? --no--> read normally
   | yes
someone writing? --yes-> not hot: leave it alone
   | no
HOT: lock, copy old pages back, sync, delete journal`,
  eg: { lang: 'py', code: r`
import sqlite3, shutil, os
db = sqlite3.connect("a.db", isolation_level=None)
db.execute("CREATE TABLE t(id INTEGER PRIMARY KEY, x)")
db.executemany("INSERT INTO t VALUES(?, 'old')", ((i,) for i in range(5000)))
db.execute("PRAGMA cache_size=5")           # force early writes to a.db
db.execute("BEGIN")
db.execute("UPDATE t SET x='new'")          # not committed
for f in ("a.db", "a.db-journal"):          # freeze the disk mid-way
    shutil.copy(f, f.replace("a.db", "crash.db"))
    shutil.copy(f, f.replace("a.db", "nojournal.db")) if f=="a.db" else 0
print("journal size > 0:", os.path.getsize("crash.db-journal") > 0)
for name in ("crash.db", "nojournal.db"):
    c = sqlite3.connect(name)
    try: got = c.execute("SELECT x, count(*) FROM t GROUP BY x").fetchall()
    except sqlite3.DatabaseError as e: got = e
    print(f"{name:<13} {got}")
print("journal left:", os.path.exists("crash.db-journal"))` },
  build: {
    task: 'Write <code>rollback(db, journal)</code> yourself: read the journal and restore the database without SQLite’s help.',
    in: r`crash.db and crash.db-journal (copy them before opening)
header: 8 magic bytes, record count, nonce, original size in pages,
        sector size, page size   (4 bytes each)
record: page number (4), old page, checksum (4)`,
    out: r`5,000 rows, all 'old'
PRAGMA integrity_check -> ok`,
    hints: ['Records start at the first sector boundary after the header, usually byte 512.', 'If a journal was synced more than once, there is another header further on, at a sector boundary.', 'Finish by cutting the file to the original size.'],
  },
  cmp: { f: 'src/pager.c', fn: 'static int hasHotJournal', q: 'List the tests a journal must pass to be hot. Why is a journal whose first byte is zero not hot?', a: 'It must exist, nobody may hold a RESERVED lock, the database must not be empty, and the first byte must not be zero. In journal_mode=PERSIST a commit zeroes the header and leaves the file, so that journal is finished.' },
  check: [
    ['Why is it safe for recovery itself to crash?', 'It copies the same old pages to the same places each time, and deletes the journal only at the end.'],
    ['What happens if you copy a live database without its journal?', 'You may copy a half-written state with no way to undo it.'],
    ['Why must the original database size be in the journal?', 'Pages added by the failed transaction must be cut off.'],
  ],
  deeper: [
    doc('atomiccommit.html', 'Atomic Commit In SQLite', '§4.1 to §4.6 "Rollback"', 'Recovery step by step.'),
    doc('howtocorrupt.html', 'How To Corrupt An SQLite Database File', '§1.2, §1.3 and §1.4', 'Real ways in which people lose data with journals.'),
    doc('fileformat2.html', 'Database File Format', '§3 "The Rollback Journal"', 'The byte layout that the build task needs.'),
    paper('alice', '§4.1 and §4.4', 'What researchers found when they tested crash safety in real programs, SQLite included.'),
  ],
},
{
  t: 'The page cache',
  q: 'Which pages should stay in memory, and what if a changed page has to leave before the commit?',
  why: 'Memory is much faster than disk, so the cache decides performance. It also has an awkward case: a large transaction can change more pages than fit in memory.',
  idea: ['The cache keeps recently used pages. When it is full, the <strong>least recently used</strong> page that nobody is holding is dropped. A clean page can simply be forgotten, because the file has the same content.', 'A changed, or <strong>dirty</strong>, page must be written first. This is called a spill. The rule from the last two sections still applies: its old version has to be safe in the journal before the new one goes to the database file.'],
  fig: r`
most recent                         least recent
[ 7 ] <-> [ 3* ] <-> [ 9 ] <-> [ 4* ] <-> [ 2 ]
                                            |
need room:  drop 2 (clean). Next would be 4* (dirty):
            sync journal, write 4, then drop it`,
  eg: { lang: 'py', code: r`
from collections import OrderedDict
import random
random.seed(1)
def misses(room, trace):
    cache, miss = OrderedDict(), 0
    for p in trace:
        if p in cache: cache.move_to_end(p)
        else:
            miss += 1
            if len(cache) >= room: cache.popitem(last=False)
            cache[p] = True
    return miss
N = 10_000
even  = [random.randrange(1000) for _ in range(N)]
skew  = [random.randrange(100) if random.random()<.9 else random.randrange(1000)
         for _ in range(N)]
loop  = [i % 101 for i in range(N)]             # a scan, over and over
print("room   even   skewed   looping over 101 pages")
for room in (50, 100, 101, 200):
    print(f"{room:>4}{misses(room,even):>7}{misses(room,skew):>9}{misses(room,loop):>10}")` },
  build: {
    task: 'Build a write-back cache over a file of 4 KB pages: <code>get(n)</code>, <code>mark_dirty(n)</code>, <code>release(n)</code> and <code>commit()</code>. Then count reads and writes.',
    in: r`room for 10 pages; change pages 1..50 once each, then commit
then again: change page 1 fifty times, then commit`,
    out: r`first:  50 reads, 50 writes, 40 of them before the commit
second:  1 read,   1 write
a page that is held is never dropped`,
    hints: ['Count holders per page. Only a page with a count of zero may leave.', 'Before an early write, call a function <code>journal_is_safe()</code>. For now, just record that it was called.', 'What should <code>get</code> do when all 10 pages are held?'],
  },
  cmp: { f: 'src/pager.c', fn: 'static int pagerStress', q: 'The cache calls this when it wants to drop a dirty page. In what cases does it refuse, and what must happen before the page is written?', a: 'It refuses if spilling is switched off or an error is pending, and in some cases where a journal sync would be needed. Otherwise, if the page needs it, the journal is synced first (syncJournal) and only then is the page written.' },
  check: [
    ['Why is the looping scan so bad for LRU when the cache is one page too small?', 'Each page is dropped just before it is needed again, so every access misses.'],
    ['Which lock does a spill require, and why does this matter to others?', 'An EXCLUSIVE lock in rollback mode, so readers are blocked before the commit.'],
    ['What does PRAGMA cache_size=-20000 mean?', 'Use about 20,000 KiB of memory. A positive value counts pages.'],
  ],
  deeper: [
    ostep('vm-beyondphys-policy', 'Ch. 22 "Beyond Physical Memory: Policies", sections 22.5 to 22.9', 'LRU, the looping workload above, and cheaper approximations.'),
    book('dbi', 'Ch. 5 "Transaction Processing and Recovery", headings "Cache Eviction", "Locking Pages in Cache" and "Page Replacement"', 'The same concerns inside a database.'),
    doc('atomiccommit.html', 'Atomic Commit In SQLite', '§6.3 "Cache Spill Prior To Commit"', 'What a spill does to locking.'),
  ],
},
],
'14': [
{
  t: 'How readers see a stable picture',
  q: 'How can one program read a consistent database while another is changing it?',
  why: 'This is the main reason to use WAL mode. Readers do not block the writer, and the writer does not block readers. You should know how it works before relying on it.',
  idea: ['In WAL mode, a writer does not touch the database file. It adds new versions of pages to the end of the <strong>write-ahead log</strong>. The old versions stay where they were.', 'When a reader starts, it notes the last committed position in the log, its <strong>end mark</strong>. For each page, it takes the newest version at or before that mark, or the one in the database file if the log has none. Anything added later is invisible to it.'],
  fig: r`
WAL frame:   1     2     3     4     5     6
page:        2     5     2C    5     2     5C    C = commit
                          ^                 ^
                     reader A          reader B

reader A sees page 2 from frame 3, page 5 from frame 2
reader B sees page 2 from frame 5, page 5 from frame 6`,
  eg: { lang: 'py', code: r`
import sqlite3
def conn():
    return sqlite3.connect("w.db", isolation_level=None)
w = conn()
w.execute("PRAGMA journal_mode=WAL")
w.execute("CREATE TABLE t(x)"); w.execute("INSERT INTO t VALUES('v1')")
get = lambda c: c.execute("SELECT x FROM t").fetchone()[0]
a = conn(); a.execute("BEGIN"); print("A starts:       ", get(a))
w.execute("UPDATE t SET x='v2'")
b = conn(); b.execute("BEGIN"); print("B starts:       ", get(b))
w.execute("UPDATE t SET x='v3'")
print("A, B, writer:   ", get(a), get(b), get(w))
a.execute("COMMIT");            print("A starts again: ", get(a))
b.execute("SELECT 1")
try: b.execute("UPDATE t SET x='from B'")
except sqlite3.OperationalError as e: print("B tries to write:", e, e.sqlite_errorname)` },
  build: {
    task: 'Model it in memory: a list of frames <code>(page, content, is_commit)</code> and a reader with an end mark. Then make lookups fast.',
    in: r`the six frames in the diagram; reader A at mark 3, B at mark 6
then 100,000 frames over 1,000 pages`,
    out: r`A: page 2 -> frame 3, page 5 -> frame 2
B: page 2 -> frame 5, page 5 -> frame 6
page 9 -> not in the log: read the database file`,
    hints: ['First version: search backwards from the mark.', 'Faster: for each page, a sorted list of its frame numbers, and a binary search.', 'SQLite uses hash tables in a shared file, one for each group of 4,096 frames. Why shared?'],
  },
  cmp: { f: 'src/wal.c', fn: 'static int walFindFrame', q: 'The hash table can hold frames that are newer than this reader’s snapshot. Which test hides them?', a: 'It accepts a frame only if iFrame<=iLast, where iLast is the reader’s mxFrame, and iFrame>=minFrame. Within one table, a later match replaces an earlier one, so the newest visible frame wins.' },
  check: [
    ['Why does a reader never see half a transaction?', 'Its end mark is always at a commit frame.'],
    ['Why did B get SQLITE_BUSY_SNAPSHOT when it tried to write?', 'Its picture was old. Writing from it could undo the change in v3, so it must start again.'],
    ['How many writers can there be at once in WAL mode?', 'One. WAL lets readers and one writer overlap, not two writers.'],
  ],
  deeper: [
    doc('wal.html', 'Write-Ahead Logging', '§2.2 "Concurrency" and §2.3 "Performance Considerations"', 'The end mark, described by the authors.'),
    doc('isolation.html', 'Isolation In SQLite', '"Isolation Between Database Connections" and "No Isolation Between Operations On The Same Database Connection"', 'What is guaranteed between connections, and within one connection.'),
    doc('walformat.html', 'WAL-mode File Format', '§2.2 "WAL-Index hash tables"', 'The shared index that makes lookups fast.'),
    book('dsc', 'Ch. 18, sections 18.7 and 18.8', 'Multiversion schemes and snapshot isolation in general. Read alongside CMU 15-445 lecture #20.'),
  ],
},
{
  t: 'Which part of the log is real?',
  q: 'After a crash, how does SQLite know where the valid part of the log ends?',
  why: 'The log is written without waiting for the disk each time. So after a power cut, its end can be missing, half written, or left over from an earlier use. Reading garbage as data would be a disaster.',
  idea: ['Every frame has two protections. The <strong>salt</strong> is a pair of numbers that changes each time the log is started again from the top, so old frames are recognised. The <strong>checksum</strong> covers this frame and every frame before it.', 'Recovery reads from the start and stops at the first frame that fails. Then it goes back to the last commit frame. Everything after that never happened.'],
  fig: r`
frame    1     2     3C    4     5C    6     7C
salt     ok    ok    ok    ok    ok    ok    OLD
sum      ok    ok    ok    ok    ok    BAD   -
                           |     |     ^
                           |     |     stop here
                           last good commit = 5`,
  eg: { lang: 'py', code: r`
import sqlite3, struct, shutil
db = sqlite3.connect("s.db", isolation_level=None)
db.execute("PRAGMA journal_mode=WAL"); db.execute("CREATE TABLE t(x)")
for i in range(4): db.execute("INSERT INTO t VALUES(?)", (i,))
wal = bytearray(open("s.db-wal", "rb").read())
def scan(w):
    end = "<" if w[3] == 0x82 else ">"           # byte order of the sums
    def add(b, s):
        v = struct.unpack(f"{end}{len(b)//4}I", b)
        for i in range(0, len(v), 2):
            s = ((s[0]+v[i]+s[1]) & 0xffffffff, s[1])
            s = (s[0], (s[1]+v[i+1]+s[0]) & 0xffffffff)
        return s
    s, good, n = add(w[:24], (0,0)), 0, 0
    for at in range(32, len(w), 24+4096):
        h = w[at:at+24]
        s = add(w[at+24:at+24+4096], add(h[:8], s))
        if h[8:16] != w[16:24] or s != struct.unpack(">II", h[16:24]): break
        n += 1
        if h[4:8] != b"\0\0\0\0": good = n       # commit frame
    return f"{n} valid frames, last commit at frame {good}"
print("intact: ", scan(wal))
wal[32 + 3*4120 + 500] ^= 1                      # flip one bit in frame 4
print("damaged:", scan(wal))
shutil.copy("s.db", "d.db"); open("d.db-wal", "wb").write(wal)
print("SQLite sees rows:", [r[0] for r in sqlite3.connect("d.db").execute("SELECT x FROM t")])` },
  build: {
    task: 'Write a crash test: cut the log at every possible length and check what SQLite recovers.',
    in: r`s.db plus the first k bytes of s.db-wal
for k from 0 to the full size, in steps of 512`,
    out: r`rows recovered: none, then [0], [0,1], [0,1,2], [0,1,2,3]
never a corruption error, never a gap, never a row without its commit
integrity_check = ok every time`,
    hints: ['Copy both files to a new folder for every test, and never copy the <code>-shm</code> file.', 'With a very short log, the table may not exist yet. That is a correct answer.', 'Then flip a random bit instead of cutting.'],
  },
  cmp: { f: 'src/wal.c', fn: 'static int walDecodeFrame', q: 'In which order does it test salt, page number and checksum? Why is the salt alone not enough?', a: 'First the salt, then that the page number is not zero, then the checksum. The salt shows that a frame belongs to this round of the log, but not that all its bytes reached the disk.' },
  check: [
    ['Why does the checksum include all earlier frames?', 'So that one missing or damaged frame makes every later one invalid too.'],
    ['Why is it fine to throw away a valid frame after the last commit?', 'Its transaction never committed, so nobody was told that it succeeded.'],
    ['With synchronous=NORMAL in WAL mode, what can a power cut cost?', 'The last few commits. The database stays consistent.'],
  ],
  deeper: [
    doc('fileformat2.html', 'Database File Format', '§4.1 "WAL File Format", §4.2 "Checksum Algorithm" and §4.4 "WAL Reset"', 'The layout and the exact checksum rule.'),
    post('How SQLite Scales Read Concurrency, Ben Johnson', 'https://fly.io/blog/sqlite-internals-wal/', '"Starting with the WAL header" and "Adding WAL entries"', 'The header and frames, read from real bytes.'),
  ],
},
{
  t: 'Checkpoints, and why the log grows',
  q: 'Why does the WAL file sometimes grow to gigabytes and never shrink?',
  why: 'This is the most common WAL problem in production, and the cause is nearly always the same: one reader that never finishes.',
  idea: ['A <strong>checkpoint</strong> copies page versions from the log into the database file. After that, the log can be used again from the start.', 'It must not go past a frame that a reader still depends on. If a reader started at frame 100, the database file may not receive anything newer than frame 100, because that reader still reads pages from the file. So the checkpoint stops there, and the log keeps growing.', 'When the log can restart, SQLite writes from the top of the file again. In the last line of the output, the file is still 35 MB although only 542 frames are in use.'],
  fig: r`
WAL   1 ........ 100 ................... 5000
                  ^                        ^
         slow reader's mark          latest commit

checkpoint can copy 1..100. It must wait for the rest.
The log can restart only when all 5000 are copied
and no reader is using it.`,
  eg: { lang: 'py', code: r`
import sqlite3, os
def conn(): return sqlite3.connect("g.db", isolation_level=None)
w = conn(); w.execute("PRAGMA journal_mode=WAL"); w.execute("CREATE TABLE t(x)")
def work(label):
    for _ in range(3000): w.execute("INSERT INTO t VALUES(zeroblob(1000))")
    busy, log, done = w.execute("PRAGMA wal_checkpoint(PASSIVE)").fetchone()
    print(f"{label:<16} WAL {os.path.getsize('g.db-wal')>>20:>3} MB, "
          f"copied {done} of {log} frames")
work("no reader")
r = conn(); r.execute("BEGIN"); r.execute("SELECT count(*) FROM t").fetchone()
work("reader open"); work("still open")
r.execute("COMMIT")
work("reader finished")` },
  build: {
    task: 'Add checkpoints to your in-memory model from the first section: <code>checkpoint(frames, readers, db)</code>.',
    in: r`the six frames; database pages 2 and 5
readers at marks [3], then [6], then []`,
    out: r`[3]: copy up to frame 3: page 2 from frame 3, page 5 from frame 2
[6]: copy all: page 2 from 5, page 5 from 6; log cannot restart yet
[]:  copy all; the log can restart`,
    hints: ['Copy only the newest allowed version of each page, not every frame.', 'Copy in page order, so that the disk writes are sequential.', 'After each step, check that every reader still sees what it saw before.'],
  },
  cmp: { f: 'src/wal.c', fn: 'static int walCheckpoint', q: 'What does the loop over the read marks do to mxSafeFrame?', a: 'For each mark lower than mxSafeFrame it tries to take that reader slot’s lock. If the slot is free, it moves the mark. If a reader holds it, it lowers mxSafeFrame to that mark, so nothing newer is copied.' },
  check: [
    ['How do you find the cause of a growing WAL file?', 'Look for a read transaction that stays open: often a statement that was never reset or finalized.'],
    ['What does wal_checkpoint(TRUNCATE) do beyond PASSIVE?', 'It waits for readers and the writer, copies everything, and cuts the log to zero bytes.'],
    ['Why does the file stay large after a complete checkpoint?', 'SQLite reuses the space from the start of the file. It does not shrink it unless you ask, or set journal_size_limit.'],
  ],
  deeper: [
    doc('wal.html', 'Write-Ahead Logging', '§2.1 "Checkpointing" and §6 "Avoiding Excessively Large WAL Files"', 'The three causes of a large log and what to do.'),
    doc('fileformat2.html', 'Database File Format', '§4.3 "Checkpoint Algorithm"', 'The syncs on either side of the copy.'),
    doc('walformat.html', 'WAL-mode File Format', '§2.1.2 "The nBackfill field" and §2.1.3 "WAL Locks"', 'The checkpoint fields: nBackfill and the read marks.'),
  ],
},
],
};
