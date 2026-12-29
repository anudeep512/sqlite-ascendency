// Sections for topics P04 to P07. Shape documented in ../../README.md.
import { book, paper, doc, post, ostep, luke, ci } from './refs.mjs';
const r = String.raw;
export default {
'04': [
{
  t: 'The slotted page',
  q: 'How do you keep rows of different lengths sorted inside one fixed-size page?',
  why: 'Databases read and write whole pages. If rows were packed in sorted order, every insert would shift most of the page. The slotted page avoids that, and nearly every database uses it, SQLite included.',
  idea: ['Keep a list of small pointers at the front of the page and the rows themselves at the back. The pointers are in sorted order. The rows are in whatever order they arrived. An insert appends the row and shifts only 2-byte pointers.', 'The two areas grow towards each other, so the free space stays in one piece in the middle. Deleting a row leaves a hole. When the middle runs out but the holes would be enough, the page is <em>compacted</em>.'],
  fig: r`
+--------+-----------+------------------+----------------------+
| header | p1 p2 p3 ->     free        <- cherry | apple | bob   |
+--------+-----------+------------------+----------------------+
           |  |  +------------------------^
           |  +------------------------------------------^
           +-------------------------------------^
   pointers are sorted              rows are in arrival order`,
  eg: { lang: 'py', code: r`
class Page:
    def __init__(s, size=40): s.b=bytearray(size); s.ptr=[]; s.top=size
    def get(s, off): n=s.b[off]; return s.b[off+1:off+1+n].decode()
    def insert(s, key):
        cell = bytes([len(key)]) + key.encode()
        if s.top - len(cell) < 2*(len(s.ptr)+1): return False   # full
        s.top -= len(cell)
        s.b[s.top:s.top+len(cell)] = cell              # row: at the back
        i = sum(s.get(p) < key for p in s.ptr)
        s.ptr.insert(i, s.top)                         # pointer: in order
        return True
p = Page()
for k in ["bob", "apple", "cherry", "dan"]: p.insert(k)
print("pointers:", p.ptr)
print("in order:", [p.get(o) for o in p.ptr])
print("free    :", p.top - 2*len(p.ptr), "bytes")
print("too long:", p.insert("a very long key"))` },
  build: {
    task: 'Add <code>delete(key)</code> and <code>compact()</code> to the page. An insert should compact the page by itself when the free space is there but scattered.',
    in: r`40-byte page: insert bob, apple, cherry, dan
delete apple
insert "elephants!!!!" (13 letters, a 14-byte cell)`,
    out: r`gap in the middle: 13 bytes, but 16 are needed (cell + pointer)
hole left by apple: 6 bytes, so compact()
in order: bob cherry dan elephants!!!!`,
    hints: ['Delete removes the pointer. The row’s bytes can stay where they are.', 'Track total free bytes separately from the gap in the middle.', 'To compact, copy the live rows into a new page from the back, then rewrite the pointers.'],
  },
  cmp: { f: 'src/btree.c', fn: 'allocateSpace', q: 'It tries three places to put a new cell. What are they, and in what order?', a: 'First a hole left by a deleted cell (pageFindSlot). If none fits, the gap in the middle. If the gap is too small, it calls defragmentPage() and then uses the gap. Compacting is last because it costs the most.' },
  check: [
    ['Why do pointers and rows grow from opposite ends?', 'It keeps the free space in one piece, usable by either, without fixing in advance how many rows fit.'],
    ['What moves when a row is inserted in the middle of the order?', 'Only the 2-byte pointers after it. No rows move.'],
    ['How can a page have 50 free bytes and still not fit a 20-byte row?', 'The free bytes are in several small holes. It must be compacted first.'],
  ],
  deeper: [
    book('dbi', 'Ch. 3 "File Formats", headings "Slotted Pages", "Cell Layout" and "Managing Variable-Size Data"', 'The same design in general terms, including how holes are tracked.'),
    book('dsc', 'Ch. 13, sections 13.2 and 13.3', 'File and record organisation: how records are placed in blocks.'),
    doc('fileformat2.html', 'Database File Format', '§1.6 "B-tree Pages"', 'SQLite’s exact header, pointer array and free-block chain.'),
  ],
},
{
  t: 'Why the tree is so shallow',
  q: 'How does a database find one row among a billion by reading only a handful of pages?',
  why: 'This is the reason indexes work at all. It also explains why wide keys are slow, why the top of a tree is always cached, and what the word "split" means in P12.',
  idea: ['Each page of a B-tree holds many keys, so each step down divides the search by hundreds, not by two. If a page points to 400 children, three levels cover 400 × 400 × 400 = 64 million pages.', 'When a page is full, it splits in two and sends one separating key up to its parent. If the parent is full, it splits as well. Only when the root splits does the tree get taller, so every leaf is always at the same depth.'],
  fig: r`
full leaf [10 20 30 40]  + 25
              |
       parent [ .. 25 .. ]
             /          \
   [10 20 25]            [30 40]      (keys <= 25 go left)`,
  eg: { lang: 'py', code: r`
def levels(rows, per_leaf, fanout):
    pages, n = -(-rows // per_leaf), 1
    while pages > 1:
        pages = -(-pages // fanout); n += 1
    return n
print("rows            binary tree   fanout 400   fanout 40")
for rows in (1_000, 1_000_000, 1_000_000_000):
    print(f"{rows:<16,}{rows.bit_length():<14}"
          f"{levels(rows,50,400):<13}{levels(rows,50,40)}")` },
  build: {
    task: 'Write a B+tree in memory with at most 4 keys per page: insert, search, and an ordered walk. Print the tree after each split.',
    in: r`insert 10 20 30 40 25 5 15 35 45 50, then 1000 random keys`,
    out: r`after 25:   root [25]   leaves [10 20 25] [30 40]
at the end: walk is sorted, every leaf has the same depth`,
    hints: ['Let the recursive insert return either nothing or <code>(separator, new_right_page)</code>.', 'Only the caller that owns the root makes a new root.', 'After every insert, assert that all leaves have equal depth and that the walk is sorted.'],
  },
  cmp: { f: 'src/btree.c', fn: 'balance', q: 'When the root page is overfull it is not split like other pages. What happens, and why?', a: 'balance_deeper() copies the root’s contents into a new child page and then balances that child. The root keeps its page number, because sqlite_schema refers to the table by that number.' },
  check: [
    ['What makes a B-tree taller?', 'Only a split of the root. That is why all leaves stay at the same depth.'],
    ['Why do long keys make lookups slower?', 'Fewer keys fit in a page, so each step divides the search less and the tree is taller.'],
    ['Why do SQLite tables keep rows only in the leaves?', 'Interior pages then hold just small integer keys, which gives a much larger fan-out.'],
  ],
  deeper: [
    book('dbi', 'Ch. 2 "B-Tree Basics", headings "Separator Keys", "B-Tree Lookup Algorithm" and "B-Tree Node Splits"', 'The algorithm step by step, with diagrams.'),
    luke('anatomy/the-tree', 'Ch. "Anatomy of an Index", section "The B-Tree"', 'A short explanation of why depth grows so slowly.'),
    book('dsc', 'Ch. 14, sections 14.1 to 14.4', 'Formal treatment, including deletion. Read alongside CMU 15-445 lecture #08.'),
  ],
},
{
  t: 'Undo and redo',
  q: 'A crash leaves half of a change on disk. How can the database get back to a sensible state?',
  why: 'No disk can change two pages in one step. Every database therefore writes extra information first. There are only two basic choices, and SQLite offers both: the rollback journal and the WAL.',
  idea: ['<strong>Undo:</strong> save the old value, then change the data. After a crash, copy old values back. The change never happened.', '<strong>Redo:</strong> save the new value and leave the data alone. After a crash, apply every finished change again. The change did happen.', 'Both follow one rule: the log must be safely on disk before the data it protects is overwritten.'],
  fig: r`
undo:  log OLD  -->  overwrite data  -->  drop log   = commit
redo:  log NEW  -->  log "commit"                    = commit
                      ... overwrite data later`,
  eg: { lang: 'py', code: r`
class Crash(Exception): pass
def transfer(disk, crash_at):
    step = 0
    def tick():
        nonlocal step; step += 1
        if step == crash_at: raise Crash
    disk["log"] = {"a": disk["a"], "b": disk["b"]}; tick()  # old values
    disk["a"] -= 30; tick()
    disk["b"] += 30; tick()
    disk["log"] = None                                      # the commit
def recover(disk):
    if disk["log"]:
        disk.update(disk["log"]); disk["log"] = None
for crash_at in (1, 2, 3, 99):
    disk = {"a": 100, "b": 0, "log": None}
    try: transfer(disk, crash_at)
    except Crash: pass
    before = (disk["a"], disk["b"]); recover(disk)
    print(f"crash at {crash_at:<2}: on disk {before}, "
          f"after recovery {(disk['a'], disk['b'])}")` },
  build: {
    task: 'Write the redo version of <code>transfer()</code> and <code>recover()</code>. Crash it after every step.',
    in: r`a=100, b=0, move 30
steps: log new a, log new b, log "commit", write a, write b, clear log`,
    out: r`crash before "commit" is logged:  a=100 b=0
crash at any later step:          a=70  b=30`,
    hints: ['Recovery ignores a log that has no commit mark.', 'Recovery may itself crash and run again. Write whole values, not differences, so repeating it is harmless.', 'Then try the wrong order, writing <code>a</code> before the commit mark, and find the crash point that breaks it.'],
  },
  cmp: { f: 'src/pager.c', fn: 'pager_playback', q: 'Which way does this function copy: from the journal into the database, or the reverse? Is it undo or redo?', a: 'From the journal into the database. The journal holds original pages, so this is undo.' },
  check: [
    ['What is the moment of commit in each scheme?', 'Undo: when the log is dropped. Redo: when the commit mark is safely in the log.'],
    ['Why must recovery be safe to run twice?', 'A second crash can interrupt it, and the next start runs it again from the beginning.'],
    ['Which scheme is the WAL?', 'Redo. It holds new pages, which are copied into the database later.'],
  ],
  deeper: [
    ostep('file-journaling', 'Ch. 42 "FSCK and Journaling", 42.1 and 42.3', 'The same problem inside a filesystem, crash case by crash case.'),
    book('dbi', 'Ch. 5 "Transaction Processing and Recovery", headings "Log Semantics", "Steal and Force Policies" and "ARIES"', 'Why big databases use undo and redo together.'),
    book('dsc', 'Ch. 19, sections 19.1 to 19.9', 'The full theory. Read alongside CMU 15-445 lectures #21 and #22.'),
  ],
},
],
'05': [
{
  t: 'One query through every layer',
  q: 'Which parts of SQLite does a simple SELECT pass through, and in what order?',
  why: 'SQLite is over 100 source files. Without a map you will read them at random. One stack trace gives you the map: each frame is a layer, and each layer is a later topic in this plan.',
  idea: ['The work has two halves. <strong>Compile</strong> (<code>sqlite3_prepare</code>): the tokenizer, parser and code generator turn text into bytecode. <strong>Run</strong> (<code>sqlite3_step</code>): the bytecode engine executes it, asking the B-tree for rows, which asks the pager for pages, which asks the VFS for bytes.', 'The example stops SQLite once in each half and prints who called whom. Run it from your debug build folder (see the workbench below).'],
  fig: r`
prepare: tokenizer -> parser -> resolver -> planner -> bytecode
                                                          |
step:    bytecode engine -> B-tree -> pager -> VFS -> file`,
  eg: { lang: 'sh', code: r`
sql(){ "$BUILD/sqlite3" t.db "$1"; }
sql "CREATE TABLE t(id INTEGER PRIMARY KEY, x)"
sql "INSERT INTO t VALUES(1,'one'),(2,'two')"
echo "SELECT x FROM t WHERE id=2;" > q.sql
names(){ sed -nE 's/^#[0-9]+ +(0x[0-9a-f]+ in )?([A-Za-z0-9_]+) .*/  \2/p' |
         sed '/sqlite3_prepare_v2$/q; /sqlite3_step$/q'; }
dbg(){ gdb -batch "$@" "$BUILD/sqlite3" 2>/dev/null; }
echo "compile (stopped in the planner, innermost call first):"
dbg -ex "break whereShortCut" -ex "run t.db < q.sql" -ex bt | names
echo "run (stopped at the first read after the row lookup starts):"
dbg -ex "tbreak sqlite3BtreeTableMoveto" -ex "run t.db < q.sql" \
    -ex "break unixRead" -ex continue -ex bt | names` },
  build: {
    task: 'Draw the map yourself. Set the eight breakpoints below, run one point lookup on a database file, and write down which half and which layer each belongs to.',
    in: r`sqlite3RunParser  sqlite3Select  sqlite3WhereBegin  sqlite3VdbeExec
sqlite3BtreeTableMoveto  sqlite3PagerGet  unixRead  sqlite3_step`,
    out: r`8 rows: function | compile or run | layer | source file
e.g.    sqlite3PagerGet | run | pager | src/pager.c`,
    hints: ['Opening the database compiles a query of its own on <code>sqlite_schema</code>. Use <code>continue</code> to skip those stops.', 'In gdb, <code>bt</code> shows the stack and <code>info symbol</code> or <code>list</code> shows the file.', 'If unixRead never fires, the page was already in the cache. Reopen the database.'],
  },
  cmp: { f: 'src/prepare.c', fn: 'sqlite3Prepare', q: 'Find the single call that turns the SQL text into a finished program. What does the caller get back?', a: 'sqlite3RunParser(). There is no separate "generate code" step: the grammar’s actions build the bytecode as rules complete. The result is a Vdbe in pParse->pVdbe, returned as the sqlite3_stmt.' },
  check: [
    ['In which half is an index chosen?', 'Compile. The choice is fixed in the bytecode before the first row is read.'],
    ['Which layer knows about pages but not about rows?', 'The pager.'],
    ['Which layer would you replace to store the file somewhere else?', 'The VFS (the OS interface).'],
  ],
  deeper: [
    doc('arch.html', 'Architecture of SQLite', 'All headings from "Interface" to "OS Interface"', 'One paragraph per layer, naming its files. Keep it beside your map.'),
    paper('gaffney', '§2.1 "Modules" (2.1.1 to 2.1.3)', 'The same tour, partly written by SQLite’s own developers.'),
    paper('arch', '§1.1 "Relational Systems: The Life of a Query"', 'The equivalent path in a large client/server database.'),
    book('foss', 'Section 6 "Overview", headings "The compilation and execution process" and "Steps explanation"', 'A short, informal version.'),
  ],
},
{
  t: 'One giant source file',
  q: 'Why does SQLite ship as a single C file, and why should you not edit that file?',
  why: 'Almost everyone who uses SQLite compiles <code>sqlite3.c</code>. But it is generated. If you change it, your work vanishes at the next build. You need to know which files are source and which are output.',
  idea: ['A C compiler optimises one file at a time. If a helper is in another file, the compiler cannot see inside it, so it must emit a real call. Join the files, mark every function <code>static</code>, and it can inline helpers or remove them.', 'The example compiles the same two functions both ways and lists what is left in the program.'],
  fig: r`
src/*.c   src/parse.y   src/vdbe.c comments
   |          |  lemon       |  mkopcodeh.tcl
   |       parse.c        opcodes.h
   +----------+--------------+
        tool/mksqlite3c.tcl  -->  sqlite3.c`,
  eg: { lang: 'sh', code: r`
echo 'int half(int x){ return x/2; }'                       > a.c
echo 'int half(int); int f(int x){ return half(x)+1; }'     > b.c
printf 'static int half(int);\nstatic int half(int x){ return x/2; }
int f(int x){ return half(x)+1; }\n'                        > all.c
cc -O2 -c a.c b.c all.c
echo "separate files:"; nm a.o b.o | grep -E ' [TU] ' | sed 's/^[0-9a-f ]*/  /'
echo "one file:";       nm all.o   | grep -E ' [TtU] ' | sed 's/^[0-9a-f ]*/  /'` },
  build: {
    task: 'Measure it on SQLite. Build the shell from the single file and from separate files with the same flags, and compare size and instruction count.',
    in: r`make sqlite3.c ; workload: test/speedtest1.c --size 10
flags: -O2 for both; count with valgrind --tool=cachegrind`,
    out: r`a table: build | text size | instructions
the single-file build should execute fewer instructions`,
    hints: ['<code>./configure --disable-amalgamation</code> builds from separate files.', 'Use <code>size</code> for the text size.', 'Use instruction counts, not seconds. P19 explains why.'],
  },
  cmp: { f: 'tool/mksqlite3c.tcl', fn: 'proc copy_file {', q: 'What does the script do to a function declaration as it copies a file?', a: 'It adds SQLITE_PRIVATE, which is defined as static, to internal functions, and SQLITE_API to public ones. It also replaces #include lines with the text of the header.' },
  check: [
    ['Which file do you edit to change the grammar?', 'src/parse.y. parse.c is generated from it by Lemon.'],
    ['Why does making functions static help?', 'The compiler knows nobody outside the file can call them, so it can inline them and drop the originals.'],
    ['Where do opcode numbers come from?', 'A script reads the case labels and comments in src/vdbe.c and writes opcodes.h.'],
  ],
  deeper: [
    doc('amalgamation.html', 'The SQLite Amalgamation', '§1, §2 and §5', 'Why it exists, the measured gain, and how it is built.'),
    book('modernc', 'Ch. 10 "Organization and documentation" and ch. 16 "Performance"', 'What the compiler can do with static and inline functions. Chapter level only: I could not check section names for these two.'),
  ],
},
],
'06': [
{
  t: 'Splitting text into tokens',
  q: 'How does SQLite know that x\'0A\' is one thing, but x \'0A\' is two?',
  why: 'The parser never sees characters, only tokens. Strange errors such as <code>near "e"</code> make sense once you can say where each token began and ended.',
  idea: ['The tokenizer looks at the first character to decide what kind of token this is, then takes as many characters as can belong to it. That rule is called <em>longest match</em>. Then it starts again at the next character. It needs no memory of earlier tokens.', 'Quotes inside quotes are doubled, so <code>"a""b"</code> is a single token.'],
  fig: r`
SELECT x'0A',1e3>=.5
^^^^^^ ^^^^^ ^^^ ^^ ^^
  ID   BLOB  NUM GE NUM     first character picks the kind,
             ^              then take the longest match
           COMMA`,
  eg: { lang: 'py', code: r`
import re
KINDS = [("SPACE", r"\s+"), ("COMMENT", r"--[^\n]*"),
  ("BLOB", r"[xX]'(?:[0-9a-fA-F]{2})*'"), ("STRING", r"'(?:[^']|'')*'"),
  ("FLOAT", r"(?:\d+\.\d*|\.\d+)(?:[eE][+-]?\d+)?|\d+[eE][+-]?\d+"),
  ("INTEGER", r"\d+"), ("ID", r'[A-Za-z_]\w*|"(?:[^"]|"")*"'),
  ("OP", r"<=|>=|<>|!=|\|\||[-+*/<>=(),.;]"), ("ILLEGAL", r".")]
RX = re.compile("|".join(f"(?P<{k}>{p})" for k, p in KINDS))
def tokens(sql):
    return [(m.lastgroup, m.group()) for m in RX.finditer(sql)
            if m.lastgroup not in ("SPACE", "COMMENT")]
for q in ["x'0A'", "x '0A'", "a>=.5", '"a""b" -- hi', "1e3 1e"]:
    print(f"{q:<14}", *(f"{k}:{t}" for k, t in tokens(q)))` },
  build: {
    task: 'Write the tokenizer in C with no regular expressions: <code>int next(const char *z, int *type)</code> returns the length of the token at <code>z</code>.',
    in: r`SELECT a>=1.5e-3,'it''s' /* c */ FROM t;`,
    out: r`SELECT/6 space/1 a/1 >=/2 1.5e-3/6 ,/1 'it''s'/7 space/1
comment/7 space/1 FROM/4 space/1 t/1 ;/1`,
    hints: ['One <code>switch</code> on the first character, one loop inside each case.', 'For <code>&gt;</code>, look at the next character before deciding.', 'In a string, a quote followed by another quote continues the string.'],
  },
  cmp: { f: 'src/tokenize.c', fn: 'sqlite3GetToken', q: 'The switch is on <code>aiClass[*z]</code> and not on the character itself. What does that gain?', a: 'The table maps 256 characters to a small, dense set of classes, so the compiler can build a compact jump table, and most letters share one case.' },
  check: [
    ['Does the tokenizer reject SELECT SELECT?', 'No. Both are valid tokens. The parser rejects the order.'],
    ['Why must >= be tested before >?', 'Longest match: taking > alone would leave a stray =.'],
    ['Who drops spaces and comments?', 'In SQLite the tokenizer returns them, and sqlite3RunParser() skips them.'],
  ],
  deeper: [
    ci('scanning', 'Ch. 4 "Scanning", sections 4.5, 4.6 and 4.7', 'The same design built up one step at a time, including keywords.'),
    doc('arch.html', 'Architecture of SQLite', 'Heading "Tokenizer"', 'Why the tokenizer calls the parser, and not the reverse.'),
  ],
},
{
  t: 'Building a parser with Lemon',
  q: 'How does a list of grammar rules turn 1+2*3 into the right answer?',
  why: '<code>parse.y</code> defines every statement SQLite accepts, and each rule triggers the code that handles it. To add syntax, or to find where a statement is handled, you must be able to read it.',
  idea: ['The parser keeps a stack. For each token it does one of two things: <strong>shift</strong> (push the token) or <strong>reduce</strong> (the top of the stack matches a rule, so replace it with the result and run that rule’s C code).', 'After <code>1 + 2</code>, seeing <code>*</code>, both are possible. Precedence settles it: <code>*</code> was declared later than <code>+</code>, so it binds tighter and the parser shifts.'],
  fig: r`
stack            next   action
1 + 2            *      * binds tighter: shift
1 + 2 * 3        end    reduce 2*3 -> 6
1 + 6            end    reduce 1+6 -> 7`,
  eg: { lang: 'sh', code: r`
# lemon and lempar.c are in your SQLite build folder
cat > calc.y <<'Y'
%include { #include <stdio.h>
           #include <stdlib.h>
           #include <assert.h> }
%token_type {double}
%type e {double}
%left PLUS.
%left TIMES.
start ::= e(A).              { printf("result %g\n", A); }
e(R) ::= e(A) PLUS e(B).     { R=A+B; printf("  %g+%g\n", A, B); }
e(R) ::= e(A) TIMES e(B).    { R=A*B; printf("  %g*%g\n", A, B); }
e(R) ::= NUM(A).             { R=A; }
%code { int main(void){
  void *p = ParseAlloc(malloc);
  int    t[] = {NUM, PLUS, NUM, TIMES, NUM, 0};
  double v[] = {1,   0,    2,   0,     3,   0};
  for(int i=0; i<6; i++) Parse(p, t[i], v[i]);  /* we push tokens */
  ParseFree(p, free); } }
Y
"$BUILD/lemon" -T"$BUILD/lempar.c" calc.y
sed -i '1i #include "calc.h"' calc.c
cc calc.c -o calc && ./calc` },
  build: {
    task: 'Add parentheses, unary minus and a right-associative power operator <code>^</code>. Feed it from the tokenizer you wrote in the last section.',
    in: r`2^3^2      (1+2)*3      -2^2      2*-3`,
    out: r`512        9            -4        -6`,
    hints: ['<code>%right POW.</code> declared after TIMES gives the highest precedence and groups to the right.', 'Give the unary rule its own precedence with <code>[UMINUS]</code> at the end of the rule. For −2^2 = −4 it must be lower than POW.', 'Run Lemon with <code>-s</code>, and read <code>calc.out</code> if it reports conflicts.'],
  },
  cmp: { f: 'src/tokenize.c', fn: 'sqlite3RunParser', q: 'Who is in charge of the loop, the tokenizer side or the parser? What would change with yacc?', a: 'This function owns the loop. It gets a token and pushes it with sqlite3Parser(). A yacc parser owns the loop and calls yylex() to pull tokens. Pushing keeps all state in one object, so the parser needs no globals.' },
  check: [
    ['What does reduce do?', 'It replaces the matched symbols on the stack with the rule’s left side and runs the rule’s C code.'],
    ['How does Lemon decide between shift and reduce when both fit?', 'By precedence. If equal, %left means reduce and %right means shift.'],
    ['What tells the parser that the input has ended?', 'A token with code 0.'],
  ],
  deeper: [
    doc('https://sqlite.org/src/doc/trunk/doc/lemon.html', 'The Lemon Parser Generator', '§3.2 "The Parser Interface", §3.3 "Differences With YACC and BISON" and §4.3 "Precedence Rules"', 'The manual for everything in the example. Also in this repo as doc/lemon.html.'),
    ci('parsing-expressions', 'Ch. 6 "Parsing Expressions", section 6.1 "Ambiguity and the Parsing Game"', 'What precedence and associativity mean. The rest of the chapter uses a different method, recursive descent.'),
    ci('representing-code', 'Ch. 5 "Representing Code", section 5.1 "Context-Free Grammars"', 'How to read grammar rules.'),
  ],
},
{
  t: 'Words that are sometimes keywords',
  q: 'How can FILTER be part of the syntax and also a legal column name?',
  why: 'SQL keeps gaining keywords. If each new one became reserved, every upgrade would break someone’s table. You will face this the first time you add syntax of your own.',
  idea: ['Lemon has a rule called <strong>fallback</strong>: if a keyword makes no sense here, try again as if it were a plain identifier. That covers most words.', 'It fails when both readings are legal. In <code>sum(x) OVER ...</code>, OVER could be an alias. For OVER, FILTER and WINDOW, SQLite looks at the neighbouring tokens and decides before the parser sees the word.'],
  fig: r`
count(*) FILTER ( WHERE ...     ')' before, '(' after -> keyword
SELECT filter FROM t            anything else          -> name`,
  eg: { lang: 'sql', code: r`
CREATE TABLE t(filter, over, abort, x);
INSERT INTO t VALUES(1, 2, 3, 4),(5, 6, 7, 8);
SELECT filter, over, abort FROM t WHERE filter=1;
SELECT count(*) FILTER (WHERE filter>1) FROM t;
SELECT count(*) filter FROM t;
SELECT x FROM t WHERE x BETWEEN 1 AND 5;
CREATE TABLE bad(select_ , "select");
SELECT name FROM pragma_table_info('bad');` },
  build: {
    task: 'Write <code>classify(tokens)</code>, which marks each FILTER and OVER as a keyword or a name using only the tokens on either side. Then check your answers against SQLite.',
    in: r`sum ( x ) OVER ( ORDER BY y )
sum ( x ) OVER win
SELECT over FROM t
count ( * ) FILTER ( WHERE a )
max ( filter )`,
    out: r`keyword, keyword, name, keyword, name`,
    hints: ['Both need a <code>)</code> just before them.', 'FILTER then needs <code>(</code>. OVER accepts <code>(</code> or a name.', 'Find the case your rule gets wrong on purpose: <code>SELECT sum(x) over FROM t</code>. What follows it?'],
  },
  cmp: { f: 'src/tokenize.c', fn: 'analyzeOverKeyword', q: 'Read the comment above these three functions. Why is <code>%fallback</code> not enough for OVER?', a: 'After sum(x), an identifier is legal because it is an alias. Fallback would therefore always choose the alias and you could never call a window function. So the decision is made by looking ahead.' },
  check: [
    ['When does fallback happen?', 'When the parser has no action for the keyword in its current state, but it does for an identifier.'],
    ['Can SELECT be used as a column name without quotes?', 'No. It is not in the fallback list. Quoted, as "select", it can.'],
    ['Why look at tokens and not at letters?', 'There may be spaces or comments between the words.'],
  ],
  deeper: [
    doc('https://sqlite.org/src/doc/trunk/doc/lemon.html', 'The Lemon Parser Generator', '§4.4.7 "The %fallback directive"', 'The exact rule, in a few lines.'),
    doc('lang_keywords.html', 'SQLite Keywords', 'The whole page (one section)', 'The four ways to quote, and the "bend the rules" exceptions to avoid.'),
  ],
},
],
'07': [
{
  t: 'The schema is stored as text',
  q: 'Where does SQLite keep your table definitions, and how does a connection notice that they changed?',
  why: 'Compiled statements contain page numbers and column positions. If another process drops a table and yours carries on, it would read the wrong pages. The schema cookie prevents that. It is also why statements sometimes recompile.',
  idea: ['Page 1 holds a table named <code>sqlite_schema</code>. Each row stores the text of one CREATE statement and the number of the page where its tree begins. Opening a database means reading those rows and running the CREATE text through the parser again.', 'The file header has a counter, the <strong>schema cookie</strong>, which goes up with every schema change. Each compiled statement remembers the cookie it was built with and compares it before doing anything.'],
  fig: r`
statement: cookie=1        file header: cookie=2
      |                          |
      +------- different --------+
                 |
   SQLITE_SCHEMA -> reread schema -> recompile -> retry`,
  eg: { lang: 'sql', code: r`
PRAGMA schema_version;
CREATE TABLE t(a INT,   b   TEXT);
CREATE INDEX tb ON t(b);
SELECT type, name, rootpage, sql FROM sqlite_schema;
PRAGMA schema_version;
ALTER TABLE t RENAME COLUMN a TO id;
SELECT sql FROM sqlite_schema WHERE name='t';
PRAGMA schema_version;` },
  build: {
    task: 'Watch a statement survive a schema change. Open two connections to one file. Prepare a <code>SELECT *</code> on A, add a column on B, then step A.',
    in: r`A: prepare "SELECT * FROM t"      column count = 2
B: ALTER TABLE t ADD COLUMN c DEFAULT 9
A: step`,
    out: r`A returns a row with 3 columns, and no error
sqlite3_stmt_status(..., SQLITE_STMTSTATUS_REPREPARE, 0) = 1`,
    hints: ['Use C and <code>sqlite3_prepare_v2</code>. The older <code>sqlite3_prepare</code> gives you the error instead.', 'Ask for <code>sqlite3_column_count()</code> after stepping, not before.', 'Try it again, with A already part-way through its rows. What does B get?'],
  },
  cmp: { f: 'src/prepare.c', fn: 'schemaIsValid', q: 'It opens a read transaction just to read one number. Why is that necessary?', a: 'The cookie is on page 1 of the file, which another process may be changing. A read transaction gives a consistent view of it. Then it is compared with the copy in memory.' },
  check: [
    ['Why store the schema as SQL text?', 'The parser already understands it, it stays readable by future versions, and no second format is needed.'],
    ['What makes the schema cookie change?', 'Any schema change: CREATE, DROP, ALTER, and also VACUUM.'],
    ['Why did the odd spacing in the CREATE TABLE survive?', 'The original text is stored. ALTER edits only the words it must change.'],
  ],
  deeper: [
    doc('fileformat2.html', 'Database File Format', '§1.3.9 "Schema cookie" and §2.6 "Storage Of The SQL Database Schema"', 'The two pieces of the mechanism, exactly.'),
    doc('lang_altertable.html', 'ALTER TABLE', '§5.1 "How It Works", §8 and §9', 'What storing text makes easy, and what it makes hard.'),
    book('haldar', 'Chapter "The Frontend Module" (p. 181)', 'The parser and schema handling together.'),
  ],
},
{
  t: 'Working out what a name refers to',
  q: 'Why does a misspelled column inside a subquery sometimes give no error and the wrong answer?',
  why: 'This mistake has emptied real tables: <code>DELETE FROM a WHERE id IN (SELECT id FROM b)</code> deletes everything if <code>b</code> has no column called <code>id</code>. Name resolution explains it, and shows how to avoid it.',
  idea: ['After parsing, every name must be matched to a real column. SQLite looks in the innermost query first. If nothing matches, it moves out one level, and so on. That is what makes correlated subqueries possible.', 'So a name that is missing from the inner table is quietly found in the outer one. The subquery then returns the outer row’s own value, which of course matches itself.'],
  fig: r`
DELETE FROM a WHERE id IN ( SELECT id FROM b )
                                   |
     inner scope: b(b_id)     no "id" here
     outer scope: a(id)       found: means a.id -> always true`,
  eg: { lang: 'sql', code: r`
CREATE TABLE a(id); INSERT INTO a VALUES(1),(2),(3);
CREATE TABLE b(b_id); INSERT INTO b VALUES(2);
SELECT 'meant :', count(*) FROM a WHERE id IN (SELECT b_id FROM b);
SELECT 'typo  :', count(*) FROM a WHERE id IN (SELECT id FROM b);
SELECT 'actual:', count(*) FROM a WHERE id IN (SELECT a.id FROM b);` },
  build: {
    task: 'Write <code>resolve(name, scopes)</code>. <code>scopes</code> is a list from inner to outer, each a map of table name to columns. Return the table and how many levels out it was found, or an error.',
    in: r`scopes = [ {b:[b_id,x]}, {a:[id,x], c:[id]} ]
b_id    x    id    a.id    nope`,
    out: r`b_id -> b, level 0
x    -> b, level 0      (inner hides outer)
id   -> error: ambiguous column name
a.id -> a, level 1
nope -> error: no such column`,
    hints: ['Count matches within one scope before moving out. Two matches in the same scope is an error.', 'Stop at the first scope that has any match.', 'A level above 0 means the subquery is correlated and must run again for each outer row.'],
  },
  cmp: { f: 'src/resolve.c', fn: 'lookupName', q: 'What does the outer do/while loop step through, and which counter tells SQLite that a subquery is correlated?', a: 'It steps through pNC = pNC->pNext, from the inner name context to the outer ones, and counts nSubquery on the way. On a match it increments nRef on the contexts passed, which marks the subquery as depending on an outer query.' },
  check: [
    ['How do you make the typo an error?', 'Qualify the name: SELECT b.id FROM b. Then only b is searched.'],
    ['Two tables in the same FROM both have x. What happens to a bare x?', 'It is an error, ambiguous column name, unless they are joined with USING or NATURAL.'],
    ['Can WHERE use an alias from the SELECT list?', 'In SQLite yes, as an extension. Real columns are tried first.'],
  ],
  deeper: [
    ci('resolving-and-binding', 'Ch. 11 "Resolving and Binding", sections 11.1, 11.2 and 11.3.3', 'The same problem in a programming language: scopes, and a separate pass over the tree.'),
    paper('arch', '§4.1 "Query Parsing and Authorization"', 'Where this step sits in a full query processor.'),
    doc('lang_select.html', 'SELECT', '§2.1 and §2.4', 'Which columns exist at each point of a query.'),
  ],
},
],
};
