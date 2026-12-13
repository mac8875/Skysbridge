#!/usr/bin/env python3
"""Idempotently add FR/PT hreflang alternates and language-selector links to the EN/DE/ES pages.

Source of truth: scripts/localized-pages.json. Only touches the hreflang block and the
[data-language-link] selector; page copy is never changed.
"""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
config = json.loads((root / "scripts/localized-pages.json").read_text(encoding="utf-8"))
base, names = config["base"], config["names"]
NEW = ["fr", "pt"]

def patch(page, cluster):
    path = root / page
    if not path.exists():
        return False
    html = original = path.read_text(encoding="utf-8")
    # hreflang: insert after the es alternate, keeping its exact formatting/indentation.
    m = re.search(r'([ \t]*)(<link rel="alternate" hreflang="es" href="[^"]*"\s*/?>)', html)
    if m and 'hreflang="fr"' not in html:
        indent, tag = m.group(1), m.group(2)
        sep = "\n" if html[m.start():].startswith(indent) and (m.start() == 0 or html[m.start() - 1] == "\n") else ""
        extra = "".join(
            (("\n" + indent) if sep else "\n") + re.sub(r'hreflang="es" href="[^"]*"', f'hreflang="{lang}" href="{base}{cluster[lang]}"', tag)
            for lang in NEW
        )
        html = html[:m.end()] + extra + html[m.end():]
    # Language selector: insert after the ES link.
    m = re.search(r'([ \t]*)(<a href="[^"]*" data-language-link="es"[^>]*>ES</a>)', html)
    if m and 'data-language-link="fr"' not in html:
        indent, tag = m.group(1), m.group(2)
        extra = ""
        for lang in NEW:
            link = (f'<a href="{cluster[lang]}" data-language-link="{lang}" translate="no" class="notranslate" '
                    f'lang="{lang}" aria-label="{names[lang]}" title="{names[lang]}">{lang.upper()}</a>')
            extra += "\n" + indent + link
        html = html[:m.end()] + extra + html[m.end():]
    if html != original:
        path.write_text(html, encoding="utf-8")
        return True
    return False

changed = []
for cluster in config["clusters"].values():
    for lang in ("en", "de", "es"):
        if patch(cluster[lang], cluster):
            changed.append(cluster[lang])
print("Updated:", ", ".join(changed) or "nothing")
