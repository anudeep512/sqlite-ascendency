// Sections for topics P08 to P11. Shape documented in ../../README.md.
import { book, paper, doc, post, ostep, luke, ci } from './refs.mjs';
const r = String.raw;
export default {
'08': [
{
  t: 'Reading a bytecode program',
  q: 'What does SQLite turn a SELECT into, and how do you read it?',
  why: 'EXPLAIN shows exactly what will run. If you can read it, you can settle most arguments about SQLite by looking: whether an index is used, whether a sort happens, what is computed once and what is computed per row.',
  idea: ['Each line is one instruction: a name and up to five operands, P1 to P5. <strong>Registers</strong> are numbered boxes holding one value each. <strong>Cursors</strong> are numbered positions in a table or index.', 'A scan is a simple loop. <code>Rewind</code> goes to the first row, or jumps past the loop if there is none. <code>Column</code> copies a value into a register. <code>ResultRow</code> hands registers to you. <code>Next</code> moves on and jumps back to the top.'],
  fig: r`
SELECT a FROM t WHERE b>5

     Rewind ----(empty)-----> Halt
 +-> Column b -> r1             ^
 |   Le r1,5 ----(skip row)--+  |
 |   Column a -> r2          |  |
 |   ResultRow r2            |  |
 +-- Next <------------------+--+ (no more rows)`,
  eg: { lang: 'sql', code: r`
CREATE TABLE t(a, b);
.mode list
.separator "  "
SELECT addr, opcode, p1, p2, p3
  FROM bytecode('SELECT a FROM t WHERE b>5');` },
  build: {
    task: 'Predict, then check. For each query, write down which opcodes will be added to the plain scan above, and where. Then run EXPLAIN.',
    in: r`SELECT a FROM t ORDER BY a;
SELECT count(*) FROM t WHERE b>5;
SELECT a FROM t LIMIT 3;
CREATE INDEX tb ON t(b);  SELECT a FROM t WHERE b>5;`,
    out: r`ORDER BY: SorterOpen, SorterInsert in the loop, then a second loop
count:    AggStep in the loop, AggFinal after it
LIMIT:    a register set to 3 and DecrJumpZero after each row
index:    SeekGT on the index, DeferredSeek to reach column a`,
    hints: ['<code>.eqp full</code> in the shell prints the bytecode with every query.', 'Execution starts at <code>Init</code>, which jumps to the end for set-up and then back to line 1.', 'The full opcode list is at sqlite.org/opcode.html.'],
  },
  cmp: { f: 'src/vdbeaux.c', fn: 'resolveP2Values', q: 'The code generator often needs to jump to a line that it has not written yet. How is that solved?', a: 'It uses a negative number as a label. When the program is complete, this function walks over it once and replaces every negative P2 with the real address from aLabel[].' },
  check: [
    ['What is the difference between a register and a cursor?', 'A register holds one value. A cursor is a position in a table or index.'],
    ['In EXPLAIN, how do you see that there is a loop?', 'An instruction such as Next has a P2 that points to an earlier address.'],
    ['Why is the condition in WHERE b>5 compiled as Le and not Gt?', 'The jump is taken to skip the row, so the opposite test is used.'],
  ],
  deeper: [
    doc('opcode.html', 'The SQLite Bytecode Engine', '§2.2 to §2.5, then §3 "Viewing The Bytecode"', 'Instruction format, registers, cursors and subroutines. Use §4 as a dictionary.'),
    post('How the SQLite Virtual Machine Works, Ben Johnson', 'https://fly.io/blog/sqlite-virtual-machine/', '"Inspecting the SQLite Virtual Machine" and "The SQLite virtual machine instruction set"', 'A gentle walk through one small program.'),
    ci('chunks-of-bytecode', 'Ch. 14 "Chunks of Bytecode", section 14.1', 'Why compile to bytecode at all.'),
  ],
},
{
  t: 'What happens to a subquery',
  q: 'When you put a query inside FROM, does SQLite run it separately first?',
  why: 'Sometimes yes, sometimes no, and the difference can be a factor of a thousand. If the inner query is merged into the outer one, indexes still work. If it is stored in a temporary table first, they may not.',
  idea: ['SQLite has three options. <strong>Flatten:</strong> rewrite both into a single query, so the subquery disappears. <strong>Co-routine:</strong> run the inner query one row at a time, handing each row to the outer one. <strong>Materialize:</strong> run it fully, keep the rows in a temporary table, then read that.', 'It flattens when it can prove the answer stays the same. A LIMIT, a DISTINCT or an aggregate inside usually prevents that.'],
  fig: r`
SELECT x FROM (SELECT x FROM t WHERE y=1) WHERE x>5
flatten:      SELECT x FROM t WHERE y=1 AND x>5
co-routine:   inner --one row--> outer --one row--> you
materialize:  inner --all rows--> [temp table] --> outer`,
  eg: { lang: 'sql', code: r`
CREATE TABLE t(x, y); CREATE INDEX ty ON t(y);
.eqp on
.print 1. flattened
SELECT x FROM (SELECT x, y FROM t) WHERE y=1;
.print 2. co-routine
SELECT x FROM (SELECT x, y FROM t LIMIT 9) WHERE y=1;
.print 3. materialized
WITH q AS MATERIALIZED (SELECT x, y FROM t LIMIT 9)
SELECT * FROM q JOIN q AS q2 USING(x);` },
  build: {
    task: 'Break flattening on purpose. Start from query 1 above, with 100,000 rows. Make the smallest change you can that stops flattening, in three different ways, and time each.',
    in: r`SELECT x FROM (SELECT x, y FROM t) WHERE y=1;`,
    out: r`a table: change | numbered restriction | plan | time
only the flattened version shows  SEARCH t USING INDEX ty`,
    hints: ['Candidates: LIMIT, DISTINCT, a window function, UNION in place of UNION ALL.', 'SQLite may still push <code>y=1</code> into the subquery. Look for SEARCH inside the co-routine.', 'Turn timing on with <code>.timer on</code>.'],
  },
  cmp: { f: 'src/select.c', fn: 'flattenSubquery', q: 'Read the numbered list above the function. Pick restriction (19). What wrong answer would you get without it?', a: 'The subquery has LIMIT and the outer query has WHERE. Merged, the WHERE would filter first and the LIMIT would then count different rows: "the first 9 rows, then those with y=1" would become "the first 9 rows with y=1".' },
  check: [
    ['Which strategy can use an index on the inner table for an outer WHERE?', 'Flattening. The outer condition becomes part of the same query.'],
    ['Why is a co-routine better than materializing for a single pass?', 'It stores nothing, and it can stop early if the outer query needs only a few rows.'],
    ['When is materializing the better choice?', 'When the result is read more than once.'],
  ],
  deeper: [
    doc('optoverview.html', 'The SQLite Query Optimizer Overview', '§11 "Subquery Flattening", §12 "Subquery Co-routines" and §15', 'The official description, and predicate push-down in §15.'),
    doc('eqp.html', 'EXPLAIN QUERY PLAN', '§1.3 "Subqueries"', 'How each strategy looks in the plan.'),
    paper('arch', '§4.2 "Query Rewrite"', 'The same rewrites as a general technique.'),
  ],
},
{
  t: 'How triggers run',
  q: 'When an INSERT fires a trigger, how does one bytecode program run another?',
  why: 'Triggers are how SQLite implements more than triggers: foreign key actions and part of RETURNING use them too. It also explains why a trigger can call itself, and why it can undo your statement.',
  idea: ['The trigger body is compiled into its own small program, with its own registers, attached to the main one. An opcode called <code>Program</code> acts like a function call: it saves the current registers, runs the small program, and comes back.', 'The trigger reads <code>NEW</code> and <code>OLD</code> from the caller’s registers using <code>Param</code>.'],
  fig: r`
INSERT program              trigger program
  ...                       +-----------------+
  Program ----- call -----> | Param NEW.x     |
  ...   <------ return ---- | ... Halt        |
                            +-----------------+
  own registers              own registers`,
  eg: { lang: 'sql', code: r`
CREATE TABLE acct(id INTEGER PRIMARY KEY, bal);
CREATE TABLE log(what);
CREATE TRIGGER neg BEFORE UPDATE ON acct WHEN NEW.bal<0
  BEGIN SELECT RAISE(ABORT, 'would go negative'); END;
CREATE TRIGGER aud AFTER UPDATE ON acct
  BEGIN INSERT INTO log VALUES(OLD.bal||' -> '||NEW.bal); END;
INSERT INTO acct VALUES(1,100);
UPDATE acct SET bal=bal-30 WHERE id=1;
SELECT bal FROM acct; SELECT what FROM log;
SELECT opcode, count(*) FROM bytecode('UPDATE acct SET bal=1')
  WHERE opcode IN ('Program','Param') GROUP BY 1;` },
  build: {
    task: 'Keep a running total with triggers: a table <code>total(n)</code> that always equals <code>sum(x)</code> of table <code>t</code>, whatever happens to <code>t</code>.',
    in: r`INSERT 5, 7, 9;  UPDATE 7 -> 1;  DELETE 9;
BEGIN; INSERT 100; ROLLBACK;
INSERT OR REPLACE over an existing row`,
    out: r`21, then 15, then 6
6 after the rollback
total = (SELECT sum(x) FROM t) after every step`,
    hints: ['You need three triggers: INSERT, UPDATE and DELETE.', 'REPLACE deletes the old row, but its DELETE trigger fires only with <code>PRAGMA recursive_triggers=ON</code>.', 'NULLs: decide what <code>x = NULL</code> should add.'],
  },
  cmp: { f: 'src/trigger.c', fn: 'sqlite3CodeRowTriggerDirect', q: 'What does the code put in P5 of the Program opcode, and what does that prevent?', a: 'P5 is set when the trigger has a name and recursive triggers are off. At run time, the opcode then skips the call if the same trigger is already running, which stops endless recursion.' },
  check: [
    ['Why compile a trigger once as a separate program instead of copying its code in?', 'It may be needed from several places, and it may call itself, which copied code cannot do.'],
    ['What does RAISE(ABORT) undo?', 'Everything the current statement did. Earlier statements in the transaction stay.'],
    ['Do SQLite triggers run once per statement or once per row?', 'Once per row. FOR EACH ROW is the only kind.'],
  ],
  deeper: [
    doc('lang_createtrigger.html', 'CREATE TRIGGER', '§2, §5 "Cautions On The Use Of BEFORE triggers" and §6 "The RAISE() function"', 'The rules, including the cases where BEFORE triggers are undefined.'),
    doc('opcode.html', 'The SQLite Bytecode Engine', '§2.5 "Subroutines, Coroutines, and Subprograms"', 'The three ways one piece of bytecode can run another.'),
  ],
},
],
'09': [
{
  t: 'What an index can do for a query',
  q: 'Given a query, which columns should its index have, and in what order?',
  why: 'Column order matters more than anything else in index design. The same three columns can make a query instant or useless.',
  idea: ['An index is a sorted list of keys with a rowid at the end. Like a phone book sorted by surname and then first name, it helps if you know the surname, but not if you know only the first name.', 'A good order is: columns tested with <code>=</code>, then the one column used for a range or for sorting, then any columns you only need to read. If the index contains every column the query uses, the table is never touched. That is a <strong>covering index</strong>.'],
  fig: r`
index (city, age, name)     WHERE city='Oslo' AND age>30
  Bergen 25 ann 7
  Oslo   28 bo  3
  Oslo   34 cy  9   <-- start here
  Oslo   51 di  2   <-- read on, already in age order
  Rome   40 ed  5   <-- stop`,
  eg: { lang: 'sql', code: r`
CREATE TABLE p(id INTEGER PRIMARY KEY, name, city, age, bio);
.eqp on
.print -- no index
SELECT name FROM p WHERE city='Oslo' AND age>30 ORDER BY age;
.eqp off
CREATE INDEX i1 ON p(age, city);
.eqp on
.print -- (age, city)
SELECT name FROM p WHERE city='Oslo' AND age>30 ORDER BY age;
.eqp off
DROP INDEX i1; CREATE INDEX i2 ON p(city, age);
.eqp on
.print -- (city, age)
SELECT name FROM p WHERE city='Oslo' AND age>30 ORDER BY age;
.eqp off
DROP INDEX i2; CREATE INDEX i3 ON p(city, age, name);
.eqp on
.print -- (city, age, name)
SELECT name FROM p WHERE city='Oslo' AND age>30 ORDER BY age;` },
  build: {
    task: 'Design <em>one</em> index that serves all three queries without a sort step. Prove it with EXPLAIN QUERY PLAN.',
    in: r`orders(id INTEGER PRIMARY KEY, cust, day, status, total)
Q1: WHERE cust=? ORDER BY day DESC LIMIT 10
Q2: SELECT sum(total) WHERE cust=? AND day>=?
Q3: SELECT count(*) WHERE cust=?`,
    out: r`all three: SEARCH orders USING ... INDEX ... (cust=?...)
Q2 and Q3: COVERING INDEX
none:      USE TEMP B-TREE`,
    hints: ['Which column has <code>=</code> in all three?', 'An index can be read backwards, so DESC needs nothing special here.', 'What has to be added so that Q2 never opens the table?'],
  },
  cmp: { f: 'src/where.c', fn: 'whereShortCut', q: 'Some queries skip the planner completely. What must be true of the query?', a: 'One ordinary table, and equality on the rowid or on every column of a unique index. At most one row can match, so there is nothing to compare. The costs are fixed numbers for 10 and 15.' },
  check: [
    ['Can index (a, b) help WHERE b=5?', 'Usually not, because b is sorted only within each a. The exception is a skip-scan, when a has very few different values and ANALYZE has been run.'],
    ['Why is a covering index faster?', 'It saves one lookup in the table for every matching row.'],
    ['Why not index everything?', 'Every index must be updated on each write, and it takes space.'],
  ],
  deeper: [
    doc('queryplanner.html', 'Query Planning', '§1.6 "Multi-Column Indices", §1.7 "Covering Indexes" and §3.1', 'The same reasoning, drawn row by row.'),
    luke('where-clause/the-equals-operator/concatenated-keys', 'Ch. "The Where Clause": "Concatenated Keys", then "Greater, Less and BETWEEN"', 'Why equality columns go first and ranges go last.'),
    luke('clustering/index-only-scan-covering-index', 'Ch. "Clustering Data", section "Index-Only Scan"', 'When adding a column to an index pays off.'),
  ],
},
{
  t: 'Costs, estimates and ANALYZE',
  q: 'How does the planner choose between two indexes before it has read any data?',
  why: 'When a query that was fast becomes slow, the cause is usually a wrong estimate, not a missing index. You need to know where the estimates come from in order to correct them.',
  idea: ['Without statistics the planner uses fixed guesses, such as "an equality on this index matches about 10 rows". <code>ANALYZE</code> replaces them with real averages stored in <code>sqlite_stat1</code>. An entry <code>10000 5000 1</code> means 10,000 rows, 5,000 per value of the first column, and 1 per value of the first two.', 'Costs are kept as <strong>LogEst</strong>, which is 10 × log2(x). Multiplying becomes adding, and a huge range fits in 16 bits. Remember three values: 10 is ×2, 33 is ×10, 100 is ×1024.'],
  fig: r`
value     1   2   10   100   1000   1,000,000
LogEst    0   10  33   66    99     199

cost of 1000 lookups of 10 rows:  99 + 33 = 132 = 10,000`,
  eg: { lang: 'sql', code: r`
CREATE TABLE ev(kind, user, x);
WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM n WHERE i<10000)
INSERT INTO ev SELECT i%2, i, i FROM n;
CREATE INDEX a_user ON ev(user);
CREATE INDEX b_kind ON ev(kind);
.eqp on
.print before ANALYZE:
SELECT x FROM ev WHERE kind=1 AND user=77;
.eqp off
ANALYZE;
.eqp on
.print after ANALYZE:
SELECT x FROM ev WHERE kind=1 AND user=77;
.eqp off
SELECT idx, stat FROM sqlite_stat1;` },
  build: {
    task: 'Write <code>logest(x)</code> and <code>add(a, b)</code>, where <code>add</code> returns the LogEst of the sum of two costs. Then decode a real planner trace.',
    in: r`logest(1), logest(10), logest(1000), logest(1000000)
add(33, 33)      add(100, 33)`,
    out: r`0  33  99  199
43  (10+10=20)    100  (1024+10 is still about 1024)`,
    hints: ['Start with floating point: <code>round(10*log2(x))</code>.', 'Adding a much smaller cost changes almost nothing. SQLite uses a small table for this.', 'Real trace: build with <code>-DSQLITE_ENABLE_WHERETRACE</code>, then <code>.wheretrace 0xfff</code> before the query.'],
  },
  cmp: { f: 'src/util.c', fn: 'sqlite3LogEstAdd', q: 'If one cost is more than 49 larger than the other, the smaller one is ignored. How many times bigger is that?', a: '49 in LogEst is 2^4.9, about 30 times. A difference under about 3% is far below the accuracy of the estimate itself.' },
  check: [
    ['What does the stat "10000 5000" tell the planner about an index?', 'An equality on its first column matches about 5,000 of the 10,000 rows, so it is a poor filter.'],
    ['The data has changed a lot. What should you run?', 'ANALYZE, or more simply PRAGMA optimize.'],
    ['Why can averages mislead even after ANALYZE?', 'With skewed data, one value may match 9,000 rows and another only 1. Averages hide that. sqlite_stat4 stores samples to help.'],
  ],
  deeper: [
    paper('leis', '§3.1 "Estimates for Base Tables", §3.2 "Estimates for Joins" and §5.4', 'Measured evidence that wrong row estimates hurt more than wrong costs.'),
    doc('fileformat2.html', 'Database File Format', '§2.6.4 "The sqlite_stat1 table" and §2.6.7 "The sqlite_stat4 table"', 'How to read the numbers.'),
    book('rumi', 'Ch. 05 "The Query Planner", sections 5.2 and 5.3', 'How the planner’s structures hold these costs.'),
    book('dsc', 'Ch. 16', 'Query optimisation: estimating result sizes. Read alongside CMU 15-445 lectures #15 and #16.'),
  ],
},
{
  t: 'Choosing the join order',
  q: 'Ten tables can be joined in 3.6 million orders. How does SQLite pick one in under a millisecond?',
  why: 'SQLite joins with nested loops, so the order decides how much work is done. Bad orders can be thousands of times slower. When the planner gets it wrong, you need to know what it did not consider.',
  idea: ['Trying every order is too slow. Taking the cheapest next step each time is fast but short-sighted. SQLite does something in between: at each step it keeps the <strong>N best</strong> partial plans, not just one, and extends each of them. This is the N-nearest-neighbours algorithm.', 'With N=1 it is greedy. A larger N lets a plan survive that looks worse now but turns out cheaper later.'],
  fig: r`
step 1       step 2          step 3
 A  1 ------> A-B 101        N=1 keeps only A, and pays 101+
 B  5 ------> B-C 7  ------> B-C-A 9    N=2 also kept B
 C 50   (dropped at N=2)`,
  eg: { lang: 'py', code: r`
from itertools import permutations
START = {"A":1, "B":5, "C":50, "D":60}
STEP = {("A","B"):100,("A","C"):100,("A","D"):100,
        ("B","A"):9,("B","C"):2,("B","D"):90,
        ("C","A"):2,("C","B"):30,("C","D"):40,
        ("D","A"):50,("D","B"):50,("D","C"):50}
def cost(p): return START[p[0]] + sum(STEP[x] for x in zip(p, p[1:]))
def search(N):
    paths, tried = [(t,) for t in START], 0
    for _ in range(len(START)-1):
        paths = sorted(paths, key=cost)[:N]       # keep the N best
        paths = [p+(t,) for p in paths for t in START if t not in p]
        tried += len(paths)
    best = min(paths, key=cost)
    return "-".join(best), cost(best), tried
for N in (1, 2, 3): print(f"N={N}:", *search(N))
best = min(permutations(START), key=cost)
print("true best:", "-".join(best), cost(best))` },
  build: {
    task: 'Show join order mattering in SQLite itself. Build a query on three tables where the order is forced both ways, and compare the work done.',
    in: r`small(10 rows), mid(1,000), big(100,000), indexes on the join columns
use CROSS JOIN to force an order`,
    out: r`a table: order | "Virtual Machine Steps" from .stats on
the order starting with small should need far fewer steps
without CROSS JOIN, SQLite should choose that order by itself`,
    hints: ['CROSS JOIN in SQLite means "do not reorder these two".', 'Use <code>.stats on</code> for the step count. It does not vary like time does.', 'Remember to run ANALYZE.'],
  },
  cmp: { f: 'src/where.c', fn: 'computeMxChoice', q: 'This function sets N for joins of three or more tables. Which two values can it return, and which kind of query gets the larger one?', a: 'Normally 12. It returns 18 when it finds a star query: one fact table joined to three or more dimension tables. For one table N is 1 and for two it is 5, and the caller decides that.' },
  check: [
    ['What is wrong with always taking the cheapest next table?', 'A cheap first step can force expensive ones later, and the plan is never reconsidered.'],
    ['Does this algorithm always find the best order?', 'No. It is a heuristic. The best order can be dropped early if N other partial plans look better.'],
    ['How do you force an order when the planner is wrong?', 'Write CROSS JOIN between the tables. First try ANALYZE, because wrong statistics are the usual cause.'],
  ],
  deeper: [
    doc('queryplanner-ng.html', 'The Next-Generation Query Planner', '§3.3, §3.4 and §4.1 to §4.4', 'The algorithm worked through on a real query, then the star-query case.'),
    paper('leis', '§6.1 "How Important Is the Join Order?" and §6.3 "Are Heuristics Good Enough?"', 'How much a limited search costs in practice.'),
    luke('join/nested-loops-join-n1-problem', 'Ch. "The Join Operation", section "Nested Loops"', 'Why the outer table should be the small one.'),
  ],
},
],
'10': [
{
  t: 'The loop that runs everything',
  q: 'How does a program made of numbered instructions actually execute?',
  why: 'Every SQL statement ends up in one C function with one enormous <code>switch</code>. Once you have written a tiny one, that function stops being frightening: it is the same loop with more cases.',
  idea: ['Keep an array of instructions and a counter. Take the instruction at the counter, do what it says, move on. A jump simply sets the counter.', 'To return a row, the loop saves its counter and leaves the function. The next call to <code>sqlite3_step()</code> carries on from there. That is why you can stop reading results at any time.'],
  fig: r`
        +--> op = aOp[pc]
        |    switch( op->opcode )
        |       case Column:    r[p3] = ...   pc++
        |       case Next:      more? pc = p2 : pc++
        +------ case ResultRow: save pc, return ROW ---> you
                                ^                         |
                                +------- step() ----------+`,
  eg: { lang: 'c', code: r`
#include <stdio.h>
enum { Rewind, Column, Le, ResultRow, Next, Halt };
typedef struct { int op, p1, p2, p3; } Op;
typedef struct { const Op *aOp; int pc, row, r[4]; } Vm;
int t[][2] = {{10,3},{20,7},{30,9}};               /* columns a, b */
int step(Vm *v){                                   /* 1 = row, 0 = done */
  for(;;){
    const Op *o = &v->aOp[v->pc++];
    switch( o->op ){
      case Rewind:    v->row = 0; break;
      case Column:    v->r[o->p3] = t[v->row][o->p2]; break;
      case Le:        if( v->r[o->p3] <= o->p1 ) v->pc = o->p2; break;
      case ResultRow: return 1;                    /* pause here */
      case Next:      if( ++v->row < 3 ) v->pc = o->p2; break;
      case Halt:      return 0;
    }
  }
}
int main(void){                       /* SELECT a FROM t WHERE b>5 */
  Op prog[] = { {Rewind}, {Column,0,1,1}, {Le,5,5,1},
                {Column,0,0,2}, {ResultRow}, {Next,0,1}, {Halt} };
  Vm v = { prog };
  while( step(&v) ) printf("row: %d\n", v.r[2]);
}` },
  build: {
    task: 'Add <code>AggStep</code>, <code>Integer</code> and <code>Goto</code> to this machine, then write the program for a sum by hand.',
    in: r`SELECT sum(a) FROM t WHERE b>5   (same three rows)
then the same with an empty table`,
    out: r`row: 50
row: 0     (SQL would say NULL: how could you tell them apart?)`,
    hints: ['Set the accumulator register before the loop starts.', 'For an empty table, <code>Rewind</code> has to jump past the loop. Give it a P2.', 'Compare your program with <code>EXPLAIN SELECT sum(a) FROM t WHERE b>5</code>.'],
  },
  cmp: { f: 'src/vdbe.c', fn: 'case OP_Next: ', q: 'What does it do when there is another row, and what when there is not?', a: 'If sqlite3BtreeNext() returns SQLITE_OK, it counts a step and jumps to P2, the top of the loop. If it returns SQLITE_DONE, it marks the cursor as having no row and continues to the next instruction.' },
  check: [
    ['How does step() continue where it stopped?', 'The program counter and registers are stored in the statement object, not in local variables.'],
    ['Why is a register machine often faster than a stack machine?', 'It needs fewer instructions, because values do not have to be pushed and popped around each operation.'],
    ['What does OP_ResultRow return to the caller?', 'SQLITE_ROW, with the result columns being a run of registers.'],
  ],
  deeper: [
    ci('a-virtual-machine', 'Ch. 15 "A Virtual Machine", section 15.1 and the design note "Register-Based Bytecode"', 'Build the same loop step by step, then the case for registers.'),
    paper('lua', '§7 "The Virtual Machine"', 'Why a widely used language moved from a stack to registers.'),
    doc('whybytecode.html', 'Why SQLite Uses Bytecode', '§2.3 "Bytecode Can Be Run Incrementally"', 'The pause-and-continue property, from SQLite’s author.'),
  ],
},
{
  t: 'How a row becomes bytes',
  q: 'How does SQLite store a row so that it can find the fifth column without a fixed layout?',
  why: 'This format is used for every row and every index key. It explains why small integers take less space, why adding a column is instant, and why columns you read often should come first.',
  idea: ['A record is a header followed by the values. The header gives its own length and then one number per column, the <strong>serial type</strong>, which says both the type and the size. Codes 1 to 6 are integers of growing size, 7 is a float, and 8 and 9 mean the values 0 and 1 with no bytes at all. From 12 up, even means blob and odd means text, with the length built in.', 'To reach column 5, add up the sizes of columns 1 to 4 from the header.'],
  fig: r`
(1000, 'hi', NULL, 1)

 05        02     11     00    09   | 03 E8    68 69
 header    int    text   NULL  the  | 1000     'h''i'
 length    2 byte len 2        value 1
           ----- 5-byte header -----  --- values ---`,
  eg: { lang: 'py', code: r`
import sqlite3
db = sqlite3.connect("rec.db")
db.execute("CREATE TABLE t(a, b, c, d)")
db.execute("INSERT INTO t VALUES(1000, 'hi', NULL, 1)"); db.commit()
page = open("rec.db", "rb").read()[4096:8192]       # page 2: table t
cell = int.from_bytes(page[8:10], "big")            # first cell pointer
size, rowid = page[cell], page[cell+1]
rec = page[cell+2 : cell+2+size]
print("rowid", rowid, "record", rec.hex(" "))
INT = {1:1, 2:2, 3:3, 4:4, 5:6, 6:8}
at = rec[0]                                         # values start here
for t in rec[1:rec[0]]:
    n = INT.get(t, 8 if t==7 else (t-12)//2 if t>=12 else 0)
    raw = rec[at:at+n]; at += n
    v = (None if t==0 else t-8 if t in (8,9) else
         int.from_bytes(raw,"big",signed=True) if t in INT else
         raw.decode() if t%2 else raw)
    print(f"serial type {t:>2}: {n} bytes -> {v!r}")` },
  build: {
    task: 'Write the other direction: <code>encode(values)</code>, which returns the record’s bytes. Check that they match what SQLite wrote.',
    in: r`(1000, "hi", None, 1)
(-1, 3.5, b"\x00", "")
(1, "x"*70)`,
    out: r`05 02 11 00 09 03 e8 68 69
05 01 07 0e 0d ff 40 0c 00 00 00 00 00 00 00
04 09 81 19 78 78 ...`,
    hints: ['Use the smallest integer type that fits. 0 and 1 take no bytes.', 'Serial types are varints: a text of 58 bytes or more needs two bytes for its type.', 'The header length counts itself.'],
  },
  cmp: { f: 'src/vdbe.c', fn: 'case OP_Column: ', q: 'The cursor has a field nHdrParsed. What does it save when a query reads columns 2, 3 and 7 of the same row?', a: 'The offsets of columns already parsed are kept in the cursor. Reading column 3 continues from column 2 instead of starting again. The saved work is dropped when the cursor moves (cacheStatus).' },
  check: [
    ['How many bytes of value does the integer 1 take?', 'None. Serial type 9 means the value is 1.'],
    ['Why is ALTER TABLE ADD COLUMN instant?', 'Old rows are not rewritten. A record with too few columns is read as if the missing ones had their default value.'],
    ['Why put a large text column last?', 'To read a later column, SQLite must skip over it, perhaps through overflow pages.'],
  ],
  deeper: [
    doc('fileformat2.html', 'Database File Format', '§2.1 "Record Format"', 'The table of serial types.'),
    post('SQLite Internals: Pages & B-trees, Ben Johnson', 'https://fly.io/blog/sqlite-internals-btree/', '"Type encoding" and "Value encoding"', 'The same decoding, in pictures.'),
    book('foss', 'Section 7 "File & Record Format", heading "Record format"', 'A second worked example.'),
    paper('gaffney', '§4.2.4 "Streamlining value extraction"', 'How much time real queries spend decoding records.'),
  ],
},
{
  t: 'Sorting more than fits in memory',
  q: 'How do you sort 10 GB of rows with 2 MB of memory?',
  why: 'ORDER BY, CREATE INDEX, GROUP BY and DISTINCT all sort when no index helps. This is why a sort can write large temporary files, and why it stays fast even so.',
  idea: ['Fill memory, sort it, and write it out as a sorted <strong>run</strong>. Repeat until there is no more input. Then merge: look only at the first item of each run, and take the smallest each time.', 'The merge needs memory for one small buffer per run, not for the data. SQLite calls a run a PMA, a packed memory array.'],
  fig: r`
input 7 3 9 | 1 8 2 | 6 5 4       memory holds 3
runs  [3 7 9] [1 2 8] [4 5 6]     each sorted, on disk
merge  ^       ^       ^          take the smallest front item
output 1 2 3 4 5 6 7 8 9`,
  eg: { lang: 'py', code: r`
import heapq, random, tempfile
random.seed(1)
def external_sort(items, room):
    runs, buf = [], []
    def flush():
        f = tempfile.TemporaryFile("w+")
        f.writelines(f"{x}\n" for x in sorted(buf)); f.seek(0)
        runs.append(f); buf.clear()
    for x in items:
        buf.append(x)
        if len(buf) == room: flush()
    if buf: flush()
    print(f"room for {room:>5}: {len(runs):>3} runs")
    return heapq.merge(*[(int(l) for l in f) for f in runs])
data = [random.randrange(10**6) for _ in range(50_000)]
for room in (1_000, 10_000, 100_000):
    assert list(external_sort(data, room)) == sorted(data)
print("all sorted correctly")` },
  build: {
    task: 'Write the merge yourself, without a library: a function that merges K sorted runs while comparing as little as possible. Count the comparisons.',
    in: r`16 runs of 1,000 numbers each`,
    out: r`16,000 numbers in order
simple scan of 16 fronts: about 240,000 comparisons
tree of winners:          about  64,000 (4 per number)`,
    hints: ['Arrange the runs as leaves of a binary tree. Each inner node remembers which child is smaller.', 'After taking a number, only the nodes on one path change: log2(16) = 4.', 'Give a finished run the value "infinity".'],
  },
  cmp: { f: 'src/vdbesort.c', fn: 'sqlite3VdbeSorterWrite', q: 'When does it decide to write the rows in memory out to disk?', a: 'When adding this record would exceed mxPmaSize, which is based on the page size times the cache size. So PRAGMA cache_size controls how large the runs are.' },
  check: [
    ['Why does the merge need so little memory?', 'It needs only the next item of each run, because each run is already sorted.'],
    ['How do you see that a query sorts?', 'EXPLAIN QUERY PLAN shows USE TEMP B-TREE FOR ORDER BY.'],
    ['How do you avoid the sort altogether?', 'Create an index that already delivers rows in that order.'],
  ],
  deeper: [
    book('dsc', 'Ch. 15, section 15.4', 'External merge sort with its cost formula. Read alongside CMU 15-445 lecture #11.'),
    doc('eqp.html', 'EXPLAIN QUERY PLAN', '§1.2 "Temporary Sorting B-Trees"', 'How sorts appear in the plan.'),
    doc('tempfiles.html', 'Temporary Files Used By SQLite', '§2.8 and §3', 'Where the runs go and how to keep them in memory.'),
  ],
},
],
'11': [
{
  t: 'When is text a number?',
  q: 'Why is \'10\' < 9 sometimes true and sometimes false?',
  why: 'Values from CSV files, JSON and web forms often arrive as text. If they are compared as text, 10 sorts before 9 and filters quietly return the wrong rows.',
  idea: ['Every number sorts before every text. So comparing a number with a text gives an answer, but a meaningless one, unless one side is converted first.', 'SQLite converts only when one side is a column (or CAST) with affinity. Two plain literals are compared as they are. The conversion also has to be exact: <code>\'12abc\'</code> stays text.'],
  fig: r`
sort order:   NULL  <  numbers  <  text  <  blobs

'10' < 9           text vs number, no affinity:  false
int_col < '9'      '9' becomes 9:                numeric
text_col < 9       9 becomes '9':                as text`,
  eg: { lang: 'sql', code: r`
SELECT '10' < 9, 10 < '9', '10' < '9';
CREATE TABLE t(i INT, s TEXT, n);
INSERT INTO t VALUES('10','10','10');
SELECT i < 9, i < '9', s < 9, s < '9', n < 9 FROM t;
SELECT s+0 < 9, CAST(s AS INT) < 9 FROM t;
SELECT x, typeof(CAST(x AS NUMERIC)), CAST(x AS NUMERIC)
  FROM (SELECT ' 7 ' AS x UNION ALL VALUES('1e3'),('0x10'),('12abc'));` },
  build: {
    task: 'Write <code>numeric(s)</code>: return "integer", "real" or "not a number" for a piece of text, the way SQLite’s column affinity does.',
    in: r`"42"  " 42 "  "4.0"  "1e3"  ".5"  "5."
"0x10"  "12abc"  ""  "+7"  "1_000"`,
    out: r`integer: "42" " 42 " "4.0" "1e3" "5." "+7"
real:    ".5"
not:     "0x10" "12abc" "" "1_000"`,
    hints: ['Check with <code>CREATE TABLE t(x NUMERIC)</code> and <code>typeof(x)</code>.', '<code>"4.0"</code> becomes the integer 4, because nothing is lost. <code>"5."</code> works the same way.', 'CAST is more forgiving than affinity: <code>CAST(\'12abc\' AS INT)</code> is 12.'],
  },
  cmp: { f: 'src/util.c', fn: 'sqlite3AtoF', q: 'It returns a code and not just the number. What does a negative result mean, and why does the caller need it?', a: 'The text starts like a number but has something else after it, such as 12abc. Affinity needs to know so that it can leave the text alone, while CAST uses the prefix anyway.' },
  check: [
    ['Why is 10 < \'9\' true between literals?', 'No column is involved, so nothing is converted, and any number is less than any text.'],
    ['How do you compare a TEXT column as numbers?', 'CAST it, or add 0. An index on the plain column will then not be used.'],
    ['Why does 0.1 + 0.2 = 0.3 return 0?', 'None of the three is exactly representable in binary, and the rounding errors differ.'],
  ],
  deeper: [
    doc('datatype3.html', 'Datatypes In SQLite', '§4.1, §4.2 and §4.3 "Comparison Example"', 'The rules, then a table of cases to predict.'),
    doc('floatingpoint.html', 'Floating Point Numbers', '§1.1 and §1.2.1 "Unrepresentable numbers"', 'Which decimals survive a round trip, and why.'),
    book('beej', 'Ch. 14, sections 14.4.1 and 14.4.2', 'How many decimal digits a double holds, and how to print it without loss.'),
  ],
},
{
  t: 'A binary format for JSON',
  q: 'How can you jump over a large JSON value without reading it?',
  why: 'Text JSON must be parsed again on every call, and to skip an object you have to read all of it. SQLite’s JSONB fixes both. It is also the smallest real binary format in the source, so it is a good one to learn from.',
  idea: ['Each element starts with one byte. The low 4 bits give the type and the high 4 bits give the size of what follows, if it is 11 or less. For larger values the size goes in the next 1, 2, 4 or 8 bytes.', 'Because the size comes first, skipping an element is a single addition, however large it is.'],
  fig: r`
{"a":[1,2]}

 7C     17 61     4B     13 31   13 32
 |      |  'a'    |      |  '1'  |  '2'
 object text      array  int     int
 size 7 size 1    size 4 size 1  size 1`,
  eg: { lang: 'sql', code: r`
SELECT hex(jsonb('{"a":[1,2]}'));
SELECT hex(jsonb('[]')), hex(jsonb('null')), hex(jsonb('true'));
SELECT length(jsonb('"hello"')), hex(jsonb('"hello"'));
SELECT substr(hex(jsonb('"twelve chars"')),1,8) AS longer_header;` },
  build: {
    task: 'Write an encoder for null, true, false, integers, strings, arrays and objects. Compare with SQLite’s output byte by byte.',
    in: r`{"a":[1,2]}
[null,true,"hi"]
a string of 300 letters`,
    out: r`7C 17 61 4B 13 31 13 32
5B 00 01 27 68 69
D7 01 2C ...   (size 300 in two bytes)`,
    hints: ['Encode the children first. You need their total size for the parent’s header.', 'High nibble 12 means "size is in the next byte", 13 the next two, 14 the next four.', 'Types used here: 0 null, 1 true, 2 false, 3 integer, 7 text, 11 array, 12 object. Numbers are stored as text.'],
  },
  cmp: { f: 'src/json.c', fn: 'jsonBlobAppendNode', q: 'Match each if-branch to a row of the size table. Which size form does it never write?', a: 'Up to 11 goes in the nibble, up to 0xff in one byte, up to 0xffff in two, and the rest in four. It never writes the 8-byte form, because a SQLite blob is limited to about 2 GB.' },
  check: [
    ['How does a reader skip an array of a million items?', 'It reads the header, takes the size, and adds it to the position.'],
    ['Why are numbers kept as text inside JSONB?', 'Turning JSON into JSONB and back is then fast and exact.'],
    ['Is jsonb() always smaller than the text?', 'Not always, though usually a little. The main gain is that no parsing is needed.'],
  ],
  deeper: [
    doc('jsonb.html', 'The SQLite JSONB Format', '§3.1 "Payload Size", §3.2 "Element Type" and §3.3', 'The complete format, short enough to read in one sitting.'),
    book('dbi', 'Ch. 3 "File Formats", headings "Binary Encoding" and "Strings and Variable-Size Data"', 'The general choices behind formats like this one.'),
  ],
},
],
};
