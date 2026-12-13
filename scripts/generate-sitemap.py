#!/usr/bin/env python3
"""Regenerate sitemap.xml from scripts/localized-pages.json with reciprocal hreflang alternates.

Existing <lastmod> values are preserved; new URLs get the date passed with --date (default today).
"""
import argparse
import json
import re
from datetime import date
from pathlib import Path

root = Path(__file__).resolve().parent.parent
config = json.loads((root / "scripts/localized-pages.json").read_text(encoding="utf-8"))
base = config["base"]

def url(page):
    return base if page == "index.html" else base + page

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", default=date.today().isoformat())
    args = parser.parse_args()
    sitemap = root / "sitemap.xml"
    old = sitemap.read_text(encoding="utf-8") if sitemap.exists() else ""
    lastmod = dict(re.findall(r"<loc>([^<]+)</loc>\s*<lastmod>([^<]+)</lastmod>", old))
    out = ["<?xml version='1.0' encoding='UTF-8'?>",
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    order = ["en", "de", "es", "fr", "pt"]
    for cluster in config["clusters"].values():
        for lang in order:
            loc = url(cluster[lang])
            out.append("  <url>")
            out.append(f"    <loc>{loc}</loc>")
            out.append(f"    <lastmod>{lastmod.get(loc, args.date)}</lastmod>")
            for alt in order:
                out.append(f'    <xhtml:link rel="alternate" hreflang="{alt}" href="{url(cluster[alt])}" />')
            out.append(f'    <xhtml:link rel="alternate" hreflang="x-default" href="{url(cluster[config["xDefault"]])}" />')
            out.append("  </url>")
    out.append("</urlset>")
    sitemap.write_text("\n".join(out) + "\n", encoding="utf-8")
    print(f"Wrote {sum(len(c) for c in config['clusters'].values())} URLs to sitemap.xml")

if __name__ == "__main__":
    main()
