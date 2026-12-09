# AGENTS.md

## Repo

NCSS Hack Club event repo (event date 2026-12-09). A dependency-free static site:
`main.html` + `style.css` + `code.js`. No build step, no package manager, no
external assets — audio is synthesized with the Web Audio API, fonts use a system
stack, and the logo is inline SVG.

- Preview by opening `main.html`, or serve it: `python3 -m http.server`.
- Keep it dependency-free unless the owner asks otherwise.
- The app is a 5-instrument studio (`piano`, `drums`, `bass`, `guitar`, `synth`).
  Instrument metadata, key maps, and demo data live at the top of `code.js`.
- `code.js` is split so it can be tested without a browser: pure helpers and data
  are top-level, DOM/audio code runs only inside `initApp()`, and `module.exports`
  exposes the pure parts. Preserve that boundary when adding logic.
- DOM ids are the contract between `main.html` and `code.js`; `test_site.py` fails
  if JS targets a missing id or an unstyled generated class.

## Testing

Run both after any change:

- `python3 test_site.py` — HTML nesting, unique ids, internal anchors, local
  assets, every HTML class styled, CSS braces, one `<h1>`, alt text,
  `rel="noopener"`, no placeholder text, plus JS↔DOM id and class wiring.
- `node test_code.js` — unit tests for note frequencies (A4 = 440 Hz), octave
  doubling, MIDI naming, the five instruments, key maps, and demo data.

There is no browser installed in this environment, so audio output and visual
layout cannot be verified here — reason from the code and the static tests.

## Rules (set by the repo owner)

- All files made must be based on real-life examples — not toy or placeholder content.
- Code testing is mandatory for any code added.
- Compact the session every 30–60 minutes.
- `README.md` is intentionally incomplete and still being written.
