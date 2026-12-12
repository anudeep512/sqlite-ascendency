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
| `DESIGN.md` | Design notes |

## Rebuilding

After editing files in `src/`, run this from `roadmap/`:

```
node src/build.mjs
```
