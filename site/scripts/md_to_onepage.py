#!/usr/bin/env python3
r"""One-off helper: rebuild pages/one-page.html's <main> from pages/one-page.md.

Run from anywhere:  python3 scripts/md_to_onepage.py   (add --watch to rebuild on save)

Markdown supported (no dependencies):
  # / ## / ### headings      ## starts a <section class="analysis"> (ends at next ## or end)
  paragraphs                 blank line separates them; outside a ## section they get class="intro"
  line ending in \           forces a <br> line break
  - / * / 1. lists           nest with 2+ spaces of indent; top-level lists get "analysis story-list"
  -  (empty item)            becomes <li class="cont"> (continues the previous bullet's sub-list)
  **bold** *italic* `code` [text](url)
  | a | b | tables           header row, then |---|---|, then rows
  {.intro}                   on its own line: adds that class to the next block
  <raw html>                 any block starting with "<" is passed through untouched

Chart tag (on its own line):
  {{chart q1}}               -> <div id="q1-chart" class="chart story-chart"></div>
                                and a <script type="module" src="../src/chart_q1.js"> at the bottom
  {{chart q1 title="My title" question="My subtitle"}}
                             overrides the chart's own title / question on this page only
                             (title="" or question="" hides that line)
"""
import html
import re
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MD = ROOT / "pages" / "one-page.md"
HTML = ROOT / "pages" / "one-page.html"

CHART_RE = re.compile(r"^\{\{\s*chart\s+([\w-]+)((?:\s+\w+=\"[^\"]*\")*)\s*\}\}$")
ATTR_RE = re.compile(r"(\w+)=\"([^\"]*)\"")
CLASS_RE = re.compile(r"^\{\.([\w\- .]+)\}$")
LIST_RE = re.compile(r"^(\s*)([-*+]|\d+[.)])(?:\s+(.*))?$")


def inline(text):
    # protect code spans first so their contents aren't formatted
    codes = []
    def stash(m):
        codes.append(html.escape(m.group(1), quote=False))
        return f"\x00{len(codes) - 1}\x00"
    text = re.sub(r"`([^`]+)`", stash, text)
    # escape bare & < > but leave existing entities and inline html tags alone
    text = re.sub(r"&(?!#?\w+;)", "&amp;", text)
    text = re.sub(r"<(?![a-zA-Z/!])", "&lt;", text)
    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", r'<a href="\2">\1</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", text)
    return re.sub(r"\x00(\d+)\x00", lambda m: f"<code>{codes[int(m.group(1))]}</code>", text)


def cls(c):
    return f' class="{c}"' if c else ""


def render_list(lines, top_class):
    """lines: raw list lines (with indentation). Returns html."""
    items = []  # (indent, ordered, text)
    for ln in lines:
        m = LIST_RE.match(ln)
        if m:
            items.append([len(m.group(1).expandtabs(4)), m.group(2)[0].isdigit(), m.group(3) or ""])
        elif items:  # lazy continuation line
            items[-1][2] += " " + ln.strip()

    out = []
    def build(i, indent, extra_class):
        ordered = items[i][1]
        tag = "ol" if ordered else "ul"
        out.append(f"<{tag}{cls(extra_class)}>")
        while i < len(items) and items[i][0] >= indent:
            ind, _, text = items[i]
            if ind > indent:  # deeper item with no parent at this level; treat as child
                i = build(i, ind, "")
                continue
            text = text.strip()
            out.append(f"<li{cls('cont' if not text else '')}>{inline(text)}")
            i += 1
            if i < len(items) and items[i][0] > indent:
                i = build(i, items[i][0], "")
            out.append("</li>")
        out.append(f"</{tag}>")
        return i

    i = 0
    while i < len(items):
        i = build(i, items[i][0], top_class)
    return "\n".join(out)


