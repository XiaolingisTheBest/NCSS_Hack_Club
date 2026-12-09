#!/usr/bin/env python3
"""Static checks for main.html + style.css. Run: python3 test_site.py"""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HTML = ROOT / "main.html"
CSS = ROOT / "style.css"

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input",
        "link", "meta", "param", "source", "track", "wbr"}

failures = []


def check(cond, msg):
    if not cond:
        failures.append(msg)


class Validator(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.errors = []
        self.ids = []
        self.classes = set()
        self.anchors = []
        self.assets = []

    def _record(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        for cls in (attrs.get("class") or "").split():
            self.classes.add(cls)
        href = attrs.get("href", "")
        if href.startswith("#"):
            self.anchors.append(href[1:])
        if tag == "link" and attrs.get("rel") == "stylesheet":
            self.assets.append(attrs.get("href", ""))
        if tag == "script" and attrs.get("src"):
            self.assets.append(attrs["src"])

    def handle_starttag(self, tag, attrs):
        self._record(tag, attrs)
        if tag not in VOID:
            self.stack.append((tag, self.getpos()))

    def handle_startendtag(self, tag, attrs):
        self._record(tag, attrs)  # self-closing: leaves stack untouched

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not self.stack:
            self.errors.append(f"closing </{tag}> with empty stack")
            return
        open_tag, pos = self.stack[-1]
        if open_tag != tag:
            self.errors.append(
                f"mismatched </{tag}> at {self.getpos()}, open <{open_tag}> from {pos}"
            )
        else:
            self.stack.pop()


html = HTML.read_text(encoding="utf-8")
css = CSS.read_text(encoding="utf-8")

parser = Validator()
parser.feed(html)
parser.close()

check(not parser.errors, "HTML nesting errors: " + "; ".join(parser.errors))
check(not parser.stack, "Unclosed HTML tags: " + ", ".join(t for t, _ in parser.stack))

for needle in ["<!DOCTYPE html>", '<html lang="en">', "<title>", 'name="viewport"',
               'charset="utf-8"', "<main"]:
    check(needle.lower() in html.lower(), f"missing required element: {needle}")

dupes = {i for i in parser.ids if parser.ids.count(i) > 1}
check(not dupes, f"duplicate ids: {dupes}")
missing_anchors = {a for a in parser.anchors if a and a not in parser.ids}
check(not missing_anchors, f"internal links target missing ids: {missing_anchors}")

for asset in parser.assets:
    if asset.startswith(("http://", "https://", "//", "data:")):
        continue
    check((ROOT / asset).exists(), f"linked local file missing: {asset}")

css_classes = set(re.findall(r"\.([A-Za-z_-][A-Za-z0-9_-]*)", css))
unstyled = parser.classes - css_classes
check(not unstyled, f"classes used but not styled: {sorted(unstyled)}")

check(css.count("{") == css.count("}"),
      f"unbalanced CSS braces: {css.count('{')} open vs {css.count('}')} close")
check(len(css.strip()) > 500, "CSS is suspiciously small")
check(len(html.strip()) > 500, "HTML is suspiciously small")

check('class="skip-link"' in html, "missing skip link")
check(html.count("<h1") == 1, "page must have exactly one h1")
for img in re.findall(r"<img[^>]*>", html):
    check("alt=" in img, f"img without alt: {img[:60]}")
for link in re.findall(r"<a\b[^>]*>", html):
    if 'target="_blank"' in link:
        check('rel="noopener' in link, f"target=_blank without noopener: {link[:70]}")

for bad in ["lorem ipsum", "todo", "fixme", "placeholder text", "example.com"]:
    check(bad not in html.lower(), f"placeholder content found: {bad}")

# 9. JavaScript hooks: code.js is loaded, its ids exist, dynamic classes are styled
js_path = ROOT / "code.js"
check(js_path.exists(), "code.js is missing")
if js_path.exists():
    js = js_path.read_text(encoding="utf-8")
    check('<script src="code.js"' in html, "code.js is not referenced from main.html")
    js_ids = set(re.findall(r"getElementById\(['\"]([^'\"]+)['\"]\)", js))
    missing_ids = js_ids - set(parser.ids)
    check(not missing_ids, f"JS targets ids missing from HTML: {sorted(missing_ids)}")
    dynamic_classes = {"tab", "tab-name", "tab-key", "key", "black", "key-note",
                      "key-hint", "pad", "pad-label", "pad-key", "active", "is-live"}
    missing_css = dynamic_classes - css_classes
    check(not missing_css, f"JS-generated classes not styled: {sorted(missing_css)}")

print(f"HTML: {len(html.splitlines())} lines, {len(parser.classes)} classes, "
      f"{len(parser.ids)} ids, {len(parser.anchors)} internal links")
print(f"CSS : {len(css.splitlines())} lines, {len(css_classes)} class selectors")
if js_path.exists():
    print(f"JS  : {len(js_path.read_text(encoding='utf-8').splitlines())} lines")
if failures:
    print("\nFAILED CHECKS:")
    for f in failures:
        print("  -", f)
    sys.exit(1)
print("\nAll checks passed.")
