---
name: SQLite Engine Atlas
description: A 3D survey instrument for learning SQLite end to end. The engine is a planet you explore; each layer opens a terrain map; each marker opens a topic dossier.
colors:
  void: "#000000"
  void-1: "#07080A"
  void-2: "#0E100C"
  track: "#080A05"
  hairline: "#1C1F18"
  hairline-strong: "#30352A"
  hover-wash: "#151A08"
  rule-mid: "#24271F"
  bone-ink: "#ECEFE4"
  bone-ink-2: "#B4B9AA"
  bone-ink-3: "#8C9282"
  hex-zero: "#6F7564"
  lime: "#C4FF0E"
  lime-hi: "#D6FF52"
  lime-ink: "#0A0C05"
  lime-ink-2: "#34420A"
  lime-dim: "#5E7A07"
  violet: "#6A3DFF"
  violet-hi: "#A68CFF"
  violet-build: "#7A55FF"
  violet-chain: "#5B33F0"
  violet-road: "#3D23A8"
  grid-dot: "#4C7BFF"
  orange: "#FF5A2E"
  orange-ink: "#120400"
  white: "#fff"
  code-well: "#101209"
typography:
  display:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(2rem, 5vw, 4rem)"
    fontWeight: 800
    lineHeight: 0.9
    letterSpacing: "-0.015em"
    fontVariation: "'wdth' 118"
  dossier-title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(1.75rem, 3.6vw, 2.7rem)"
    fontWeight: 800
    lineHeight: 0.95
    fontVariation: "'wdth' 114"
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
  small:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "13px"
    lineHeight: 1.45
  small-plus:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "13.5px"
    lineHeight: 1.45
  chip:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "14px"
    lineHeight: 1.35
  body-lg:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "16px"
    lineHeight: 1.55
  item-title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "15.5px"
    fontWeight: 700
    lineHeight: 1.3
  hud:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.06em"
    textTransform: uppercase
    fontVariation: "'wdth' 87.5"
  bar:
    fontFamily: "Martian Mono, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 600
    letterSpacing: "0.08em"
    textTransform: uppercase
type-ramp: ["11px", "12px", "13px", "13.5px", "14px", "14.5px", "15px", "15.5px", "16px"]
---

# SQLite Engine Atlas

## World

A field survey instrument for an imaginary planet called SQLite. Pure black space, violet wireframe geometry, acid-lime instrument chrome, and one orange-red spray mark showing where you are. The tone is a game's in-world map tool: dense with readouts, precise, a little hostile, never decorative for its own sake. Every number on screen is either a real measurement (progress, camera) or deliberately meaningless set dressing (star catalogue numbers), never a fake statistic.

Three levels, always the same grammar:

1. **Engine** — a canvas-2D wireframe globe sliced into the seven core layers (Interface → OS interface), exploded apart, with five modules on a tilted orbit (Foundations, Memory & threads, Extensions, Quality, Beyond). A dashed lime axis carries a moving packet from `SQL IN` to `BYTES OUT`.
2. **Component map** — a procedurally generated terrain (contour blobs, building grids, conveyor chains, roads, a blue dot grid) seeded by component id. Lime triangle markers are topics; lime diamonds are source files.
3. **Dossier** — a right-hand panel with a lime header bar: title, the topic’s aim, progress, then the *Study sections* (one collapsible card each, the first one open), the specimen (P05 workbench, P12 hex plate), and three closed blocks: *More practice*, *Reference* and *More to explore*.

## Colour

- `void` is the only page ground. Panels are black with a 1px `lime` border; nothing is grey-boxed.
- `lime` is chrome: bars, borders, chips, focus, completed state. Text on lime is `lime-ink` / `lime-ink-2`.
- `violet` family draws geometry only (wireframes, terrain, step numerals, Deep tier). `violet-hi` marks hovered geometry and source-type labels.
- `orange` is reserved: the you-are-here splatter, the active marker, the Brutal tier and difficulty 5.
- Progress is shown by lighting geometry lime (meridians on each layer, rings on modules) and by flat lime fills. No rings, gauges or sparklines.

## Type

Archivo variable (wide, heavy, uppercase) for display and dossier titles; Archivo regular for reading. Martian Mono (condensed axis) for every instrument label: bars, chips, HUD, tags, markers, counts. Mono is used because these are readouts and codes, not as costume. Minimum size 11px. Tabular numerals on every percentage.

## Components

- **Top bar**: lime, 40px, target mark at left, title, `COMPLETE nn.n%`, then black square buttons (Route, Archive, Outposts, Save) with lime icons; labels hide under 1100px.
- **HUD**: compass ruler that scrolls with rotation or map pan, plus framed chips `ZOOM / X / Y / R`.
- **Bottom bars**: two lime 40px bars. Engine: Resume (next unfinished topic) and All components (tray of map-thumbnail cards). Map: Engine (ghost), Topics dropdown, Map / component dropdown.
- **Node label**: black box, lime border (dashed for orbit modules), name + percent cell; inverts to lime on hover. Leader line with a square foot to the layer silhouette; on phones labels sit on their layer.
- **Marker**: lime circle with a down triangle (check when complete, orange when open) and a tag `[P12][TITLE][34%]`, counter-scaled so it stays 11px at any map zoom.
- **Tick**: 18px square, ink-3 border, fills lime with a masked check.
- **Tier tag**: Warm (outline), Deep (violet fill, white), Brutal (orange fill, dark ink).
- **Study section**: a card with seven numbered parts, always in the same order: The question, Why it matters, The idea, Build it, Compare with the real code, Check yourself, Go deeper. Violet number tiles, lime diagrams on black, answers and hints behind dashed toggles. Build, Compare and Check each have one tick. Wide code and diagrams scroll inside their own box.
- **Closed blocks**: harder exercises, sqlite.org pages with source files, and extra links come after the study sections, closed. They keep the ticks people saved before.

## Motion

One authored moment: on load the globe assembles (explode 0 → 1, 1.7s expo-out, while it swings into view); choosing a layer dives into it (stage scales 2.6× and fades, then the map is revealed by an expanding circle clip from the same point). Everything else is functional: panel slide, dropdown rise, slow idle rotation that pauses on hover, drag or keyboard input. `prefers-reduced-motion` removes the intro, the dive, the packet and idle rotation; the model then redraws only on input.

## Accessibility

Canvas is `aria-hidden`; every interactive object also exists as a real link or button (node labels, markers, tray cards, dropdown lists, Route sheet). Hash routes (`#/`, `#/s/bt`, `#/s/bt/12`, `#/route`, `#/archive`, `#/outposts`) give back-button support and deep links. Escape closes the innermost layer. Focus moves to the new heading on every view change and returns to the opener on close. Arrow keys rotate and +/- zoom on the engine view.

## Don't

- Don't use the reference game's name, logos, factions or artwork; the world is our own planet.
- Don't add a light theme back without redesigning it; the instrument is dark by construction.
- Don't show study days or schedules anywhere: progress is percentages only.
- Don't add body copy to the map levels; text lives in dossiers and sheets.
