# AGENTS.md

## Repo

NCSS Hack Club event repo (event date 2026-12-09). A dependency-free static site:
`main.html` + `style.css`, no build step, no package manager, no external assets
(fonts are a system stack; the logo is inline SVG).

- Preview by opening `main.html` in a browser, or serve it: `python3 -m http.server`.
- There is no framework. Keep new pages dependency-free unless the owner asks otherwise.

## Testing

- `python3 test_site.py` — static checks: HTML tag nesting, unique ids, internal
  anchors resolve, local assets exist, every HTML class is styled, CSS braces
  balance, one `<h1>`, `alt` text, `rel="noopener"` on `target="_blank"`, and no
  placeholder text. Exits non-zero on failure.
- Testing is required after any HTML/CSS change. There is no browser installed in
  this environment, so verify behavior through this script plus code reading.

## Rules (set by the repo owner)

- All files made must be based on real-life examples — not toy or placeholder content.
- Code testing is mandatory for any code added.
- Compact the session every 30–60 minutes.
- `README.md` is intentionally incomplete and still being written.
