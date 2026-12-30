// Every book, course and paper the sections cite, in one place.
// `note` says how the chapter and section names were checked (December 2026).
export const BOOKS = {
  beej: { title: 'Beej’s Guide to C Programming', url: 'https://beej.us/guide/bgc/html/split/' },
  modernc: { title: 'Modern C, Jens Gustedt', url: 'https://gustedt.gitlabpages.inria.fr/modern-c/', note: 'Chapter names match the C23 edition. Section numbers are from the free 2017 draft, so in the C23 edition look for the section by name.' },
  ostep: { title: 'Operating Systems: Three Easy Pieces (OSTEP)', url: 'https://pages.cs.wisc.edu/~remzi/OSTEP/' },
  tlpi: { title: 'The Linux Programming Interface, Michael Kerrisk', url: 'https://man7.org/tlpi/toc-detailed.html' },
  using: { title: 'Using SQLite, Jay A. Kreibich', url: 'https://www.oreilly.com/library/view/-/9781449394592/', note: 'The book does not number its sections, so look for the heading by name.' },
  dbi: { title: 'Database Internals, Alex Petrov', url: 'https://www.oreilly.com/library/view/-/9781492040330', note: 'The book does not number its sections, so look for the heading by name.' },
  dsc: { title: 'Database System Concepts, 7th ed., Silberschatz, Korth, Sudarshan', url: 'https://15445.courses.cs.cmu.edu/fall2025/schedule.html', note: 'Section numbers are the readings CMU 15-445 Fall 2025 assigns for this subject; I did not check the book’s own contents page.' },
  ci: { title: 'Crafting Interpreters, Robert Nystrom', url: 'https://craftinginterpreters.com/contents.html' },
  luke: { title: 'Use The Index, Luke, Markus Winand', url: 'https://use-the-index-luke.com/sql/table-of-contents' },
  haldar: { title: 'SQLite Database System Design and Implementation, Sibsankar Haldar', url: 'https://books.google.com/books/about/SQLite_Database_System_Design_and_Implem.html?id=OEJ1CQAAQBAJ', note: 'Chapter name and starting page come from Google Books. I could not verify section numbers, so none are given.' },
  foss: { title: 'SQLite Internals: How The World’s Most Used Database Works', url: 'https://www.compileralchemy.com/assets/books/foss_sqlite_internals.pdf' },
  rumi: { title: 'SQLite Internals Handbook (community)', url: 'https://rumitx.com/books/sqlite/05-the-query-planner.html', note: 'A community text. Check its claims against the source.' },
};
export const PAPERS = {
  alice: { title: 'All File Systems Are Not Created Equal (OSDI ’14)', url: 'https://www.usenix.org/conference/osdi14/technical-sessions/presentation/pillai' },
  arch: { title: 'Architecture of a Database System, Hellerstein, Stonebraker, Hamilton', url: 'https://dsf.berkeley.edu/papers/fntdb07-architecture.pdf' },
  gaffney: { title: 'SQLite: Past, Present, and Future (VLDB 2022)', url: 'https://www.vldb.org/pvldb/vol15/p3535-gaffney.pdf' },
  leis: { title: 'How Good Are Query Optimizers, Really? (VLDB 2015)', url: 'https://www.vldb.org/pvldb/vol9/p204-leis.pdf' },
  neumann: { title: 'Efficiently Compiling Efficient Query Plans for Modern Hardware (VLDB 2011)', url: 'https://www.vldb.org/pvldb/vol4/p539-neumann.pdf' },
  lua: { title: 'The Implementation of Lua 5.0', url: 'https://www.lua.org/doc/jucs05.pdf' },
  tlp: { title: 'Finding Bugs in Database Systems via Query Partitioning (TLP)', url: 'https://www.manuelrigger.at/preprints/TLP.pdf' },
};
const need = (o, k) => { if (!o[k]) throw new Error('unknown reference ' + k); return o[k]; };
export const book = (k, where, get, url) => ({ kind: 'BOOK', ...need(BOOKS, k), ...(url ? { url } : {}), where, get });
export const paper = (k, where, get) => ({ kind: 'PAPER', ...need(PAPERS, k), where, get });
export const doc = (slug, title, where, get) => ({ kind: 'DOC', title, url: /^https?:/.test(slug) ? slug : 'https://sqlite.org/' + slug.split('#')[0], where, get });
export const post = (title, url, where, get) => ({ kind: 'POST', title, url, where, get });
export const ostep = (file, where, get) => book('ostep', where, get, `https://pages.cs.wisc.edu/~remzi/OSTEP/${file}.pdf`);
export const luke = (path, where, get) => book('luke', where, get, 'https://use-the-index-luke.com/sql/' + path);
export const ci = (page, where, get) => book('ci', where, get, `https://craftinginterpreters.com/${page}.html`);
