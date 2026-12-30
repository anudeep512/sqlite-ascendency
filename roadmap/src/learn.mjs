// More to explore: talks, articles and threads, merged into each topic's list by build.mjs.
// Books are not listed here. The study sections cite them, with exact chapters (src/sections/).
export const more = {
  '04': [
    ['POST', 'How does SQLite work? Part 1: pages — Julia Evans', 'https://jvns.ca/blog/2014/09/27/how-does-sqlite-work-part-1-pages/', ''],
    ['POST', 'How does SQLite work? Part 2: btrees — Julia Evans', 'https://jvns.ca/blog/2014/10/02/how-does-sqlite-work-part-2-btrees/', ''],
    ['PAPER', 'The Ubiquitous B-Tree — Douglas Comer', 'https://dl.acm.org/doi/10.1145/356770.356776', 'The classic survey HN keeps pointing to.'],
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
