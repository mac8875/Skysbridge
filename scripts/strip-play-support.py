"""Remove the professional-reply feature from the packaged Android web assets only.

Never run against the source website. The mobile bundler creates www first. All
changes are fail-closed: a new unhandled reference prevents a test artifact.
"""
from pathlib import Path
import re
import sys

ROOT = Path("www")
LANG = {
    "": ("Create a memorial star for your child and share memories in protected peer spaces.",
        "Within our protected community spaces, professional psychological support",
        "Sky’s Bridge is a memorial and peer community, not a provider of therapy or emergency care.",
        "Find established bereavement resources outside Sky’s Bridge.",
        "Protected spaces", "Test version only. Use fictional data. Posts are stored in a separate test database and are visible to authorized room members and test administrators.",
        "Posted in the test room"),
    "-de": ("Gestalte einen Gedenkstern für dein Kind und teile Erinnerungen in geschützten Räumen.",
        "In unseren geschützten Gemeinschaftsräumen ist jetzt psychologische Begleitung",
        "Sky’s Bridge ist eine Gedenk- und Austauschplattform, kein Therapie- oder Notfalldienst.",
        "Hier findest du etablierte Anlaufstellen außerhalb von Sky’s Bridge.",
        "Geschützte Räume", "Nur Testversion. Verwende fiktive Daten. Beiträge werden in einer getrennten Testdatenbank gespeichert und sind für berechtigte Raummitglieder und Testadministratoren sichtbar.",
        "Im Testraum veröffentlicht"),
    "-es": ("Crea una estrella en memoria de tu hijo y comparte recuerdos en espacios protegidos.",
        "En nuestros espacios comunitarios protegidos ya ofrecemos apoyo psicológico",
        "Sky’s Bridge es una comunidad de recuerdo y apoyo entre familias, no un servicio de terapia ni de urgencias.",
        "Encuentra recursos de duelo de organizaciones externas a Sky’s Bridge.",
        "Espacios protegidos", "Versión de prueba. Usa datos ficticios. Las publicaciones se guardan en una base de datos separada y son visibles para los miembros autorizados y administradores de prueba.",
        "Publicado en la sala de prueba"),
    "-fr": ("Créez une étoile en mémoire de votre enfant et partagez des souvenirs dans des espaces protégés.",
        "Un accompagnement psychologique professionnel de portée limitée",
        "Sky’s Bridge est une communauté de souvenir et de partage, pas un service de thérapie ou d’urgence.",
        "Découvrez des ressources de soutien au deuil auprès d’organisations externes à Sky’s Bridge.",
        "Espaces protégés", "Version de test uniquement. Utilisez des données fictives. Les publications sont stockées dans une base de test séparée et visibles par les membres autorisés et administrateurs de test.",
        "Publié dans l’espace de test"),
    "-pt": ("Crie uma estrela em memória do seu filho e partilhe lembranças em espaços protegidos.",
        "Em nossos espaços comunitários protegidos, já está disponível apoio psicológico",
        "A Sky’s Bridge é uma comunidade de memória e partilha, não um serviço de terapia ou de emergência.",
        "Encontre recursos de apoio no luto de entidades externas à Sky’s Bridge.",
        "Espaços protegidos", "Versão de teste. Use dados fictícios. As publicações são armazenadas numa base de dados separada e visíveis para membros autorizados e administradores de teste.",
        "Publicado na sala de teste"),
}
BAD = re.compile(r"sousan|psychological-support|room-private-replies|sb_room_support|sbSupport|sb-request|sb-reply|sb-inbox|sb-psych|sb-launch|support-launch\.css|sb-support-launched|publish_email_v1", re.I)

def sub(text, regex, replacement="", n=None):
    result, count = re.subn(regex, replacement, text, flags=re.S | re.I)
    if n is not None and count != n:
        raise RuntimeError(f"Expected {n} matches, found {count}: {regex}")
    return result

def check():
    for p in ROOT.rglob("*"):
        if p.is_file() and (BAD.search(p.name) or (
            p.suffix.lower() in {".html", ".js", ".mjs", ".css", ".json", ".xml", ".svg"} and
            BAD.search(p.read_text(encoding="utf-8", errors="replace"))
        )):
            raise RuntimeError(f"Professional reply reference still bundled: {p}")
    for suffix in LANG:
        s = (ROOT / f"index{suffix}.html").read_text()
        for marker in ['id="roomList"', 'id="postForm"', 'id="postBody"', 'id="postList"']:
            assert marker in s, (suffix, marker)
    print("Android package has no professional reply feature; peer forms retained in all five languages.")

