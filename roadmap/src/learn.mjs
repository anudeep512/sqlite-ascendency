// How to learn each topic (short steps) and the extra references found in the
// December 2026 sweep of YouTube, Hacker News, Reddit and practitioner blogs.
// more: [type, title, url, note]  — merged into each phase's "Further reading", deduped by URL.

export const method = {
  '00': ['Type every Beej example; compile with -Wall and ASan', 'Read src/hash.c until you can rewrite it', 'Build the hexdump tool first — you use it all year', 'Crash-test the append log before moving on'],
  '01': ['Predict every result before pressing Enter', 'Keep a quirks notebook: one test per surprise', 'Run .eqp on and .expert on everything you write'],
  '02': ['Open two shells on one file and race them', 'Watch -journal and -wal files appear with ls -l', 'Change one pragma at a time and measure'],
  '03': ['Write one tiny C program per API family', 'Step into sqlite3_prepare_v2 once in gdb', 'Check every return code; make errors loud'],
  '04': ['Build the toy database alongside the reading', 'Draw every B-tree split on paper first', 'Compare your toy file to SQLite’s with a hexdump'],
  '05': ['Clone, build debug and run one test in one sitting', 'Break in sqlite3VdbeExec and read the backtrace', 'Map each box of arch.html to a file in src/'],
  '06': ['Write a Lemon calculator before reading parse.y', 'Trace one statement token by token in gdb', 'Add a keyword, rebuild, diff keywordhash.h'],
  '07': ['Watch trees before and after resolve with .treetrace', 'Follow one CREATE TABLE into sqlite_schema', 'Break a name on purpose; find who reports it'],
  '08': ['EXPLAIN every statement you study and annotate it', 'Match each opcode to the C line that emitted it', 'Change the statement shape; diff the bytecode'],
  '09': ['Run .wheretrace on a three-way join', 'Vary indexes and ANALYZE stats; predict the plan', 'Work the cost functions in where.c on paper'],
  '10': ['Single-step sqlite3VdbeExec through a SELECT', 'Print the Mem registers at each opcode', 'Add a toy opcode end to end'],
  '11': ['Write an application-defined function in C', 'Trace affinity conversion in vdbemem.c', 'Test with real UTF-16 and odd numeric text'],
  '12': ['Hexdump a tiny database; decode page 1 by hand', 'Insert until a split; capture pages before and after', 'Read balance() in btree.c with your drawings beside it'],
  '13': ['Kill a writer mid-commit; read the hot journal', 'Breakpoint every pager state transition', 'Count fsyncs per commit with strace'],
  '14': ['Watch frames append with your hexdump tool', 'Starve a checkpoint with a long-lived reader', 'Decode the -shm wal-index by hand once'],
  '15': ['Write a pass-through VFS that logs every call', 'Read the os_unix.c locking comments with your fcntl test', 'Inject an I/O error and watch SQLite recover'],
  '16': ['Swap in a counting allocator; profile a workload', 'Build threading modes 0, 1 and 2 and compare', 'Run your multi-threaded tests under TSan'],
  '17': ['Build a read-only vtab over a file you own', 'Trace xBestIndex for each WHERE shape', 'Read one real extension end to end (fts5 or rtree)'],
  '18': ['Run make devtest; read one failing assert', 'Fuzz your own extension', 'Measure branch coverage of one source file'],
  '19': ['Benchmark before and after every change', 'Profile with perf and read the flame graph', 'Tune pragmas one at a time, with numbers'],
  '20': ['Run Litestream; read its WAL-shipping loop', 'Compare LiteFS, rqlite and Turso designs on paper', 'Start the first milestone of one capstone'],
  '21': ['Read the check-in timeline daily for two weeks', 'Reproduce one forum bug report locally', 'Carry a patch on a fork across two releases'],
};

