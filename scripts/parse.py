#!/usr/bin/env python3
r"""Парсер 200+.txt → data/words.json.

Формат исходника нестабилен:
- категории: `=== КАТЕГОРИЯ: XXX ===` или `=== N. XXX ===`
- строки: с экранированием markdown (`1\.`, `\[`) или без (`201.`, `[`)
- пример к слову — опционален
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "source.txt"
OUT = ROOT / "data" / "words.json"

CATEGORY_RE = re.compile(
    r"^===\s*(?:КАТЕГОРИЯ:\s*)?(?:\d+\.\s*)?(.+?)\s*===\s*$"
)
HEAD_RE = re.compile(
    r"^(?P<n>\d+)\\?\.\s+"
    r"(?P<word>.+?)\s+"
    r"\\?\[(?P<ipa>[^\]]+)\]\s+—\s+"
    r"(?P<trans>.+?)[.?!](?:\s+(?P<rest>.+))?$"
)
EX_RE = re.compile(
    r"^(?P<ex>.+?)\s+\\?\[(?P<ex_ipa>[^\]]+)\]\s+—\s+(?P<ex_trans>.+?)[.?!]?\s*$"
)


def parse_entry(line: str, category: str | None) -> dict | None:
    head = HEAD_RE.match(line)
    if not head:
        return None
    entry = {
        "id": int(head["n"]),
        "category": category or "—",
        "word": head["word"].strip(),
        "ipa": head["ipa"].strip(),
        "translation": head["trans"].strip(),
    }
    rest = (head["rest"] or "").strip()
    if rest:
        ex = EX_RE.match(rest)
        if ex:
            entry["example"] = ex["ex"].strip()
            entry["exampleIpa"] = ex["ex_ipa"].strip()
            entry["exampleTranslation"] = ex["ex_trans"].strip().rstrip(".")
    return entry


def parse():
    entries = []
    current_cat = None
    skipped = []
    for raw in SRC.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line:
            continue
        m = CATEGORY_RE.match(line)
        if m:
            current_cat = m.group(1).strip()
            continue
        if not re.match(r"^\d+\\?\.", line):
            continue
        e = parse_entry(line, current_cat)
        if e is None:
            skipped.append(line[:100])
            continue
        entries.append(e)

    categories, seen = [], set()
    for e in entries:
        if e["category"] not in seen:
            seen.add(e["category"])
            categories.append(e["category"])
    return {"categories": categories, "words": entries}, skipped


def main():
    data, skipped = parse()
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(data, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"parsed: {len(data['words'])} words, {len(data['categories'])} categories")
    if skipped:
        print(f"skipped: {len(skipped)}")
        for s in skipped[:10]:
            print(" ·", s)


if __name__ == "__main__":
    sys.exit(main())
