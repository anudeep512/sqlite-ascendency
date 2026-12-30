# SQLite Ascendency: interactive A–Z roadmap

A static, interactive roadmap for learning SQLite hands-on, from the SQL surface down to the C source in this fork. It tracks progress as percentages and ends with capstone projects.

## View it locally

The page is plain HTML, CSS and JS, so it only needs a local HTTP server. Opening `index.html` by double-click may not load the fonts, so use one of the options below. Run them from the `roadmap/` folder.

```
git clone https://github.com/anudeep512/sqlite-ascendency.git
cd sqlite-ascendency/roadmap
```

### Option 1: Node.js (bundled server, no dependencies)

Needs [Node.js](https://nodejs.org) 18 or newer.

```
node server.mjs
```

Open <http://localhost:4317/>. To use another port, set `PORT`:

```
# PowerShell
$env:PORT = 8080; node server.mjs

# macOS / Linux
PORT=8080 node server.mjs
```

### Option 2: Python

```
python -m http.server 8000
```

Open <http://localhost:8000/>.

### Option 3: npx

```
npx serve .
```

Open the URL it prints.

Stop any server with `Ctrl + C`.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | The built roadmap page |
| `server.mjs` | Zero-dependency static server |
| `fonts/` | Self-hosted web fonts |
| `src/` | Source modules that generate `index.html` |
| `src/sections/` | The study sections, their book references and recorded example output |
| `DESIGN.md` | Design notes |

## Rebuilding

After editing files in `src/`, run this from `roadmap/`:

```
node src/build.mjs
```

## Study sections

Each of the 22 topics is split into short study sections, 57 in all. They live in `src/sections/`, and every one has the same seven parts:

| Part | Fields | Rule |
| --- | --- | --- |
| 1 The question | `t`, `q` | A title and one plain question |
| 2 Why it matters | `why` | |
| 3 The idea | `idea`, `fig`, `eg` | Explained on the page, with a diagram (66 characters wide at most) and a small example that runs |
| 4 Build it | `build` | `task`, `in`, `out`, and at least two `hints` |
| 5 Compare with the real code | `cmp` | One function (`f`, `fn`), one question (`q`), one answer (`a`) |
| 6 Check yourself | `check` | Exactly three `[question, answer]` pairs |
| 7 Go deeper | `deeper` | Each entry names the exact chapter or section (`where`) and what to get from it (`get`). Never only a title |

Check them after an edit. `BUILD` is a folder in which you have built SQLite, so that it holds `sqlite3` and `sqlite3.c`:

```
node src/check-sections.mjs                          # structure, and that each function exists
BUILD=~/sqlite/bld node src/check-sections.mjs --run    # also runs every example
BUILD=~/sqlite/bld node src/check-sections.mjs --write  # runs them and saves output and line numbers
```

The output shown on the page comes from `src/sections/recorded.json`, which `--write` creates. The build folder needs FTS5 enabled, and the examples need Linux with Python 3, git, gdb and strace.

### Book references

All books are listed in `src/sections/refs.mjs`. Chapter and section names were checked in December 2026 against each book's or site's own table of contents. Where that was not possible, the entry has a `note`, and the page shows it:

- *Database System Concepts*: the section numbers are the readings that CMU 15-445 (Fall 2025) assigns.
- *Modern C*: section numbers come from the 2017 draft. Chapter names match the current edition.
- Haldar, *SQLite Database System Design and Implementation*: chapter name and first page only.