export const more = {
  '04': [
    ['POST', 'How does SQLite work? Part 1: pages — Julia Evans', 'https://jvns.ca/blog/2014/09/27/how-does-sqlite-work-part-1-pages/', ''],
    ['POST', 'How does SQLite work? Part 2: btrees — Julia Evans', 'https://jvns.ca/blog/2014/10/02/how-does-sqlite-work-part-2-btrees/', ''],
    ['PAPER', 'The Ubiquitous B-Tree — Douglas Comer', 'https://dl.acm.org/doi/10.1145/356770.356776', 'The classic survey HN keeps pointing to.'],
    ['BOOK', 'Database Internals — Alex Petrov', 'https://www.databass.dev/', 'Part I: storage engines.'],
    ['PAPER', 'Architecture of a Database System — Hellerstein, Stonebraker, Hamilton', 'https://doi.org/10.1561/1900000002', ''],
    ['POST', 'Build your own SQLite (series) — sylver.dev', 'https://blog.sylver.dev/build-your-own-sqlite-part-1-listing-tables', 'File format first, in Rust.'],
    ['VIDEO', 'D. Richard Hipp — SQLite (CMU Databaseology, 2015)', 'https://www.youtube.com/watch?v=gpxnbly9bz4', ''],
  ],
  '05': [
    ['VIDEO', 'SQLite: How it works — Richard Hipp', 'https://www.youtube.com/watch?v=ZSKLA81tBis', 'The author walks the architecture.'],
    ['POST', 'Exploring SQLite’s internals — Brendan Swanson', 'https://www.bswanson.dev/blog/exploring-sqlite-internals/', 'Notes on the lecture above.'],
    ['THREAD', 'r/sqlite: reading the whole source to learn an RDBMS', 'https://www.reddit.com/r/sqlite/comments/ln298w/has_anyone_read_through_the_sqlite_source_code_to/', ''],
    ['THREAD', 'HN: SQLite internals — how the most-used database works', 'https://news.ycombinator.com/item?id=34032990', ''],
  ],
  '06': [
    ['POST', 'Lemon parser generator tutorial', 'https://souptonuts.sourceforge.net/readme_lemon_tutorial.html', 'Calculator first; then parse.y reads easily.'],
    ['POST', 'Parsing expressions with Ragel and Lemon — Tristan Penman', 'https://tristanpenman.com/blog/posts/2019/03/31/parsing-mathematical-expressions/', ''],
  ],
  '09': [
    ['POST', 'A deep dive into SQLite’s query optimizer — Micah Kepe', 'https://micahkepe.com/blog/sqlite-query-optimizer/', 'Comes with a runnable SQL script.'],
    ['POST', 'Understanding SQLite — dzx.fr', 'https://dzx.fr/blog/understanding-sqlite/', 'Plans, statistics, PRAGMA optimize.'],
  ],
  '12': [
    ['THREAD', 'HN: SQLite internals — pages and B-trees', 'https://news.ycombinator.com/item?id=32250426', 'The comments are a reading list.'],
    ['THREAD', 'HN: the SQLite B-tree module', 'https://news.ycombinator.com/item?id=30894913', ''],
  ],
  '14': [
    ['THREAD', 'SQLite forum: checkpoint starvation, connections vs transactions', 'https://sqlite.org/forum/info/7da967e0141c7a1466755f8659f7cb5e38ddbdb9aec8c78df5cb0fea22f75cf6', ''],
    ['POST', 'SQLite WAL mode, and how LiteFS replicates it', 'https://fly.io/blog/wal-mode-in-litefs/', ''],
  ],
  '15': [
    ['POST', 'Working with SQLite VFS, part 1', 'https://vintherpoulsen.dk/posts/sqlite_part_1/', ''],
    ['DOC', 'APSW: virtual file systems in Python', 'https://rogerbinns.github.io/apsw/vfs.html', 'Prototype a VFS idea in Python first.'],
    ['POST', 'A SQLite VFS with WebAssembly components — Peter Malmgren', 'https://petermalmgren.com/wasm-components-sqlite-vfs/', ''],
    ['THREAD', 'HN: Turbolite, a VFS serving cold JOINs from S3', 'https://news.ycombinator.com/item?id=47534283', 'The author explains page groups and manifests.'],
  ],
  '16': [
    ['THREAD', 'HN: HC-tree, a high-concurrency backend for SQLite', 'https://news.ycombinator.com/item?id=34434025', ''],
    ['POST', 'HC-tree — Simon Willison', 'https://simonwillison.net/2023/Jan/20/hctree/', ''],
    ['THREAD', 'HN: SQLite BEGIN CONCURRENT', 'https://news.ycombinator.com/item?id=36893193', ''],
    ['POST', 'Beyond the single-writer limitation — Turso', 'https://turso.tech/blog/beyond-the-single-writer-limitation-with-tursos-concurrent-writes', 'MVCC against BEGIN CONCURRENT.'],
  ],
  '20': [
    ['POST', 'Litestream VFS — fly.io', 'https://fly.io/blog/litestream-vfs/', 'SQLite straight off object storage.'],
    ['POST', 'The state of SQLite persistence on the web — PowerSync', 'https://powersync.com/blog/sqlite-persistence-on-the-web', ''],
    ['THREAD', 'HN: building SQLite with a small swarm', 'https://news.ycombinator.com/item?id=47031268', 'Practice spotting storage bugs in a rewrite.'],
  ],
  '21': [
    ['VIDEO', 'Reliability lessons from SQLite — Richard Hipp (SSW 2026)', 'https://www.youtube.com/watch?v=V_qzqY1bb7I', ''],
    ['VIDEO', 'Creator of SQLite on Turso, AI and 26 years of code', 'https://www.youtube.com/watch?v=x8_ZZhRL3YU', ''],
  ],
};
