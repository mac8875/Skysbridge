"""Publish the signed beta on the web host. Never include a signing key."""
from pathlib import Path
import hashlib

parts = sorted(Path('mobile-assets/android-beta').glob('part-*'))
apk = b''.join(part.read_bytes() for part in parts)
if hashlib.sha256(apk).hexdigest() != '340f8a2ae1b519cca2593c52d81b34723f776d17e6acc60fac357c847bb3ddfd':
    raise ValueError('Android beta checksum mismatch')
target = Path('Skysbridge-1232.apk')
target.write_bytes(apk)
for part in parts:
    part.unlink()

old = 'https://github.com/mac8875/Skysbridge/releases/latest/download/skysbridge-android.apk'
for page in [*Path('.').glob('*.html'), *Path('js').glob('*.js')]:
    html = page.read_text(encoding='utf-8')
    if old in html:
        page.write_text(html.replace(old, '/' + target.name), encoding='utf-8')
