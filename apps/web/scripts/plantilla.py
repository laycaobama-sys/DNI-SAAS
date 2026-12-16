"""Shared shell of the generated static pages (comparativas.py and paginas.py)."""
import html
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
ORG = {"@type": "Organization", "@id": "__SITE_URL__/#org", "name": "DNI Growth", "url": "__SITE_URL__/"}
SITE = {"@type": "WebSite", "@id": "__SITE_URL__/#web", "name": "DNI Growth", "url": "__SITE_URL__/"}
FOOT = [
    ("/", "Inicio"),
    ("/precios", "Precios"),
    ("/herramientas", "Herramientas gratuitas"),
    ("/comparativas", "Comparativas"),
    ("/glosario", "Glosario"),
    ("/blog", "Blog"),
    ("/novedades", "Novedades"),
    ("/sobre-nosotros", "Quiénes somos"),
    ("/seguridad", "Seguridad"),
    ("/legal/privacidad", "Privacidad"),
]
CTA = """      <aside class="tool-cta">
        <h2>Compruébalo con tu propia web</h2>
        <p>La auditoría gratuita revisa hasta 5 páginas públicas en un par de minutos. Sin tarjeta y sin registro.</p>
        <p><a class="btn btn-accent" href="/#auditar">Auditar mi web gratis</a> <a class="btn" href="/precios">Ver planes</a></p>
      </aside>"""


def faq_html(faq):
    items = "\n".join(f"        <details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>" for q, a in faq)
    return f'      <h2>Preguntas frecuentes</h2>\n      <div class="tool-faq">\n{items}\n      </div>'


def faq_ld(faq):
    return {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}


def write(path, title, desc, body, graph=(), modified=None, crumbs=(), page_type="WebPage"):
    full = f"{title} · DNI Growth"
    assert len(full) <= 65, (path, len(full), full)
    assert 70 <= len(desc) <= 160, (path, len(desc), desc)
    url = f"__SITE_URL__{path}"
    trail = [("Inicio", "__SITE_URL__/"), *crumbs, (title, url)]
    page = {"@type": page_type, "@id": f"{url}#webpage", "url": url, "name": title, "description": desc, "inLanguage": "es-ES", "isPartOf": SITE, "publisher": ORG}
    if modified:
        page["dateModified"] = modified
    crumb = {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(trail)]}
    ld = json.dumps({"@context": "https://schema.org", "@graph": [page, crumb, *graph]}, ensure_ascii=False).replace("<", "\\u003c")
    current = ' aria-current="page"'
    foot = "\n".join(f'      <a href="{u}"{current if u == path else ""}>{t}</a>' for u, t in FOOT)
    out = f"""<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{html.escape(full)}</title>
    <meta name="description" content="{html.escape(desc)}" />
    <link rel="canonical" href="{url}" />
    <meta name="theme-color" content="#0b0b0c" />
    <link rel="icon" href="/favicon.ico" sizes="48x48" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/icon-192.png" type="image/png" sizes="192x192" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <link rel="stylesheet" href="/src/landing/landing.css" />
    <link rel="stylesheet" href="/src/landing/legal.css" />
    <link rel="stylesheet" href="/src/landing/tools.css" />
    <script type="application/ld+json">{ld}</script>
  </head>
  <body>
    <a class="skip" href="#main">Saltar al contenido</a>
    <header class="nav is-solid"><a class="brand" href="/" aria-label="DNI Growth, inicio"><span class="brand-mark" aria-hidden="true">DNI</span><span class="brand-word">Growth</span></a><a class="btn" href="/#auditar">Auditar mi web gratis</a></header>
    <main id="main" class="legal tools">
{body}
    </main>
    <nav class="legal-foot" aria-label="Más páginas">
{foot}
    </nav>
  </body>
</html>
"""
    file = ROOT / f"{path.strip('/')}.html"
    file.parent.mkdir(exist_ok=True)
    file.write_text(out, encoding="utf-8", newline="\n")
