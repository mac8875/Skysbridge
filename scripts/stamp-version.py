#!/usr/bin/env python3
"""Stamp the actual source revision and installed binary version at build time."""
import argparse
import os
import re
import subprocess
from pathlib import Path
from datetime import datetime, timezone

def stamp(root, platform, revision, build=None, build_date=None):
    build_date = build_date or datetime.now(timezone.utc).date()
    if not re.fullmatch(r"[0-9a-f]{7,40}", revision):
        raise ValueError("A valid source revision is required")
    if platform != "web" and (not build or not re.fullmatch(r"[1-9][0-9]*", build)):
        raise ValueError("Native builds require their real numeric build number")
    labels = {
        "de": ("Web-Version", "App-Version", "Stand"),
        "en": ("Web version", "App version", "Updated"),
        "es": ("Versión web", "Versión de la app", "Actualización"),
        "fr": ("Version web", "Version de l’app", "Mise à jour"),
        "pt": ("Versão web", "Versão do app", "Atualização"),
    }
    version_re = re.compile(r'<p\b[^>]*class=["\'][^"\']*\bsite-version\b[^"\']*["\'][^>]*>.*?</p>', re.I | re.S)
    count = 0
    for page in sorted(root.glob("*.html")):
        if page.name in {"candle-preview.html", "starfield-demo.html", "memorial-card-preview.html", "sky-card-preview.html"}:
            continue
        html = page.read_text(encoding="utf-8")
        match = re.search(r'<html\b[^>]*\blang=["\']([a-z]{2})', html, re.I)
        lang = match.group(1).lower() if match else "en"
        web_label, app_label, date_label = labels.get(lang, labels["en"])
        if lang == "de":
            date_text = build_date.strftime("%d.%m.%Y")
        elif lang in ("es", "fr", "pt"):
            date_text = build_date.strftime("%d/%m/%Y")
        else:
            date_text = f"{build_date.strftime('%b')} {build_date.day}, {build_date.year}"
        colon = "\u00a0: " if lang == "fr" else ": "
        label = f"{date_label}{colon}{date_text}"
        build_meta = f' data-app-version="1.0.{build}"' if platform != "web" else ""
        markup = f'<p class="site-version" data-source-revision="{revision}"{build_meta} data-build-date="{build_date.isoformat()}" style="font-size:0.75rem;line-height:1.5;margin:0.5rem auto;text-align:center">{label}</p>'
        if version_re.search(html):
            html = version_re.sub(lambda _: markup, html)
        elif re.search(r"</footer>", html, re.I):
            html = re.sub(r"</footer>", lambda _: markup + "\n</footer>", html, count=1, flags=re.I)
        elif re.search(r"</body>", html, re.I):
            html = re.sub(r"</body>", lambda _: markup + "\n</body>", html, count=1, flags=re.I)
        else:
            continue
        if html.count('class="site-version"') != 1 or "1.0.12</p>" in html:
            raise RuntimeError(f"Invalid version stamp: {page}")
        # Web language switches must not reopen HTML cached before a deployment.
        # Keep canonical/hreflang URLs and native navigation unchanged.
        if platform == "web":
            def fresh_language_link(match):
                tag = match.group(0)
                if not re.search(r'\bdata-language-link=["\'][a-z]{2}["\']', tag, re.I):
                    return tag
                return re.sub(
                    r'\bhref=(["\'])([a-z0-9-]+\.html)(?:\?sbv=[0-9a-f]+)?(\#[^"\']*)?\1',
                    lambda m: f'{m.group(0).split("=")[0]}={m.group(1)}{m.group(2)}?sbv={revision[:12]}{m.group(3) or ""}{m.group(1)}',
                    tag, count=1, flags=re.I)
            html = re.sub(r'<a\b[^>]*>', fresh_language_link, html, flags=re.I)
            # Use a revision-specific URL for the country selector as well.
            html = re.sub(r'(js/professional-help-country\.js\?v=)[^"\']+', lambda m: m.group(1) + revision[:12], html)
        page.write_text(html, encoding="utf-8")
        count += 1
    if count == 0:
        raise RuntimeError("No pages stamped")
    print(f"Stamped {count} pages: {platform}, revision {revision[:12]}, build {build or 'web'}")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--platform", choices=["web", "android", "ios"], required=True)
    parser.add_argument("--revision")
    parser.add_argument("--build")
    args = parser.parse_args()
    revision = args.revision or os.environ.get("COMMIT_REF") or os.environ.get("GITHUB_SHA") or subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    stamp(args.root, args.platform, revision, args.build)

if __name__ == "__main__":
    main()
