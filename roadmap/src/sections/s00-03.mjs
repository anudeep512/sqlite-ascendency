// Sections for topics P00 to P03. Shape documented in ../../README.md.
import { book, paper, doc, post, ostep, luke } from './refs.mjs';
const r = String.raw;
export default {
'00': [
{
  t: 'Variable-length integers',
  q: 'How can a file store small numbers in one byte and still hold any 64-bit number?',
  why: 'A SQLite file is full of small integers: sizes, row ids, column types. Eight bytes each would waste most of the file. Every page you decode later starts with this encoding, so a mistake here makes everything after it unreadable.',
  idea: ['Use 7 bits of each byte for the number and 1 bit as a flag that means "another byte follows". Numbers up to 127 fit in one byte. SQLite writes the most significant bits first, and caps the length at 9 bytes. The 9th byte has no flag: all 8 of its bits are data, because 8 × 7 + 8 = 64.'],
  fig: r`
300 in binary:       1 0010 1100
split in 7s:    0000010   0101100
add flag bit:  [1]0000010 [0]0101100
                0x82       0x2C
                more ->    last byte`,
  eg: { lang: 'c', code: r`
#include <stdio.h>
#include <stdint.h>
int put(unsigned char *p, uint64_t v){
  unsigned char b[9]; int n = 0, i;
  do { b[n++] = (v & 0x7f) | 0x80; v >>= 7; } while( v );
  b[0] &= 0x7f;                       /* last byte: flag off */
  for(i=0; i<n; i++) p[i] = b[n-1-i]; /* biggest bits first */
  return n;
}
int main(void){
  uint64_t t[] = {1, 127, 128, 300, 16383, 16384};
  for(int k=0; k<6; k++){
    unsigned char o[9]; int n = put(o, t[k]);
    printf("%5llu ->", (unsigned long long)t[k]);
    for(int i=0; i<n; i++) printf(" %02X", o[i]);
    printf("\n");
  }
}` },
  build: {
    task: 'Write <code>int get(const unsigned char *p, uint64_t *v)</code>, which decodes one varint and returns how many bytes it used. Then extend <code>put()</code> to handle values that need the 9-byte form.',
    in: r`82 2C
81 80 00
FF FF FF FF FF FF FF FF FF`,
    out: r`300                   (2 bytes)
16384                 (3 bytes)
18446744073709551615  (9 bytes)`,
    hints: ['For each byte: <code>v = (v &lt;&lt; 7) | (byte &amp; 0x7f)</code>. Stop when the top bit is 0.', 'Count bytes. If you reach the 9th, shift by 8 and take the whole byte.', 'Test 127/128, 16383/16384 and 2<sup>56</sup>−1/2<sup>56</sup>: the length changes at each pair.'],
  },
  cmp: { f: 'src/util.c', fn: 'putVarint64', q: 'Why does it test the top 8 bits of the value before doing anything else?', a: 'If any of the top 8 bits is set, the value needs more than 56 bits, so eight 7-bit groups are not enough. Only then must it use the 9-byte form, where the last byte carries 8 data bits.' },
  check: [
    ['How many bytes does 200 take?', 'Two. It is more than 127, so it needs a second 7-bit group: 81 48.'],
    ['Why does −1 take 9 bytes?', 'As a 64-bit pattern it is all ones, so all 64 bits are significant.'],
    ['How does a reader know where a varint ends without a length field?', 'The first byte with its top bit clear is the last one, or the 9th byte, whichever comes first.'],
  ],
  deeper: [
    book('beej', 'Ch. 24 "Bitwise Operations", sections 24.1 and 24.2', 'The masks and shifts this code is made of.'),
    doc('fileformat2.html#btree', 'Database File Format', '§1.6 "B-tree Pages", the varint paragraph', 'The official definition, in two sentences.'),
    post('SQLite Internals: Pages & B-trees, Ben Johnson', 'https://fly.io/blog/sqlite-internals-btree/', 'The part headed "The header & variable-length integers"', 'The same encoding, decoded from a real row.'),
  ],
},
{
  t: 'When is a write really saved?',
  q: 'If write() returned success, is the data safe when the power goes out?',
  why: 'A database promises that a committed row survives a crash. If you misjudge which layer holds the data, you will report "saved" for something that exists only in memory. All of the commit protocol in P13 is built on this one fact.',
  idea: ['Data passes through three places. A program buffer (<code>printf</code>, <code>fwrite</code>) is lost if the process dies. The kernel’s page cache survives the process dying, but not a power cut. Only <code>fsync()</code> asks the kernel to push the data to the disk itself.', 'The example shows the first boundary. Both children exit without cleaning up. The one that used <code>write()</code> keeps its data because the kernel already had it.'],
  fig: r`
fprintf()     write()        fsync()
   |             |              |
[program] --> [kernel cache] --> [disk]
 lost if       lost if            safe
 process dies  power fails`,
  eg: { lang: 'c', code: r`
#include <stdio.h>
#include <unistd.h>
#include <fcntl.h>
#include <sys/wait.h>
long size(const char *f){ int d=open(f,O_RDONLY); long n=lseek(d,0,SEEK_END); close(d); return n; }
int main(void){
  if( fork()==0 ){ FILE *f=fopen("a.txt","w"); fprintf(f,"hello\n"); _exit(0); }
  wait(0);
  if( fork()==0 ){ int d=open("b.txt",O_CREAT|O_TRUNC|O_WRONLY,0644);
                   _exit( write(d,"hello\n",6)!=6 ); }
  wait(0);
  printf("fprintf then die: %ld bytes in file\n", size("a.txt"));
  printf("write   then die: %ld bytes in file\n", size("b.txt"));
}` },
  build: {
    task: 'Write <code>int save(const char *dir, const char *name, const void *buf, int n)</code>. It creates a new file and returns 0 only when both the contents and the file’s name would survive a power cut.',
    in: r`save("/tmp/d", "rec1", "hello\n", 6)
run it under:
strace -e trace=openat,write,fsync,close ./save`,
    out: r`openat(... "/tmp/d/rec1", O_WRONLY|O_CREAT ...) = 3
write(3, "hello\n", 6)  = 6
fsync(3)                = 0
close(3)                = 0
openat(... "/tmp/d", O_RDONLY|O_DIRECTORY) = 3
fsync(3)                = 0`,
    hints: ['A file’s name is stored in its directory, which is separate data with its own dirty pages.', 'Open the directory with <code>O_RDONLY|O_DIRECTORY</code> and fsync that descriptor.', 'Check every return value. A failed fsync means "not saved". Do not retry it and assume success.'],
  },
  cmp: { f: 'src/os_unix.c', fn: 'unixSync', q: 'It sometimes syncs a second descriptor. Which one, and why only once per file?', a: 'The directory that holds the file, when the UNIXFILE_DIRSYNC flag is set on a newly created journal. The name only has to be made durable once, so the flag is cleared afterwards.' },
  check: [
    ['The process is killed right after write() returns. Is the data lost?', 'No. The kernel has it and will write it out later. Only a kernel crash or power loss can lose it.'],
    ['Why sync the directory as well as the file?', 'Without that, the contents may be on disk while the name that points to them is not, so the file is missing after a crash.'],
    ['What does fdatasync skip that fsync does not?', 'Metadata that is not needed to read the data back, such as the modification time. It still writes the new size if the file grew.'],
  ],
  deeper: [
    ostep('file-intro', 'Ch. 39 "Files and Directories", 39.7 "Writing Immediately With fsync()" and 39.8 "Renaming Files"', 'Why fsync exists, and the write-then-rename pattern.'),
    book('tlpi', 'Ch. 13 "File I/O Buffering", 13.1 to 13.4', 'Every buffer between your program and the disk; 13.4 sums them up.'),
    post('Files are hard, Dan Luu', 'https://danluu.com/file-consistency/', '"Crash Consistency" and "Filesystem semantics"', 'How the simple version goes wrong on real filesystems.'),
  ],
},
{
  t: 'Swappable parts with function pointers',
  q: 'How can C code call "read" without knowing whether it is reading a disk, memory or a network?',
  why: 'SQLite runs on Unix, Windows, browsers and bare hardware from the same core. That works because the core only calls through a table of functions. You will meet the same pattern in files, page caches, virtual tables and mutexes.',
  idea: ['Put the functions an object must support into a struct of function pointers. Every object starts with a pointer to its table. The caller writes <code>f-&gt;m-&gt;read(f, …)</code> and gets whichever implementation that object carries.', 'Because the caller cannot tell, one implementation can wrap another and add behaviour. SQLite calls such a wrapper a <em>shim</em>.'],
  fig: r`
caller: f->m->read(f)
          |
   +------+--------+
   | methods table |
   +---------------+
     |          |
 memRead()   upperRead() --> calls the file it wraps`,
  eg: { lang: 'c', code: r`
#include <stdio.h>
#include <ctype.h>
typedef struct File File;
typedef struct { int (*read)(File*, char*, int); } Methods;
struct File { const Methods *m; const char *data; File *inner; };

int memRead(File *f, char *out, int n){
  int i; for(i=0; i<n && f->data[i]; i++) out[i] = f->data[i];
  return i;
}
int upperRead(File *f, char *out, int n){        /* a shim */
  int got = f->inner->m->read(f->inner, out, n);
  for(int i=0; i<got; i++) out[i] = toupper(out[i]);
  return got;
}
const Methods MEM = { memRead }, UPPER = { upperRead };

void show(File *f){ char b[32]; int n = f->m->read(f,b,31); b[n]=0; puts(b); }
int main(void){
  File a = { &MEM, "hello", 0 };
  File b = { &UPPER, 0, &a };
  show(&a);
  show(&b);                    /* same caller, new behaviour */
}` },
  build: {
    task: 'Add a third implementation, <code>CountFile</code>. It wraps any other file, passes reads through unchanged, and records how many calls and bytes went by.',
    in: r`wrap "hello" in UPPER, wrap that in COUNT
call show() twice on the outer file`,
    out: r`HELLO
HELLO
calls=2 bytes=10`,
    hints: ['Make a bigger struct whose <em>first</em> member is <code>File</code>. A pointer to one is then also a pointer to the other.', 'Cast back inside the method: <code>CountFile *c = (CountFile*)f;</code>', 'Do not change <code>show()</code>. If you need to, the abstraction has leaked.'],
  },
  cmp: { f: 'src/os.c', fn: 'sqlite3OsRead', q: 'The function body is one line. What would you have to change in SQLite to read from a new kind of storage?', a: 'Nothing in the core. You supply an sqlite3_file whose pMethods table has your own xRead. This line will call it.' },
  check: [
    ['Which line decides at run time which function is called?', 'The indirect call through the table, f->m->read(...). The object carries the choice, not the caller.'],
    ['Why must the base struct be the first member of the bigger struct?', 'C guarantees that a pointer to a struct also points at its first member, so the cast back and forth is valid.'],
    ['What is a shim?', 'An implementation that forwards to another implementation of the same interface and adds something on the way.'],
  ],
  deeper: [
    book('beej', 'Ch. 23, section 23.7 "Pointers to Functions"', 'The syntax, with small examples.'),
    book('modernc', 'Ch. 11 "Pointers", the section "Function pointers" (11.8 in the draft)', 'What the language does and does not guarantee.'),
    doc('vfs.html#shim', 'The SQLite OS Interface', '§3.4 "VFS Shims"', 'The same trick used in production.'),
  ],
},
],
'01': [
{
  t: 'Type affinity',
  q: 'You insert the text \'123\' into a column. What does SQLite actually store?',
  why: 'SQLite lets any column hold any type, but it may convert the value first. If you do not know when, comparisons silently fail to match and indexes seem not to work.',
  idea: ['The type belongs to the value, not the column. A column only has an <em>affinity</em>: a preference for how to convert what arrives. INTEGER, REAL and NUMERIC columns turn text into a number if nothing is lost. TEXT columns turn numbers into text. BLOB columns convert nothing.', 'Affinity comes from the declared type name, using substring rules in a fixed order. That is why <code>FLOATING POINT</code> surprises people: it contains "INT".'],
  fig: r`
declared type contains   affinity
  1. INT                 INTEGER   <- "FLOATING POINT" stops here
  2. CHAR, CLOB, TEXT    TEXT
  3. BLOB, or no type    BLOB
  4. REAL, FLOA, DOUB    REAL
  5. anything else       NUMERIC`,
  eg: { lang: 'sql', code: r`
CREATE TABLE t(i INT, t VARCHAR(5), n, r REAL, f FLOATING POINT);
INSERT INTO t VALUES('123', 123, '123', '123', '123');
INSERT INTO t VALUES('12x', 1.5, 1.5, '12x', 1.0);
SELECT typeof(i), typeof(t), typeof(n), typeof(r), typeof(f) FROM t;` },
  build: {
    task: 'Write <code>affinity(declared)</code> in any language, following the five rules in order. Check it against SQLite.',
    in: r`"VARCHAR(5)"  "FLOATING POINT"  "DOUBLE"
"STRING"  ""  "CHARINT"`,
    out: r`TEXT  INTEGER  REAL
NUMERIC  BLOB  INTEGER`,
    hints: ['Upper-case the name first, then test for substrings.', '<code>STRING</code> matches none of the first four rules.', 'To check: insert <code>\'1\'</code>, then <code>1.0</code>, and look at <code>typeof()</code>. INTEGER and NUMERIC look alike this way; they differ only in CAST.'],
  },
  cmp: { f: 'src/build.c', fn: 'sqlite3AffinityType', q: 'The loop stops as soon as it sees INT but keeps scanning after CHAR or REAL. Why?', a: 'INT is the highest-priority rule, so nothing later can change the answer. After CHAR, an INT might still appear further along and would win.' },
  check: [
    ['What is stored if you insert \'12x\' into an INT column?', 'The text 12x. The conversion would lose information, so it is not done.'],
    ['Why does FLOATING POINT get INTEGER affinity?', 'POINT contains INT, and the INT rule is tested first.'],
    ['How would you make a table reject the wrong type?', 'Declare it STRICT.'],
  ],
  deeper: [
    doc('datatype3.html#type_affinity', 'Datatypes In SQLite', '§3.1 "Determination Of Column Affinity" and §3.1.1', 'The exact rules and a table of examples.'),
    doc('datatype3.html#type_conversions_prior_to_comparison', 'Datatypes In SQLite', '§4.2 "Type Conversions Prior To Comparison"', 'When affinity is applied to a comparison.'),
    book('using', 'Ch. 4 "The SQL Language", under "Data Definition Language": "Column types"', 'The same rules explained from the user’s side.'),
  ],
},
{
  t: 'What a rowid is',
  q: 'When you do not declare a key, what identifies a row, and can that number be reused?',
  why: 'The rowid is the real key of almost every SQLite table: it decides where the row lives in the file. Storing a rowid somewhere else is a common bug, because it can later point at a different row.',
  idea: ['An ordinary table is a tree sorted by a hidden 64-bit integer, the rowid. Write exactly <code>INTEGER PRIMARY KEY</code> and your column becomes another name for it. <code>INT PRIMARY KEY</code> does not: it makes a separate unique index.', 'A new rowid is normally the largest existing one plus 1. Delete the last row and its number comes back. <code>AUTOINCREMENT</code> prevents that by remembering the largest value ever used in a table called <code>sqlite_sequence</code>.'],
  fig: r`
id INTEGER PRIMARY KEY     id INT PRIMARY KEY
 table tree                 index tree      table tree
 id -> row                  id -> rowid --> rowid -> row
 one lookup                 two lookups`,
  eg: { lang: 'sql', code: r`
CREATE TABLE a(id INTEGER PRIMARY KEY, x);
CREATE TABLE b(id INTEGER PRIMARY KEY AUTOINCREMENT, x);
INSERT INTO a(x) VALUES('one'),('two');
INSERT INTO b(x) VALUES('one'),('two');
DELETE FROM a WHERE id=2;
DELETE FROM b WHERE id=2;
INSERT INTO a(x) VALUES('new');
INSERT INTO b(x) VALUES('new');
SELECT 'a', id, x FROM a UNION ALL SELECT 'b', id, x FROM b;
CREATE TABLE c(id INT PRIMARY KEY, x);
INSERT INTO c VALUES(50,'fifty');
SELECT 'c', rowid, id FROM c;` },
  build: {
    task: 'Show the bug that rowid reuse causes. Make <code>users</code> and <code>notes(user_id, body)</code>. Delete the newest user but leave their note. Add another user, then join. Fix it twice: once with AUTOINCREMENT, once with a foreign key.',
    in: r`users: ann, bob      notes: (bob's id, 'secret')
delete bob, insert carol, join`,
    out: r`before the fix:      carol|secret
AUTOINCREMENT:       (no row)
ON DELETE CASCADE:   (no row, and the note is gone)`,
    hints: ['Use <code>INTEGER PRIMARY KEY</code> without AUTOINCREMENT to see the bug.', 'Foreign keys are off by default: <code>PRAGMA foreign_keys=ON</code>.', 'Look inside <code>sqlite_sequence</code> after the AUTOINCREMENT version.'],
  },
  cmp: { f: 'src/insert.c', fn: 'autoIncBegin', q: 'What does an AUTOINCREMENT insert need that an ordinary insert does not?', a: 'The sqlite_sequence table. The code reserves registers to hold the table name, the largest rowid so far and its row in sqlite_sequence. So every such insert reads and writes a second table.' },
  check: [
    ['Which declaration makes a column an alias for the rowid?', 'INTEGER PRIMARY KEY, spelled exactly that way, on a table that is not WITHOUT ROWID.'],
    ['Why is a lookup by INT PRIMARY KEY slower?', 'It searches an index to find the rowid, then searches the table.'],
    ['When is AUTOINCREMENT worth its cost?', 'When an id must never be reused, for example because other systems store it.'],
  ],
  deeper: [
    doc('fileformat2.html#representation_of_sql_tables', 'Database File Format', '§2.3 "Representation Of SQL Tables"', 'How the rowid becomes the tree’s key.'),
    doc('withoutrowid.html', 'WITHOUT ROWID', '§2 and §4', 'What changes when there is no rowid, and when that pays off.'),
    book('using', 'Ch. 6 "Database Design", under "Indexes": "INTEGER PRIMARY KEYs"', 'Practical advice on choosing the key.'),
    luke('clustering/index-organized-clustered-index', 'Ch. "Clustering Data", section "Index-Organized Table"', 'The general idea of storing the row inside the index.'),
  ],
},
{
  t: 'NULL and three-valued logic',
  q: 'Why can a UNIQUE column hold two NULLs, and why can one NULL make NOT IN return nothing?',
  why: 'NULL bugs do not raise errors. They quietly drop rows. <code>NOT IN</code> with one NULL in the list returns an empty result that looks like a correct answer.',
  idea: ['NULL means "unknown". Comparing anything with an unknown gives unknown, not true or false. A WHERE clause keeps only rows that are true, so unknown rows disappear.', '<code>x NOT IN (1, NULL)</code> means <code>x&lt;&gt;1 AND x&lt;&gt;NULL</code>. The second half is always unknown, so the whole thing can never be true. UNIQUE rejects a row only if it is known to equal another, and two unknowns are not known to be equal.'],
  fig: r`
AND     true     false    NULL
true    true     false    NULL
false   false    false    false
NULL    NULL     false    NULL      WHERE keeps only true`,
  eg: { lang: 'sql', code: r`
.nullvalue NULL
SELECT NULL = NULL, NULL IS NULL, 0 AND NULL, 1 AND NULL;
CREATE TABLE u(x UNIQUE);
INSERT INTO u VALUES(NULL),(NULL),(1);
SELECT count(*) FROM u;
CREATE TABLE a(v); INSERT INTO a VALUES(1),(2),(3);
SELECT 'NOT IN:', count(*) FROM a WHERE v NOT IN (SELECT x FROM u);
SELECT 'NOT EXISTS:', count(*) FROM a
  WHERE NOT EXISTS (SELECT 1 FROM u WHERE u.x = a.v);` },
  build: {
    task: 'Write <code>and3</code>, <code>or3</code> and <code>not3</code> in any language, with values true, false and unknown. Use them to evaluate <code>v NOT IN (list)</code>, and match SQLite.',
    in: r`2 NOT IN (1, 3)
2 NOT IN (1, NULL)
1 NOT IN (1, NULL)`,
    out: r`true
unknown
false`,
    hints: ['AND is false if either side is false, even when the other is unknown. Check that first.', 'OR is the mirror image: true if either side is true.', 'Rewrite NOT IN as a chain of <code>&lt;&gt;</code> joined by AND.'],
  },
  cmp: { f: 'src/vdbe.c', fn: 'case OP_NoConflict', q: 'Read the comment above this opcode. What does it do when the key contains a NULL, and which SQL rule is that?', a: 'It jumps straight to "no conflict" without searching the index. That is the rule that NULLs never violate UNIQUE.' },
  check: [
    ['Does WHERE x <> 5 return rows where x is NULL?', 'No. The comparison is unknown, and WHERE keeps only true.'],
    ['Which operator compares NULLs as if they were ordinary values?', 'IS, also written IS NOT DISTINCT FROM.'],
    ['Do GROUP BY and DISTINCT treat two NULLs as the same?', 'Yes. They put all NULLs together, unlike UNIQUE.'],
  ],
  deeper: [
    book('using', 'Ch. 4 "The SQL Language", under "General Syntax": "Three-Valued Logic"', 'The truth tables, with SQLite examples.'),
    doc('nulls.html', 'NULL Handling in SQLite', 'The whole page (one section)', 'How SQLite’s choices compare with other databases.'),
    doc('datatype3.html#sort_order', 'Datatypes In SQLite', '§4.1 "Sort Order"', 'Where NULLs go when you sort.'),
  ],
},
],
'02': [
{
  t: 'SQLITE_BUSY and lock upgrades',
  q: 'Two connections both read, then both try to write. Why does one fail at once, no matter how long it is willing to wait?',
  why: '"Database is locked" is the most common SQLite error in production. Raising the timeout fixes some cases and does nothing for others. This section is about telling them apart.',
  idea: ['Many connections can hold a SHARED lock to read, but only one can hold RESERVED, the right to write. A plain <code>BEGIN</code> takes no lock. It starts as a reader and asks to upgrade at the first write.', 'If A holds RESERVED, it needs all readers to leave before it can commit. If reader B also wants to write, it waits for A while A waits for B. Waiting cannot help, so SQLite refuses B immediately. <code>BEGIN IMMEDIATE</code> avoids this by asking for the write lock before reading.'],
  fig: r`
 A: BEGIN; read         B: BEGIN; read
 A: write -> RESERVED
                        B: write -> BUSY at once
 A: COMMIT needs B gone
      A waits for B  <-->  B waits for A`,
  eg: { lang: 'py', code: r`
import sqlite3, time
a = sqlite3.connect("busy.db", timeout=3, isolation_level=None)
b = sqlite3.connect("busy.db", timeout=3, isolation_level=None)
a.execute("CREATE TABLE t(n)"); a.execute("INSERT INTO t VALUES(0)")
for c in (a, b):
    c.execute("BEGIN"); c.execute("SELECT n FROM t").fetchall()
a.execute("UPDATE t SET n=n+1")
start = time.time()
try: b.execute("UPDATE t SET n=n+1")
except sqlite3.OperationalError as e: print("b:", e)
print("b waited 3 seconds:", time.time()-start > 2.5)
b.execute("ROLLBACK"); a.execute("COMMIT")
b.execute("BEGIN IMMEDIATE")      # ask for the write lock first
b.execute("UPDATE t SET n=n+1"); b.execute("COMMIT")
print("n =", a.execute("SELECT n FROM t").fetchone()[0])` },
  build: {
    task: 'Write <code>add_one(conn)</code>, which reads <code>n</code>, adds 1 in your own code, and writes it back in one transaction. Run it from two threads, each with its own connection.',
    in: r`2 threads x 500 calls, n starts at 0, timeout 5 s`,
    out: r`BEGIN:            many "database is locked" errors
BEGIN IMMEDIATE:  n = 1000, no errors`,
    hints: ['Each thread must open its own connection.', 'In Python set <code>isolation_level=None</code> so that you control BEGIN yourself.', 'If n is below 1000 with no errors, your read happened outside the transaction.'],
  },
  cmp: { f: 'src/btree.c', fn: 'btreeBeginTrans', q: 'Find the end of the do/while loop that calls the busy handler. Which condition stops it from retrying when a read transaction is already open?', a: 'The loop goes on only while pBt->inTransaction==TRANS_NONE. If this connection already holds a read lock, waiting could deadlock, so it returns BUSY without calling the busy handler.' },
  check: [
    ['When does a longer busy timeout help?', 'When the connection holds no lock yet, so it can wait safely for the writer to finish.'],
    ['What does BEGIN IMMEDIATE take that BEGIN does not?', 'The write lock (RESERVED), straight away.'],
    ['Does WAL mode remove this problem?', 'No. Readers no longer block the writer, but a reader that upgrades after someone else has written still gets SQLITE_BUSY_SNAPSHOT.'],
  ],
  deeper: [
    doc('lang_transaction.html', 'Transactions', '§2.1 and §2.2', 'Read versus write transactions, then DEFERRED, IMMEDIATE and EXCLUSIVE.'),
    doc('lockingv3.html', 'File Locking And Concurrency', '3.0 "Locking" and 5.1 "Writer starvation"', 'What each of the five lock states allows.'),
    book('using', 'Ch. 7 "C Programming Interface", under "Result Codes and Error Codes": "Database Locking" through "Avoiding Deadlocks"', 'How an application should respond to BUSY.'),
  ],
},
{
  t: 'What a commit leaves on disk',
  q: 'What files appear while a transaction is open, and how do the two journal modes differ?',
  why: 'Those extra files are part of the database. People lose data by copying only the <code>.db</code> file, or by deleting a "leftover" journal. Seeing the files yourself makes P13 and P14 much easier.',
  idea: ['In the default mode, SQLite saves the <em>old</em> pages to <code>-journal</code>, then changes the database in place. If it crashes, it copies the old pages back. Deleting the journal is the commit.', 'In WAL mode it does the opposite. The database is left alone and the <em>new</em> pages are appended to <code>-wal</code>. A commit is one more record in that file. Later, a checkpoint copies them into the database.'],
  fig: r`
rollback:  old page --> x.db-journal
           new page --> x.db            (commit = delete journal)
WAL:       new page --> x.db-wal        (commit = append a mark)
           x.db changes later, at a checkpoint`,
  eg: { lang: 'py', code: r`
import sqlite3, os, glob
def look(when): print(f"  {when:<9}", sorted(glob.glob("j.db*")))
for mode in ("DELETE", "WAL"):
    for f in glob.glob("j.db*"): os.remove(f)
    c = sqlite3.connect("j.db", isolation_level=None)
    c.execute(f"PRAGMA journal_mode={mode}")
    c.execute("CREATE TABLE t(x)")
    print(mode)
    c.execute("BEGIN"); c.execute("INSERT INTO t VALUES(1)")
    look("in txn")
    c.execute("COMMIT"); look("committed")
    c.close(); look("closed")` },
  build: {
    task: 'Count the disk syncs. Write a script that does 100 single-row inserts, each its own transaction. Run it under strace in each mode and explain the difference.',
    in: r`strace -f -c -e trace=fsync,fdatasync python3 ins.py MODE SYNC
MODE SYNC = DELETE FULL | WAL FULL | WAL NORMAL`,
    out: r`DELETE FULL    several hundred syncs (a few per commit)
WAL FULL       about 100 (one per commit)
WAL NORMAL     only a handful (checkpoints)`,
    hints: ['Set <code>PRAGMA synchronous</code> after opening the connection, not once in the file. It is not stored.', 'Create the table before you start counting, or expect a few extra.', 'Then do all 100 inserts in one transaction and compare again.'],
  },
  cmp: { f: 'src/pager.c', fn: 'sqlite3PagerCommitPhaseOne', q: 'Find <code>if( pagerUseWal(pPager) )</code>. What does the WAL branch do, and which steps does the other branch need that it does not?', a: 'It appends the dirty pages to the WAL with pagerWalFrames(). The other branch must finish and sync the journal, write the pages into the database file and sync that too.' },
  check: [
    ['Which file holds old data and which holds new data?', 'The -journal holds old pages. The -wal holds new pages.'],
    ['Why is copying only the .db file of a live WAL database wrong?', 'Recent commits may exist only in the -wal file.'],
    ['What can you lose with synchronous=NORMAL in WAL mode?', 'The most recent commits if the power fails. The database stays consistent.'],
  ],
  deeper: [
    doc('wal.html', 'Write-Ahead Logging', '§2, §2.1 and §2.3', 'How WAL works, checkpoints, and the performance trade-off.'),
    post('How SQLite helps you do ACID, Ben Johnson', 'https://fly.io/blog/sqlite-internals-rollback-journal/', '"Copying out to the journal" and "When sandwiches go bad"', 'The rollback journal in pictures.'),
    book('dbi', 'Ch. 5 "Transaction Processing and Recovery", heading "Recovery"', 'Undo and redo logs in databases generally.'),
    book('haldar', 'Chapter "Transaction Management" (p. 85) and its part "Commit protocol" (p. 101)', 'A book-length account of the same steps.'),
  ],
},
],
'03': [
{
  t: 'The life of a prepared statement',
  q: 'What happens between handing SQLite a string and getting a row back?',
  why: 'Every language binding sits on these five calls. Knowing them explains why reusing a statement is fast, why a forgotten reset holds a lock, and why bound values cannot be used for SQL injection.',
  idea: ['<code>prepare</code> compiles SQL text into a small program. <code>bind</code> fills in its parameters. Each <code>step</code> runs the program until it has a row to give you, or until it is done. <code>reset</code> rewinds the program without recompiling. <code>finalize</code> frees it.', 'Because the text is compiled before the values arrive, a value can never change what the statement means.'],
  fig: r`
"SELECT ..." --prepare--> [ready] --step--> ROW --step--> ROW
                             ^                             |
                             +---- reset <---- DONE <--step+
                          finalize: freed`,
  eg: { lang: 'c', api: true, code: r`
#include <stdio.h>
#include "sqlite3.h"
int main(void){
  sqlite3 *db; sqlite3_stmt *s;
  sqlite3_open(":memory:", &db);
  sqlite3_exec(db, "CREATE TABLE p(name, age);"
    "INSERT INTO p VALUES('ann',30),('bob',40),('cy',50)", 0,0,0);
  sqlite3_prepare_v2(db, "SELECT name FROM p WHERE age>?1", -1, &s, 0);
  int limit[] = {35, 45};
  for(int i=0; i<2; i++){               /* compiled once, run twice */
    sqlite3_bind_int(s, 1, limit[i]);
    printf("age > %d:", limit[i]);
    while( sqlite3_step(s)==SQLITE_ROW )
      printf(" %s", sqlite3_column_text(s, 0));
    printf("\n");
    sqlite3_reset(s);
  }
  sqlite3_finalize(s); sqlite3_close(db);
}` },
  build: {
    task: 'Write <code>int run(sqlite3 *db, const char *sql)</code>, which runs <em>several</em> statements from one string and prints each row. Then compare it with <code>sqlite3_exec()</code>.',
    in: r`"CREATE TABLE t(a,b); INSERT INTO t VALUES(1,NULL);
 SELECT * FROM t; -- done
 SELECT 7;"`,
    out: r`1|NULL
7`,
    hints: ['The last argument of <code>sqlite3_prepare_v2</code> tells you where the next statement starts.', 'A comment or trailing space compiles to a NULL statement. Skip it; it is not an error.', '<code>sqlite3_column_text</code> returns a NULL pointer for SQL NULL.'],
  },
  cmp: { f: 'src/vdbeapi.c', fn: 'sqlite3_step', q: 'The loop recompiles the statement when the schema has changed. Why does it refuse to do that once a row has been returned?', a: 'You have already seen rows from the old program. Restarting would repeat or change them. So cnt is set to the maximum if pResultRow is set, and the error is reported.' },
  check: [
    ['What does reset keep, and what does it drop?', 'It keeps the compiled program and the bound values. It ends the current run and releases its locks.'],
    ['Why can a bound value not inject SQL?', 'Parsing is finished before the value is attached, so the value is only ever data.'],
    ['How long is the pointer from sqlite3_column_text valid?', 'Until the next step, reset or finalize, or a type conversion on the same column.'],
  ],
  deeper: [
    doc('cintro.html', 'An Introduction To The SQLite C/C++ Interface', '§3, §4 and §6', 'The core objects, their usual order, and reuse with bindings.'),
    book('using', 'Ch. 7 "C Programming Interface", under "Prepared Statements": "Statement Life Cycle" and "Statement Transitions"', 'Each state and the calls that move between them.'),
  ],
},
{
  t: 'Teaching SQL a new function',
  q: 'How does an aggregate written in C remember its running total between rows?',
  why: 'Your code is called once per row with no memory of its own, and several groups may be in progress. Static variables would mix them up. SQLite’s answer, the aggregate context, is also how sum() and count() work.',
  idea: ['An aggregate has two callbacks. <code>xStep</code> runs for every row, <code>xFinal</code> runs once per group. In both you call <code>sqlite3_aggregate_context(ctx, n)</code>. The first call in a group gives you <code>n</code> zeroed bytes. Later calls in the same group return the same bytes, and SQLite frees them for you.'],
  fig: r`
group 'a': step(2) step(3) final --> 6
             |       |      |
             +--[ ctx a ]---+     zeroed on first use
group 'b': step(5) ... own [ ctx b ]`,
  eg: { lang: 'c', api: true, code: r`
#include <stdio.h>
#include "sqlite3.h"
typedef struct { double p; int n; } Prod;
void step(sqlite3_context *c, int argc, sqlite3_value **v){
  Prod *s = sqlite3_aggregate_context(c, sizeof *s);
  if( !s || sqlite3_value_type(v[0])==SQLITE_NULL ) return;
  if( s->n++==0 ) s->p = 1;              /* memory starts as zero */
  s->p *= sqlite3_value_double(v[0]);
}
void final(sqlite3_context *c){
  Prod *s = sqlite3_aggregate_context(c, 0);  /* 0: do not create */
  if( s && s->n ) sqlite3_result_double(c, s->p);
}                                        /* no result set: NULL */
int show(void *x, int n, char **v, char **k){
  printf("%s %s\n", v[0], v[1] ? v[1] : "NULL"); return 0; }
int main(void){
  sqlite3 *db; sqlite3_open(":memory:", &db);
  sqlite3_create_function(db, "product", 1,
    SQLITE_UTF8|SQLITE_DETERMINISTIC, 0, 0, step, final);
  sqlite3_exec(db, "CREATE TABLE t(g,x);"
   "INSERT INTO t VALUES('a',2),('b',5),('a',3),('c',NULL);", 0,0,0);
  sqlite3_exec(db, "SELECT g, product(x) FROM t GROUP BY g", show,0,0);
  sqlite3_exec(db, "SELECT 'none', product(x) FROM t WHERE 0", show,0,0);
  sqlite3_close(db);
}` },
  build: {
    task: 'Write the aggregate <code>spread(x)</code>: the maximum minus the minimum, ignoring NULLs. Then make it work as a window function.',
    in: r`rows 4, NULL, 10, 7
SELECT spread(x) FROM t
SELECT spread(x) FROM t WHERE 0`,
    out: r`6.0
NULL`,
    hints: ['A zeroed struct cannot tell "no rows yet" from "minimum is 0". Keep a count.', 'For the window version register with <code>sqlite3_create_window_function</code>.', '<code>xInverse</code> removes a row from the frame. A single min and max cannot be undone, so think about what you must store instead.'],
  },
  cmp: { f: 'src/vdbeapi.c', fn: 'sqlite3_aggregate_context', q: 'How does SQLite know whether this is the first call in the group?', a: 'It checks the MEM_Agg flag on the register that belongs to this group’s accumulator. If the flag is not set, it allocates zeroed memory and sets the flag.' },
  check: [
    ['Why pass 0 as the size in xFinal?', 'If there were no rows, xStep never ran. Passing 0 means "give me the context if it exists", so nothing is allocated for no reason.'],
    ['What does SQLITE_DETERMINISTIC promise?', 'The same arguments always give the same result, so the planner may compute it once and it may be used in indexes.'],
    ['Why not keep the total in a static variable?', 'Groups, nested queries and threads would all share it.'],
  ],
  deeper: [
    doc('appfunc.html', 'Application-Defined SQL Functions', '§2.3.2 and §2.3.3', 'The aggregate callbacks, then the two extra ones for window functions.'),
    book('using', 'Ch. 9 "SQL Functions and Extensions", under "Aggregate Functions": "Aggregate Context"', 'The same pattern with a longer worked example.'),
  ],
},
{
  t: 'Running SQL you do not trust',
  q: 'If a user can type any SELECT, how do you stop them reading the wrong table?',
  why: 'Checking the text of the query does not work: views, subqueries and table-valued functions hide what is really read. The check has to happen after SQLite has worked out what the query means.',
  idea: ['Register an <em>authorizer</em>. While compiling, SQLite calls it for each action: read this column, call this function, attach a database. Return OK, DENY (the statement fails to compile), or IGNORE (a column reads as NULL).', 'It runs when the statement is prepared, not when it runs. So a denied query never starts.'],
  fig: r`
"SELECT * FROM v" --> parse --> resolve names --> bytecode
                                   |
                     authorizer(READ, users, password)
                       OK / DENY / IGNORE`,
  eg: { lang: 'py', code: r`
import sqlite3
c = sqlite3.connect(":memory:")
c.executescript("""CREATE TABLE users(name, password);
  INSERT INTO users VALUES('ann','hunter2');
  CREATE VIEW v AS SELECT * FROM users;""")
def auth(action, a1, a2, db, source):
    if action == sqlite3.SQLITE_READ and a2 == "password":
        return sqlite3.SQLITE_IGNORE
    if action in (sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ):
        return sqlite3.SQLITE_OK
    return sqlite3.SQLITE_DENY        # everything not listed
c.set_authorizer(auth)
print(c.execute("SELECT * FROM users").fetchall())
print(c.execute("SELECT * FROM v").fetchall())
for q in ("DELETE FROM users", "SELECT upper(name) FROM users"):
    try: c.execute(q)
    except sqlite3.DatabaseError as e: print(e)` },
  build: {
    task: 'Write an allow-list authorizer: SELECT on tables <code>pub</code> and <code>tags</code> only, plus the functions count, sum and lower. Then attack it.',
    in: r`SELECT count(*) FROM pub
SELECT * FROM secret
WITH x AS (SELECT * FROM secret) SELECT * FROM x
SELECT * FROM pragma_table_info('secret')
ATTACH 'other.db' AS o`,
    out: r`allowed
denied (the other four)`,
    hints: ['Deny by default. A list of bad things is never complete.', 'Log the five arguments first, so you can see what each attack looks like from inside.', 'A query can still be too slow. Add <code>sqlite3_progress_handler</code> or <code>sqlite3_limit</code>.'],
  },
  cmp: { f: 'src/auth.c', fn: 'sqlite3AuthReadCol', q: 'What happens to the statement on DENY, and what tells you this is compile time?', a: 'It calls sqlite3ErrorMsg(pParse, "access to %z is prohibited") and sets pParse->rc to SQLITE_AUTH. The Parse object exists only while a statement is being compiled.' },
  check: [
    ['Why not search the SQL text for forbidden table names?', 'A view or CTE can read the table without its name appearing, and quoting can disguise it.'],
    ['DENY or IGNORE for a password column?', 'IGNORE lets SELECT * keep working with NULL in its place. DENY makes the whole query fail.'],
    ['Does the authorizer limit how long a query runs?', 'No. It decides what may be accessed. Use limits or a progress handler for time.'],
  ],
  deeper: [
    doc('security.html', 'Defense Against The Dark Arts', '§1.1 "Untrusted SQL Inputs" and §1.2 "Untrusted SQLite Database Files"', 'The official checklist. The authorizer is one item on it.'),
    doc('c3ref/set_authorizer.html', 'sqlite3_set_authorizer()', 'The whole page', 'Exactly when the callback runs and what each return code does.'),
  ],
},
],
};