def render_table(lines, extra_class):
    rows = [[c.strip() for c in ln.strip().strip("|").split("|")] for ln in lines]
    head, body = rows[0], [r for r in rows[2:]]
    out = [f"<table{cls(extra_class)}>", "<thead><tr>" + "".join(f"<th>{inline(c)}</th>" for c in head) + "</tr></thead>", "<tbody>"]
    out += ["<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in body]
    out += ["</tbody>", "</table>"]
    return "\n".join(out)


def convert(md):
    lines = md.replace("\r\n", "\n").split("\n")
    out, charts = [], []
    pending_class = ""
    in_section = False
    i = 0

    def take_block(pred):
        nonlocal i
        block = []
        while i < len(lines) and lines[i].strip() and pred(lines[i]):
            block.append(lines[i])
            i += 1
        return block

    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if not s:
            i += 1
            continue

        if m := CLASS_RE.match(s):
            pending_class = m.group(1).replace(".", " ").strip()
            i += 1
            continue

        if m := CHART_RE.match(s):
            name = m.group(1)
            charts.append(name)
            # title="..." question="..." become data-title / data-question (read by the chart script)
            data = "".join(f' data-{k}="{html.escape(v)}"' for k, v in ATTR_RE.findall(m.group(2)))
            out.append(f'<div id="{name}-chart" class="chart story-chart{" " + pending_class if pending_class else ""}"{data}></div>')
            pending_class = ""
            i += 1
            continue

        if m := re.match(r"^(#{1,6})\s+(.*)$", s):
            level = len(m.group(1))
            if level == 2:
                if in_section:
                    out.append("</section>")
                out.append('<section class="analysis">')
                in_section = True
            # # headings get an id so the chapter nav (src/chapters.js) can link to them
            hid = ""
            if level == 1:
                slug = re.sub(r"[^a-z0-9]+", "-", re.sub(r"<[^>]+>|&\w+;", "", m.group(2).lower())).strip("-")
                hid = f' id="{slug}"'
            out.append(f"<h{level}{hid}{cls(pending_class)}>{inline(m.group(2))}</h{level}>")
            pending_class = ""
            i += 1
            continue

        if s.startswith("<"):  # raw html block, until blank line
            out.append("\n".join(take_block(lambda l: True)))
            continue

        if LIST_RE.match(line):
            # list continues through indented lines; a blank line followed by a list line keeps it going
            block = []
            while i < len(lines):
                l = lines[i]
                if not l.strip():
                    nxt = next((x for x in lines[i + 1:] if x.strip()), "")
                    if LIST_RE.match(nxt):
                        i += 1
                        continue
                    break
                if CHART_RE.match(l.strip()) or CLASS_RE.match(l.strip()) or l.strip().startswith("#"):
                    break
                block.append(l)
                i += 1
            top = " ".join(filter(None, ["analysis story-list" if not in_section else "", pending_class]))
            out.append(render_list(block, top))
            pending_class = ""
            continue

        if s.startswith("|"):
            out.append(render_table(take_block(lambda l: l.strip().startswith("|")), pending_class))
            pending_class = ""
            continue

        para = take_block(lambda l: not (LIST_RE.match(l) or CHART_RE.match(l.strip()) or l.strip().startswith(("#", "|", "{"))))
        # a line ending in "\" or two spaces becomes a <br>
        text = ""
        for p in para:
            hard = p.endswith("\\") or p.endswith("  ")
            text += inline(p.strip().rstrip("\\").strip()) + ("<br>\n" if hard else " ")
        # paragraphs outside a ## section get the overview's intro styling by default
        pclass = pending_class or ("" if in_section else "intro")
        out.append(f"<p{cls(pclass)}>{text.strip()}</p>")
        pending_class = ""

    if in_section:
        out.append("</section>")
    return "\n".join(out), charts


def build():
    body, charts = convert(MD.read_text(encoding="utf-8"))
    page = HTML.read_text(encoding="utf-8")

    main_re = re.compile(r'(<main class="story">)(.*?)(</main>)', re.S)
    if not main_re.search(page):
        sys.exit('Could not find <main class="story">...</main> in one-page.html')
    indented = "\n".join(("    " + l) if l.strip() else "" for l in body.split("\n"))
    page = main_re.sub(lambda m: f"{m.group(1)}\n{indented}\n  {m.group(3)}", page, count=1)

    # replace the chart script tags with one per chart used (in order, deduped)
    page = re.sub(r'[ \t]*<script type="module" src="\.\./src/chart_[\w-]+\.js"></script>\n', "", page)
    tags = "".join(f'  <script type="module" src="../src/chart_{c}.js"></script>\n' for c in dict.fromkeys(charts))
    page = page.replace("</body>", tags + "</body>", 1)

    for c in dict.fromkeys(charts):
        if not (ROOT / "src" / f"chart_{c}.js").exists():
            print(f"warning: src/chart_{c}.js does not exist")
    HTML.write_text(page, encoding="utf-8")
    print(f"{time.strftime('%H:%M:%S')}  wrote {HTML.relative_to(ROOT)}  ({len(charts)} charts)")


if __name__ == "__main__":
    build()
    if "--watch" in sys.argv:
        print("watching one-page.md (Ctrl+C to stop)")
        last = MD.stat().st_mtime
        while True:
            time.sleep(0.5)
            if (m := MD.stat().st_mtime) != last:
                last = m
                try:
                    build()
                except Exception as e:  # keep watching through typos
                    print("error:", e)
