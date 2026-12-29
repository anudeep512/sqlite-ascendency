// Sections for topics P15 to P18. Shape documented in ../../README.md.
import { book, paper, doc, post, ostep } from './refs.mjs';
const r = String.raw;
export default {
'15': [
{
  t: 'A layer between SQLite and the system',
  q: 'How can the same SQLite run on a phone, a browser and a satellite without changing its code?',
  why: 'SQLite never calls <code>read()</code> or <code>write()</code> directly. It goes through a small table of functions called the VFS. You can put your own in between to count, encrypt, copy, or break file operations. Encryption add-ons and SQLite’s own crash tests depend on this.',
  idea: ['A VFS is a struct of function pointers. <code>xOpen</code> opens a file and attaches a second table of functions for that file: xRead, xWrite, xSync, xLock and so on.', 'A <strong>shim</strong> is a VFS that does a little work and then passes each call to the real one. The example below counts calls. It takes a shortcut by changing the table of the real file. A full shim has a file object of its own.'],
  fig: r`
pager.c  -->  sqlite3OsWrite()
                   |
              your shim: xWrite  (count it)
                   |
              unix VFS: xWrite  -->  pwrite()  -->  disk`,
  eg: { lang: 'c', api: true, code: r`
#include <stdio.h>
#include <string.h>
#include "sqlite3.h"
static sqlite3_vfs *real, shim;
static sqlite3_io_methods mine[2], io;       /* [0] database, [1] journal */
static int nW, nS; static sqlite3_int64 bytes;
static int xWrite(sqlite3_file *f, const void *p, int n, sqlite3_int64 at){
  nW++; bytes += n; return io.xWrite(f, p, n, at);
}
static int xSync(sqlite3_file *f, int flags){ nS++; return io.xSync(f, flags); }
static int xOpen(sqlite3_vfs *v, const char *z, sqlite3_file *f, int fl, int *out){
  int rc = real->xOpen(real, z, f, fl, out);
  if( f->pMethods ){
    sqlite3_io_methods *m = &mine[(fl & SQLITE_OPEN_MAIN_DB)==0];
    *m = io = *f->pMethods;                 /* keep all other functions */
    m->xWrite = xWrite; m->xSync = xSync; f->pMethods = m;
  }
  return rc;
}
static void show(const char *z){
  printf("%-22s %4d writes %7lld bytes %3d syncs\n", z, nW, bytes, nS);
  nW = nS = 0; bytes = 0;
}
int main(void){
  sqlite3 *db; sqlite3_stmt *s;
  real = sqlite3_vfs_find(0); shim = *real;
  shim.zName = "count"; shim.xOpen = xOpen; shim.pNext = 0;
  sqlite3_vfs_register(&shim, 0);
  sqlite3_open_v2("v.db", &db, SQLITE_OPEN_READWRITE|SQLITE_OPEN_CREATE, "count");
  sqlite3_exec(db, "CREATE TABLE t(x)", 0, 0, 0);              show("create table");
  sqlite3_exec(db, "INSERT INTO t VALUES(1)", 0, 0, 0);        show("1 insert");
  sqlite3_exec(db, "INSERT INTO t VALUES(2),(3),(4)", 0, 0, 0); show("3 rows, 1 statement");
  sqlite3_prepare_v2(db, "SELECT * FROM t", -1, &s, 0);
  while( sqlite3_step(s)==SQLITE_ROW ){} sqlite3_finalize(s);  show("read all");
  return sqlite3_close(db);
}` },
  build: {
    task: 'Turn the shim into a fault injector: make the Nth write fail with <code>SQLITE_IOERR_WRITE</code>, and check that no data is lost.',
    in: r`a table with 100 rows; an UPDATE of all of them
N = 1, 2, 3 ... until the UPDATE succeeds`,
    out: r`N=1..k: the UPDATE returns SQLITE_IOERR
        after reopening: all 100 rows old, integrity_check = ok
N=k+1:  all 100 rows new`,
    hints: ['Fail every write after the Nth as well, as if the disk had gone away.', 'Close, then reopen with the ordinary VFS before you check.', 'Then try the harder test: do the Nth write only half, and report an error.'],
  },
  cmp: { f: 'src/os.c', fn: 'int sqlite3OsOpen(', q: 'What does it do with the flags before calling xOpen? How can a VFS tell a journal from the main database?', a: 'It masks out flags that mean nothing to a VFS, such as FULLMUTEX. Among those it passes on is the kind of file: SQLITE_OPEN_MAIN_DB, MAIN_JOURNAL, WAL and so on.' },
  check: [
    ['Which part of SQLite calls the VFS most?', 'The pager. The B-tree layer never sees files.'],
    ['Why does the VFS also provide time and random numbers?', 'Those come from the operating system too, and tests need to control them.'],
    ['Name one real use of a shim.', 'Compression, encryption, statistics, replication or fault injection.'],
  ],
  deeper: [
    doc('vfs.html', 'The SQLite OS Interface or "VFS"', '§2, §3.4 and §3.5', 'What a VFS must provide, and how the shims shipped with SQLite are built.'),
  ],
},
{
  t: 'The strange rule of POSIX locks',
  q: 'Why can closing a file remove a lock that a different part of your program holds?',
  why: 'This rule can corrupt a database without any error message. SQLite has a lot of code to work around it, and your program can still trigger it by opening the database file itself.',
  idea: ['Unix <code>fcntl</code> locks belong to the pair (process, file), not to one open file descriptor. If the same process opens the file twice and closes <em>either</em> descriptor, <strong>all</strong> its locks on that file disappear.', 'So SQLite keeps one shared record per file for the whole process. If a connection closes while another one holds a lock, it does not really close the descriptor. It puts it aside until the lock is released.'],
  fig: r`
one process:   fd 3 --lock--+
                            +--> file "x"   LOCKED
               fd 4 --------+

close(4)  -->  the lock from fd 3 is gone too.
Another process can now write. Nobody was told.`,
  eg: { lang: 'py', code: r`
import fcntl, subprocess, sys
CHILD = """
import fcntl
f = open('x', 'r+')
try: fcntl.lockf(f, fcntl.LOCK_EX | fcntl.LOCK_NB); print('gets the lock')
except OSError: print('is refused')
"""
def other(when):
    out = subprocess.run([sys.executable, "-c", CHILD], capture_output=True, text=True)
    print(f"{when:<34} another process {out.stdout.strip()}")
open("x", "w").close()
a = open("x", "r+")
fcntl.lockf(a, fcntl.LOCK_EX);  other("we lock through a:")
b = open("x"); b.close();       other("we open and close b:")
print("a is still open:", not a.closed)` },
  build: {
    task: 'Write <code>lock_open(path)</code> and <code>lock_close(f)</code>, which make the second half of the example safe inside one process.',
    in: r`a = lock_open("x"); lock(a)
b = lock_open("x"); lock_close(b)
then: unlock(a)`,
    out: r`after lock_close(b): the other process is refused
after unlock(a):     it gets the lock, and b's descriptor is closed`,
    hints: ['Two paths can name the same file. Use the pair (st_dev, st_ino) from <code>os.fstat</code> as the key.', 'Keep a lock count and a list of descriptors waiting to be closed for each file.', 'Linux also has <code>F_OFD_SETLK</code>, whose locks belong to the descriptor. Why might SQLite not depend on it?'],
  },
  cmp: { f: 'src/os_unix.c', fn: 'static int unixClose', q: 'What does it do when pInode->nLock is not zero?', a: 'It does not close the descriptor. It calls setPendingFd(), which puts it on the inode’s pUnused list, to be closed when the last lock is released.' },
  check: [
    ['Your program copies the live database with open(), read() and close(). What can go wrong?', 'If the same process has it open in SQLite, close() drops SQLite’s locks. Use the backup API or VACUUM INTO.'],
    ['Why is the key an inode and not a file name?', 'Links and different paths can lead to the same file.'],
    ['Why is running two copies of the SQLite library in one process dangerous?', 'Each has its own record of locks, so one can drop the other’s.'],
  ],
  deeper: [
    book('tlpi', 'Ch. 55 "File Locking", sections 55.3 and 55.3.5', 'The full fcntl rules, then the section on this exact behaviour.'),
    post('File-private POSIX locks, Jeff Layton (LWN)', 'https://lwn.net/Articles/586904/', '"The problems with POSIX locking" and "File-private POSIX locks"', 'Why the rule is as it is, and the newer kind of lock that repairs it.'),
    doc('howtocorrupt.html', 'How To Corrupt An SQLite Database File', '§2.2 and §2.3', 'The two ways an application can trigger it.'),
  ],
},
],
'16': [
{
  t: 'A faster malloc for small things',
  q: 'Why does each connection keep its own small pool of memory?',
  why: 'Preparing one statement makes dozens of tiny, short-lived allocations. A general allocator must handle every size and every thread, so it costs more than it needs to here. The idea in this section is used in databases, kernels and games.',
  idea: ['Cut one block of memory into equal slots and link the free ones in a list. To allocate, take the first. To free, put it back at the front. Each takes a few instructions, with no search and no lock.', 'The rule is simple: if the request fits in a slot and one is free, use it. Otherwise call the normal <code>malloc</code>. SQLite calls this <strong>lookaside</strong>.'],
  fig: r`
pFree --> [slot 2] --> [slot 0] --> [slot 3] --> 0

alloc:  take slot 2,  pFree --> [slot 0] --> ...
free 1: slot 1 goes first, pFree --> [slot 1] --> ...
too big, or none left: malloc()`,
  eg: { lang: 'c', code: r`
#include <stdio.h>
#include <stdlib.h>
#define SLOT 128
#define N 4
typedef struct Slot { struct Slot *pNext; } Slot;
static _Alignas(16) char pool[N*SLOT];
static Slot *pFree; static int hit, tooBig, empty;
void init(void){
  for(int i=N-1; i>=0; i--){
    Slot *s = (Slot*)(pool + i*SLOT); s->pNext = pFree; pFree = s;
  }
}
void *get(size_t n){
  if( n>SLOT ){ tooBig++; return malloc(n); }
  if( pFree ){ Slot *s = pFree; pFree = s->pNext; hit++; return s; }
  empty++; return malloc(n);
}
void give(void *p){
  if( (char*)p>=pool && (char*)p<pool+N*SLOT ){
    ((Slot*)p)->pNext = pFree; pFree = p;
  }else free(p);
}
int slot(void *p){ return (int)(((char*)p-pool)/SLOT); }
int main(void){
  init();
  void *a = get(20), *b = get(100);
  printf("a is slot %d, b is slot %d\n", slot(a), slot(b));
  give(a);
  void *c = get(50); printf("after giving a back, c is slot %d\n", slot(c));
  void *big = get(5000), *x[3];
  for(int i=0; i<3; i++) x[i] = get(8);
  printf("hits %d, too big %d, pool empty %d\n", hit, tooBig, empty);
  give(b); give(c); give(big); for(int i=0; i<3; i++) give(x[i]);
}` },
  build: {
    task: 'Add a second pool of small slots (128 bytes) beside a pool of 1,200-byte slots, with the same total memory. Measure whether it helps.',
    in: r`total 120,000 bytes
10,000 requests: 80% of 16-128 bytes, 20% of 129-1200 bytes
each freed after 50 later requests`,
    out: r`a table: layout | hits | fell back to malloc
the two-size layout should serve more requests from the pool
once you keep more than 100 objects alive`,
    hints: ['Tell which pool a pointer belongs to by comparing addresses.', 'If the small pool is empty, try the large one before malloc.', 'With only 50 alive, both layouts always hit. Raise the number and find the point where they differ.'],
  },
  cmp: { f: 'src/malloc.c', fn: 'void *sqlite3DbMallocRawNN', q: 'There are two lists, pFree and pInit. What is the point of the second?', a: 'pInit holds slots that have never been used. By taking recycled slots from pFree first, SQLite keeps using memory that is already in the CPU cache, and can report how many slots were ever needed.' },
  check: [
    ['Why does lookaside need no lock of its own?', 'It belongs to one connection, and the connection’s mutex is already held.'],
    ['What is wasted when a 20-byte request gets a 128-byte slot?', '108 bytes. This is internal fragmentation, the price of having equal slots.'],
    ['How can free() know whether to use the pool or the heap?', 'By checking whether the address is inside the pool.'],
  ],
  deeper: [
    ostep('vm-freespace', 'Ch. 17 "Free-Space Management", section 17.4, heading "Segregated Lists"', 'The general idea, including slab allocators in kernels.'),
    doc('malloc.html', 'Dynamic Memory Allocation In SQLite', '§3.3 "Lookaside memory allocator" and §3.3.1', 'Why it was added and how to size it.'),
  ],
},
{
  t: 'Surviving a failed malloc',
  q: 'How do you test the code that runs only when memory runs out?',
  why: 'Error paths are the least tested code in most programs. SQLite’s method finds every one of them, and works just as well for disk errors, network errors, or any other failure.',
  idea: ['Replace <code>malloc</code> with a version that fails on call number N. Run the operation with N = 1, then 2, then 3, until it succeeds. Every allocation in the operation has then failed once.', 'After each failure, check three things: the error was reported, no memory leaked, and the data is unharmed.'],
  fig: r`
N=1   X                          -> NOMEM, checks pass
N=2   ok X                       -> NOMEM, checks pass
N=3   ok ok X                    -> NOMEM, checks pass
...
N=k   ok ok ok ... ok            -> success: all tested`,
  eg: { lang: 'c', api: true, code: r`
#include <stdio.h>
#include "sqlite3.h"
static sqlite3_mem_methods real; static int countdown;
static void *xMalloc(int n){
  if( countdown>0 && --countdown==0 ) return 0;
  return real.xMalloc(n);
}
static void *xRealloc(void *p, int n){
  if( countdown>0 && --countdown==0 ) return 0;
  return real.xRealloc(p, n);
}
int main(void){
  sqlite3_mem_methods m;
  sqlite3_config(SQLITE_CONFIG_GETMALLOC, &real);
  m = real; m.xMalloc = xMalloc; m.xRealloc = xRealloc;
  sqlite3_config(SQLITE_CONFIG_MALLOC, &m);
  sqlite3_config(SQLITE_CONFIG_LOOKASIDE, 0, 0);
  sqlite3_initialize();
  int n, nomem = 0, leaks = 0;
  sqlite3_int64 before = sqlite3_memory_used();
  for(n=1; n<100000; n++){
    sqlite3 *db = 0;
    countdown = n;
    int rc = sqlite3_open(":memory:", &db);
    if( rc==SQLITE_OK ) rc = sqlite3_exec(db,
        "CREATE TABLE t(a,b); INSERT INTO t VALUES(1,2);"
        "SELECT max(a) FROM t GROUP BY b ORDER BY 1", 0, 0, 0);
    int unused = countdown>0; countdown = 0;
    sqlite3_close(db);
    if( sqlite3_memory_used()!=before ) leaks++;
    if( unused ) break;                       /* nothing failed this time */
    if( rc==SQLITE_NOMEM ) nomem++;
  }
  printf("tried at least 100 failures: %s\n", n>100 ? "yes" : "no");
  printf("nearly all reported NOMEM:   %s\n", nomem>=(n-1)*9/10 ? "yes" : "no");
  printf("runs that leaked memory:     %d\n", leaks);
  return leaks;
}` },
  build: {
    task: 'Apply the method to code of your own: a function that reads a file into a linked list of lines.',
    in: r`a file with 5 lines
a wrapper xmalloc(n) that fails on call number N`,
    out: r`N=1..k: returns an error, frees everything it had allocated
N=k+1:  returns 5 lines
valgrind: no leaks for any N`,
    hints: ['Count live allocations in the wrapper: +1 on malloc, −1 on free. The total must be zero at the end.', 'The usual bug: the list is dropped when one node fails.', 'Test the second mode too: call N <em>and all later calls</em> fail.'],
  },
  cmp: { f: 'src/malloc.c', fn: 'void *sqlite3OomFault', q: 'SQLite does not check every malloc result by returning an error at once. What does it do instead?', a: 'It sets db->mallocFailed. Code can carry on with a null result, and later allocations fail at once too. Statements that are running are interrupted, and the error is reported at a few well-chosen points.' },
  check: [
    ['How do you know that the loop has covered every allocation?', 'The operation finished without the injected failure happening.'],
    ['Why might a few runs succeed although one malloc failed?', 'Some allocations are optional, such as a larger cache. SQLite calls these failures benign.'],
    ['Why is one sticky flag simpler than an error code from every function?', 'There are far fewer branches to write and to test, and no path can forget to pass the error on.'],
  ],
  deeper: [
    doc('testing.html', 'How SQLite Is Tested', '§3.1 "Out-Of-Memory Testing", then §3.2 and §3.3', 'The same loop, then for I/O errors and crashes.'),
    doc('malloc.html', 'Dynamic Memory Allocation In SQLite', '§2 "Testing" and §4 "Mathematical Guarantees Against Memory Allocation Failures"', 'How the tests run, and how to make sure that malloc never fails.'),
  ],
},
{
  t: 'What "thread-safe" does and does not mean',
  q: 'If SQLite is thread-safe, why can sharing one connection between threads still give wrong results?',
  why: 'Many bugs in servers come from this confusion. The library protects its own memory. It cannot know which of your statements belong together.',
  idea: ['A <strong>mutex</strong> lets one thread through at a time. In <em>serialized</em> mode, each call on a connection takes the connection’s mutex, so nothing inside SQLite is damaged.', 'But a transaction belongs to the <strong>connection</strong>, not to the thread. If two threads share a connection, they share a transaction as well. A rollback by one also removes the other’s work. The remedy is one connection per thread.'],
  fig: r`
one connection                  one connection each
thread A   thread B             thread A      thread B
BEGIN                           BEGIN
INSERT a                        INSERT a
           INSERT b             ROLLBACK
ROLLBACK   (b is lost!)                       INSERT b  (kept)`,
  eg: { lang: 'py', code: r`
import sqlite3, threading
def run(f):                               # run f in a thread of its own
    t = threading.Thread(target=f); t.start(); t.join()
def test(shared):
    name = f"{shared}.db"
    new = lambda: sqlite3.connect(name, isolation_level=None,
                                  check_same_thread=False)
    a = new(); a.execute("CREATE TABLE t(x)")
    b = a if shared else new()
    run(lambda: (a.execute("BEGIN"), shared and a.execute("INSERT INTO t VALUES('a')")))
    run(lambda: b.execute("INSERT INTO t VALUES('b')"))
    run(lambda: a.execute("ROLLBACK"))
    return new().execute("SELECT x FROM t").fetchall()
print("library is thread-safe:", sqlite3.threadsafety == 3)
print("one connection shared: ", test(True))
print("one connection each:   ", test(False))` },
  build: {
    task: 'Write a small connection pool: <code>acquire()</code>, <code>release(c)</code>, and a limit of 4. Use it from 16 threads.',
    in: r`16 threads, each adds 1 to a counter row 100 times:
BEGIN IMMEDIATE; read n; write n+1; COMMIT`,
    out: r`counter = 1600
never more than 4 connections open
with plain BEGIN: some threads get SQLITE_BUSY. Why?`,
    hints: ['Use a condition variable, so that a waiting thread sleeps and does not spin.', 'Set <code>busy_timeout</code> on each connection.', 'When a connection comes back, make sure that no transaction is open.'],
  },
  cmp: { f: 'src/main.c', fn: 'static int openDatabase', q: 'Find isThreadsafe. Which open flags decide it, and what is different when it is 0?', a: 'SQLITE_OPEN_NOMUTEX sets it to 0 and SQLITE_OPEN_FULLMUTEX sets it to 1. Otherwise the global setting is used. When it is 0, the connection has no mutex, so using it from two threads at once is unsafe.' },
  check: [
    ['What are the three threading modes?', 'Single-thread: no mutexes at all. Multi-thread: a connection may be used by one thread at a time. Serialized: any use is safe for the library.'],
    ['Why might you choose multi-thread mode?', 'It avoids taking a mutex on every call, when each thread already has its own connection.'],
    ['Do two connections in one process wait for each other when writing?', 'Yes, just as two processes do. There is one writer per database file.'],
  ],
  deeper: [
    doc('threadsafe.html', 'Using SQLite In Multi-Threaded Applications', '§2, §3 and §4', 'The three modes and the three moments when you can choose one.'),
    ostep('threads-locks', 'Ch. 28 "Locks", sections 28.1 and 28.2', 'What a lock guarantees, from the beginning.'),
    book('tlpi', 'Ch. 30 "Threads: Thread Synchronization", sections 30.1.1, 30.1.2 and 30.1.7', 'Pthread mutexes in practice, recursive ones included.'),
    book('beej', 'Ch. 39, section 39.7', 'The same in standard C11 threads.'),
  ],
},
],
'17': [
{
  t: 'Tables that are really code',
  q: 'How can SELECT read from something that is not a table at all?',
  why: 'Virtual tables let SQL query a CSV file, a directory, a web service or a sequence of numbers. Full-text and spatial search are built the same way. The hard part is telling the planner what your code can do quickly.',
  idea: ['You provide a set of functions. For reading they work like a cursor: <code>xFilter</code> starts, <code>xNext</code> moves, <code>xColumn</code> gives a value, and <code>xEof</code> says when to stop.', 'Before that comes the interesting one. In <code>xBestIndex</code>, SQLite says: "I have these conditions on these columns. Which can you use, and what would it cost?" Your answer includes a number that is handed back to <code>xFilter</code>, so that it knows which plan was chosen.'],
  fig: r`
planner: WHERE value>=5 AND start=1 AND stop=100
   |
   |  xBestIndex: "can you use these?"
   v
your code: "yes, all; cost 96; plan number 0x103"
   |
   |  xFilter(plan 0x103, values 1, 100, 5)
   v
xColumn, xNext, xColumn, xNext ... xEof`,
  eg: { lang: 'sql', code: r`
.eqp on
.print two arguments:
SELECT count(*) FROM generate_series(1,100);
.print a condition on value:
SELECT count(*) FROM generate_series(1,100) WHERE value>=95;
.print descending, with a limit:
SELECT value FROM generate_series(1,1000000000)
 ORDER BY value DESC LIMIT 2;` },
  build: {
    task: 'Write a virtual table <code>primes(value)</code> as a loadable extension in C. It has no end, so it must use the conditions it is given.',
    in: r`SELECT value FROM primes WHERE value<20;
SELECT value FROM primes LIMIT 5;
SELECT count(*) FROM primes WHERE value BETWEEN 100 AND 200;`,
    out: r`2 3 5 7 11 13 17 19
2 3 5 7 11
21`,
    hints: ['Start from <code>ext/misc/templatevtab.c</code>, which is made to be copied.', 'In xBestIndex, look for an upper limit on column 0. Set <code>argvIndex</code> to receive its value in xFilter.', 'Without an upper limit, give a huge cost, but still work: LIMIT stops the loop.'],
  },
  cmp: { f: 'ext/misc/series.c', fn: 'static int seriesBestIndex', q: 'Which bits of idxNum stand for start, stop and step? What does orderByConsumed = 1 tell the planner?', a: '0x01, 0x02 and 0x04. orderByConsumed means that rows already come out in the requested order, so no sort is needed. Without it, the last query above would sort a billion rows.' },
  check: [
    ['What happens if xBestIndex does not use a condition?', 'SQLite checks it itself for every row returned. The answer is right, only slower.'],
    ['Why must a cost estimate be returned?', 'The planner compares it with other join orders and plans.'],
    ['What is an eponymous virtual table?', 'One that exists without CREATE VIRTUAL TABLE, such as generate_series.'],
  ],
  deeper: [
    doc('vtab.html', 'The Virtual Table Mechanism Of SQLite', '§2.3, §2.3.1 and §2.3.2 "The xBestIndex Method", then §2.9 "The xFilter Method"', 'The agreement between planner and table, field by field.'),
    book('using', 'Ch. 10 "Virtual Tables and Modules", heading "Best Index and Filter"', 'A slower explanation of the same two functions.'),
  ],
},
{
  t: 'How full-text search finds words',
  q: 'How can a search for one word in a million documents take a millisecond?',
  why: '<code>LIKE \'%word%\'</code> reads everything. An inverted index does not. It is the structure behind every search engine, and FTS5 keeps one inside ordinary SQLite tables that you can look at.',
  idea: ['A normal index goes from a document to its words. An <strong>inverted</strong> index goes from each word to the list of documents that contain it, with positions. To search for two words, fetch two lists and keep the documents that appear in both.', 'Changing these lists for every insert would be slow. So FTS5 collects new entries into small sorted <strong>segments</strong> and merges them later. It keeps them in <strong>shadow tables</strong> beside the main one.'],
  fig: r`
1: the quick fox        cat    -> 2, 3
2: the lazy cat         fox    -> 1, 3
3: fox and cat          lazy   -> 2
                        quick  -> 1

search "fox cat":  {1,3} and {2,3}  =  3`,
  eg: { lang: 'sql', code: r`
CREATE VIRTUAL TABLE d USING fts5(body);
INSERT INTO d(rowid, body) VALUES
  (1,'the quick fox'), (2,'the lazy cat'), (3,'fox and cat, fox');
CREATE VIRTUAL TABLE words USING fts5vocab(d, instance);
.print the inverted index (word, document, position):
SELECT term, doc, offset FROM words WHERE term IN ('cat','fox');
.print search:
SELECT rowid, body FROM d WHERE d MATCH 'fox cat';
.print shadow tables:
SELECT name FROM sqlite_schema WHERE name LIKE 'd\_%' ESCAPE '\';` },
  build: {
    task: 'Write a small search index in Python or C, with <code>add(id, text)</code>, <code>search("fox cat")</code> and phrase search. Keep segments and merge them.',
    in: r`the three documents above
search: fox cat      search phrase: "lazy cat"    "cat lazy"`,
    out: r`[3]      [2]      []
after 100 more adds: never more than about 8 segments`,
    hints: ['Store <code>word → [(doc, position), …]</code>, sorted. Two sorted lists can be combined in a single pass.', 'A phrase matches when the positions follow one another in the same document.', 'Merge when there are several segments of about the same size. Binary counting is a good picture.'],
  },
  cmp: { f: 'src/build.c', fn: 'int sqlite3ReadOnlyShadowTables', q: 'Shadow tables are ordinary tables. When are you not allowed to write to them, and why is FTS5 itself still allowed?', a: 'When the connection is in defensive mode. The function also requires that no virtual table method is running and no statement is executing, so writes made by FTS5 from inside your statement are not blocked.' },
  check: [
    ['Why is searching for a prefix such as fo* cheap, but *ox is not?', 'Words are sorted, so all with the same beginning are together. The same ending can be anywhere.'],
    ['Why write segments and merge later?', 'One insert touches many words. Updating every word’s list in place would cost many page writes.'],
    ['What does DELETE have to do in an inverted index?', 'It must remove the document from the list of each of its words, so it needs the old text.'],
  ],
  deeper: [
    doc('fts5.html', 'SQLite FTS5 Extension', '§9 "FTS5 Data Structures" and §9.2 "The FTS Index Data Structure"', 'What is in each shadow table.'),
    doc('vtab.html', 'The Virtual Table Mechanism Of SQLite', '§2.21 "The xShadowName Method"', 'How a module claims its shadow tables.'),
    book('dbi', 'Ch. 7 "Log-Structured Storage", headings "LSM Tree Structure" and "Merge-Iteration"', 'Segments and merging as a general design.'),
  ],
},
],
'18': [
{
  t: 'Testing without knowing the answer',
  q: 'How do you test a database with random queries when you do not know the right result?',
  why: 'Two simple tricks of this kind have found hundreds of bugs in SQLite, PostgreSQL, MySQL and others. They apply to any program where the same question can be asked in two ways.',
  idea: ['You do not need the right answer. You need two questions that <strong>must</strong> have the same answer.', '<strong>NoREC</strong>: ask with a WHERE that the optimizer can use an index for, then ask again in a form it cannot optimise. <strong>TLP</strong>: every row makes a condition true, false or NULL. So the three parts must add up to the whole table.'],
  fig: r`
NoREC   SELECT count(*) FROM t WHERE p      (optimised)
     =  SELECT sum(p IS TRUE) FROM t        (reads all rows)

TLP     all rows
     =  WHERE p  +  WHERE NOT p  +  WHERE p IS NULL`,
  eg: { lang: 'py', code: r`
import sqlite3, random
random.seed(7)
db = sqlite3.connect(":memory:")
db.execute("CREATE TABLE t(a, b)")
val = lambda: random.choice(["NULL", "0", "1", "2.5", "'1'", "'x'", "''"])
for _ in range(60): db.execute(f"INSERT INTO t VALUES({val()},{val()})")
db.execute("CREATE INDEX ta ON t(a)"); db.execute("CREATE INDEX tb ON t(b, a)")
def cond(depth=2):
    if depth and random.random() < .6:
        return f"({cond(depth-1)} {random.choice(['AND','OR'])} {cond(depth-1)})"
    return f"({random.choice('ab')} {random.choice(['=','<','<=','<>','IS'])} {val()})"
def engine(where, broken):                # broken: a bug only in WHERE
    if broken: where = where.replace("<=", "<")
    return db.execute(f"SELECT count(*) FROM t WHERE {where}").fetchone()[0]
def norec(broken):
    for n in range(1, 3001):
        p = cond()
        slow = db.execute(f"SELECT sum(({p}) IS TRUE) FROM t").fetchone()[0]
        if engine(p, broken) != slow: return f"mismatch at query {n}: {p}"
    return "3000 queries, no mismatch"
def tlp():
    return all(sum(engine(q, False) for q in (p, f"NOT {p}", f"{p} IS NULL")) == 60
               for p in (cond() for _ in range(3000)))
print("NoREC, real SQLite:  ", norec(False))
print("NoREC, planted bug:  ", norec(True))
print("TLP adds up to 60:   ", tlp())` },
  build: {
    task: 'Extend the tester: add a second table, joins and aggregates, then run it on the shell from this repository.',
    in: r`t1(a,b), t2(c,d); LEFT JOIN with a random ON condition
count(*), and max(a) with GROUP BY b`,
    out: r`no mismatch in 100,000 queries
plant a bug in src/where.c: it is found, and the query is printed`,
    hints: ['For joins, TLP splits on the WHERE condition only. Leave the ON condition alone.', 'For max(), the maximum of the three parts must equal the whole.', 'Also try the same query with optimisations switched off: <code>.testctrl optimizations 0xffffffff</code>.'],
  },
  cmp: { f: 'src/main.c', fn: 'case SQLITE_TESTCTRL_OPTIMIZATIONS', q: 'What does this test control let a tester do, and which trick above is it like?', a: 'It switches off individual optimisations with a bit mask. Running the same query with them on and off must give the same answer, which is NoREC’s idea with a switch in place of a rewrite.' },
  check: [
    ['Why does TLP need the third part, IS NULL?', 'In SQL, both p and NOT p can be NULL, and such rows are in neither of the first two parts.'],
    ['What kind of bug will NoREC never find?', 'One that gives the same wrong answer in both forms, for example a wrong comparison function.'],
    ['Why is a crash easier to find than a wrong answer?', 'A crash shows itself. A wrong answer needs something to compare it with.'],
  ],
  deeper: [
    paper('tlp', '§3.1 to §3.3, then §5.2', 'The method with its proof, and examples of the bugs it found.'),
    doc('testing.html', 'How SQLite Is Tested', '§9 "Disabled Optimization Tests"', 'How SQLite uses the same idea itself.'),
  ],
},
{
  t: 'How much testing is enough?',
  q: 'If every line has been executed by a test, what can still be untested?',
  why: 'SQLite claims 100% MC/DC coverage, the level required for flight-control software. To judge that claim, or your own coverage report, you need to know what each level really proves.',
  idea: ['<strong>Line</strong> coverage: each line ran. <strong>Branch</strong> coverage: each <code>if</code> went both ways. <strong>MC/DC</strong> asks more: each single condition inside the <code>if</code> must be shown to <em>change the result on its own</em>.', 'For <code>a && (b || c)</code>, two tests are enough for both branches. MC/DC needs four, and then a mistake in any one condition will show.'],
  fig: r`
if( a && (b || c) )      a b c   result
                         1 1 0     1
to test b alone:         1 0 0     0    <- only b changed
to test a alone:         0 1 0     0    <- only a changed
to test c alone:         1 0 1     1    <- only c changed`,
  eg: { lang: 'py', code: r`
from itertools import combinations
decide = lambda a, b, c: a and (b or c)
def report(name, tests):
    results = {bool(decide(*t)) for t in tests}
    shown = []
    for i, cond in enumerate("abc"):
        for s, t in combinations(tests, 2):
            only_i = all((s[j] != t[j]) == (j == i) for j in range(3))
            if only_i and decide(*s) != decide(*t): shown.append(cond); break
    print(f"{name:<9} branches {len(results)}/2   MC/DC: "
          f"{len(shown)}/3 {' '.join(shown) or 'none'}")
report("1 test",  [(1,1,1)])
report("2 tests", [(1,1,1), (0,0,0)])
report("4 tests", [(1,1,0), (0,1,0), (1,0,0), (1,0,1)])
wrong = lambda a, b, c: a and b              # c was forgotten
for n, tests in ((2, [(1,1,1),(0,0,0)]), (4, [(1,1,0),(0,1,0),(1,0,0),(1,0,1)])):
    found = any(bool(wrong(*t)) != bool(decide(*t)) for t in tests)
    print(f"{n} tests notice that c was forgotten: {found}")` },
  build: {
    task: 'Get 100% branch coverage on a function of your own with gcov. Then change the code on purpose and see whether the tests notice.',
    in: r`your varint decoder from topic 00, plus its tests
gcc --coverage -O0 test.c && ./a.out && gcov -b test.c`,
    out: r`Branches executed: 100%
mutations: a table of change | caught?
every one caught, or an explanation of why it does not matter`,
    hints: ['Mutations to try: <code>&lt;</code> to <code>&lt;=</code>, <code>7</code> to <code>8</code>, remove a line, swap two operands.', 'A mutation that no test catches points at a missing test.', 'Boundary values such as 127, 128 and the ninth byte catch the most.'],
  },
  cmp: { f: 'src/sqliteInt.h', fn: '# define ALWAYS(X)', q: 'ALWAYS(X) has three definitions. When is each one used, and how does it help coverage?', a: 'In a debug build it asserts, so a wrong belief is found. In a normal release build it is just X, so the check still protects you. In a coverage build it is the constant 1, so a branch that cannot be reached is not counted as untested.' },
  check: [
    ['Does 100% MC/DC mean that there are no bugs?', 'No. It says nothing about code that should be there and is not, nor about unusual combinations.'],
    ['Why is fuzzing still needed?', 'It finds inputs that nobody thought of. The two methods find different bugs.'],
    ['What is testcase(X) for?', 'It marks a boundary, such as x==127, that the tests must have reached. It does nothing in a release build.'],
  ],
  deeper: [
    doc('testing.html', 'How SQLite Is Tested', '§7.1, §7.2 and §7.4', 'Statement, branch and MC/DC coverage, and how these macros are used.'),
    doc('assert.html', 'The Use Of assert() In SQLite', '§1.2', 'What an assert says, compared with ALWAYS and NEVER.'),
  ],
},
],
};