if __name__ == "__main__":
    assert ROOT.is_dir()
    if "--check" in sys.argv:
        check()
        sys.exit()
    # Remove the feature pages, supporting code, styles and portraits. The public
    # directory of independent organisations stays as informational material.
    for p in list(ROOT.rglob("*")):
        if p.is_file() and re.search(r"sousan|psychological-support|room-private-replies|support-launch\.css", p.name, re.I):
            p.unlink()
    (ROOT / "sitemap.xml").unlink(missing_ok=True)
    for suffix, (meta, promo, disclaimer, resource, heading, privacy, result) in LANG.items():
        p = ROOT / f"index{suffix}.html"
        s = p.read_text()
        s = sub(s, r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{meta}">', 1)
        s = sub(s, r'<style id="sb-psych-ribbon-style">.*?</style>', n=1)
        s = sub(s, r'<style>\s*#postForm \.sb-reply-preview.*?</style>', n=1)
        s = sub(s, r'<style>#postForm \.sb-room-audience.*?</style>', '<style>#postForm .sb-room-audience{font-size:.96rem;line-height:1.45;margin:.5rem auto;color:#ced6df}#postForm .post-form-footer{justify-content:center}</style>', 1)
        s = sub(s, r'<link rel="stylesheet" href="css/support-launch\.css[^"]*">', n=1)
        s = sub(s, r'<aside id="sb-launch"[^>]*>.*?</aside>\s*<script>\(\(\)=>\{const bar=document\.getElementById\(\'sb-launch\'\).*?</script>', n=1)
        s = sub(s, r'<div class="sb-psych-wrap">.*?</div>', n=2)
        s = sub(s, r'<div id="sb-inbox"[^>]*></div>', n=1)
        s = sub(s, r'<aside class="sb-reply-preview"[^>]*>.*?</aside>', n=1)
        s = sub(s, r'<script src="js/room-private-replies\.js[^"]*"></script>', n=1)
        s = sub(s, r'<dialog id="sb-psych-dialog"[^>]*>.*?</dialog>\s*<script>\(function\(\)\{const links=document\.querySelectorAll\(\'\.sb-psych-ribbon, #sb-launch a\'\).*?</script>', n=1)
        # Preserve the peer-room introduction, remove only the promotional tail.
        s = sub(s, r'<p>' + re.escape(promo) + r'[^<]*</p>', '<p>' + disclaimer + ' ' + resource + '</p>', 1)
        s = sub(s, re.escape(promo) + r'[^<]*</p>', disclaimer + '</p>', 1)
        p.write_text(s)

        p = ROOT / f"professional-help{suffix}.html"
        s = p.read_text()
        s = sub(s, r'<p>' + re.escape(promo) + r'[^<]*</p>', '<p>' + disclaimer + ' ' + resource + '</p>', 1)
        s = sub(s, r'<p><a class="text-link" href="psychological-support[^"]*">.*?</a></p>', n=1)
        p.write_text(s)

        p = ROOT / f"privacy{suffix}.html"
        s = p.read_text()
        s = sub(s, r'<p>[^<]*Sousan[^<]*</p>\s*<h2>[^<]*</h2>\s*<p>[^<]*Sousan[^<]*</p>', f'<h2>{heading}</h2><p>{privacy}</p>', 1)
        p.write_text(s)

        names = ["app.js"] if not suffix else [f"app{suffix}.js"]
        if suffix == "-de":
            names.append("app-de-v41.js")
        for name in names:
            p = ROOT / "js" / name
            s = p.read_text()
            s, count = re.subn(r"(?m)^[ \t]*(?:await )?window\.sbSupport[^;]*;\n?", "", s)
            assert count == 3, (name, count)
            s = sub(s, r"const option = document\.querySelector\('#sb-request'\);\s*if \(option\) option\.checked = false;", n=1)
            s = sub(s, r"const option = document\.querySelector\('#sb-request'\);\s*if \(option\?\.checked && option\.disabled\) return;\s*const requested = Boolean\(option\?\.checked\);", n=1)
            s = sub(s, r"requested \? await db\.rpc\('sb_room_support', \{[^}]*\}\) : await db\.from", "await db.from", 1)
            s = sub(s, r"if \(option\) option\.checked = false;\s*setStatus\(status, [^\n]*\+ \(requested \? [^\n]*?\), \"success\"\);", f'setStatus(status, "{result}", "success");', 1)
            p.write_text(s)

    # The copied build scripts are removed by offline.py, so scan after it.
    print("Professional support stripped from Android assets.")
