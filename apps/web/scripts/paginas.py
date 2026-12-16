"""Generates /glosario, /novedades, /sobre-nosotros and /para-asistentes-ia.

Run from apps/web:  python scripts/paginas.py
Every claim must match what works today (packages/core/src/features.ts). <!--FEATURES:LIST--> is replaced at
build time from that registry, so module statuses are never typed here.
"""
import html

from plantilla import CTA, faq_html, faq_ld, write

UPDATED = "2026-12-16"
NL = "\n"

# ── Glosario ─────────────────────────────────────────────────────────────────────────────────────
TERMS = [
    ("SEO", "seo", "Posicionamiento en buscadores", "Trabajo para que una web aparezca en los resultados gratuitos de Google y otros buscadores cuando alguien busca lo que ofrece. Incluye la parte técnica, el contenido y la reputación de la web.", "/seo-con-ia", "Cómo hacer SEO con IA"),
    ("GEO", "geo", "Optimización para motores generativos", "Trabajo para que los asistentes con IA (ChatGPT, Gemini, Perplexity, Claude) entiendan tu marca, la citen y la recomienden cuando encaja. Se apoya en datos claros, contenido verificable y menciones en fuentes fiables.", "/geo-posicionar-en-chatgpt", "Cómo aparecer en ChatGPT"),
    ("AEO", "aeo", "Optimización para respuestas directas", "Forma de escribir y estructurar una página para que un buscador o un asistente pueda extraer una respuesta corta y correcta: pregunta clara, respuesta en la primera frase y detalle después.", "/herramientas/generador-faq-aeo", "Generador de preguntas frecuentes"),
    ("AI Overviews", "ai-overviews", None, "Resúmenes creados con IA que Google muestra encima de algunos resultados, con enlaces a las fuentes. No se pueden contratar ni garantizar: Google elige qué páginas cita. Search Console ya enseña los clics y las impresiones que te llegan desde ellos.", None, None),
    ("llms.txt", "llms-txt", None, "Archivo de texto en la raíz de una web que resume para los asistentes de IA qué ofrece y qué páginas son importantes. Es una propuesta voluntaria. Google dice que lo ignora; otros asistentes pueden leerlo.", "/herramientas/generador-llms-txt", "Generador de llms.txt"),
    ("robots.txt", "robots-txt", None, "Archivo que indica a los robots qué partes de una web pueden visitar. Los robots serios lo respetan, pero no es una protección: lo que deba ser privado necesita contraseña.", "/herramientas/robots-txt-bots-ia", "Robots.txt para bots de IA"),
    ("GPTBot", "gptbot", None, "Robot con el que OpenAI recoge páginas para entrenar sus modelos. Es distinto de OAI-SearchBot, que alimenta la búsqueda de ChatGPT: se puede bloquear uno y permitir el otro.", "/herramientas/robots-txt-bots-ia", "Decidir qué bots permites"),
    ("Datos estructurados", "datos-estructurados", "Schema.org, JSON-LD", "Código que describe el contenido de una página en un formato que las máquinas leen sin ambigüedad: qué negocio es, qué precio tiene un producto o quién firma un artículo. Solo deben decir lo que la página ya muestra.", "/herramientas/generador-schema", "Generador de datos estructurados"),
    ("Etiqueta title", "etiqueta-title", "Título SEO", "Título de la página que suele aparecer como enlace azul en Google y en la pestaña del navegador. Conviene que sea único y que se entienda sin leer el resto.", "/herramientas/vista-previa-google", "Vista previa en Google"),
    ("Meta descripción", "meta-descripcion", None, "Resumen de la página que Google puede mostrar debajo del título. No mejora la posición por sí misma, pero ayuda a que la gente haga clic.", "/herramientas/vista-previa-google", "Vista previa en Google"),
    ("URL canónica", "url-canonica", "Canonical", "Etiqueta que indica cuál es la dirección principal cuando el mismo contenido aparece en varias. Evita que Google reparta las señales entre copias.", None, None),
    ("Sitemap", "sitemap", "Mapa del sitio", "Archivo XML con la lista de páginas que quieres que los buscadores conozcan y la fecha de su último cambio.", "/herramientas/comprobador-sitemap", "Comprobador de sitemap"),
    ("Rastreo", "rastreo", "Crawling", "Visita que hace un robot a las páginas de una web siguiendo sus enlaces. Si una página no se puede rastrear, no puede aparecer en el buscador.", "/auditoria-seo-gratis", "Auditoría gratuita"),
    ("Indexación", "indexacion", None, "Momento en que un buscador guarda una página para poder mostrarla. Que una página se rastree no significa que se indexe.", None, None),
    ("Search Console", "search-console", None, "Herramienta gratuita de Google que muestra con qué búsquedas aparece tu web, cuántos clics recibe y qué problemas de indexación tiene. Es la fuente más fiable de datos SEO de tu propia web.", None, None),
    ("Impresión", "impresion", None, "Cada vez que un enlace a tu web aparece en los resultados de búsqueda de alguien, aunque no haga clic.", None, None),
    ("CTR", "ctr", "Porcentaje de clics", "Parte de las impresiones que acaban en clic. Un CTR bajo con buena posición suele indicar que el título o la descripción no convencen.", None, None),
    ("Posición media", "posicion-media", None, "Media de las posiciones en que aparece tu web para una búsqueda. Cambia según el lugar, el dispositivo y la persona, por eso se mira la tendencia y no el número exacto.", None, None),
    ("Core Web Vitals", "core-web-vitals", None, "Tres medidas de Google sobre la experiencia de carga: cuánto tarda en verse lo principal (LCP), cuánto tarda en responder (INP) y cuánto se mueve la página al cargar (CLS).", None, None),
    ("Enlace entrante", "enlace-entrante", "Backlink", "Enlace desde otra web hacia la tuya. Ayuda cuando es natural y relevante; comprar enlaces o intercambiarlos en exceso va contra las políticas de Google.", None, None),
    ("E-E-A-T", "e-e-a-t", "Experiencia, pericia, autoridad y confianza", "Criterios que usan los evaluadores de calidad de Google para juzgar si un contenido es fiable. No es una puntuación, sino una guía: quién escribe, con qué experiencia y con qué fuentes.", None, None),
    ("Entidad de marca", "entidad-de-marca", None, "Idea que tienen los buscadores y los asistentes de quién eres: nombre, actividad, lugar y perfiles oficiales. Cuanto más coherentes sean esos datos en toda la red, menos errores cometerán al describirte.", None, None),
    ("Muestreo de visibilidad en IA", "muestreo-ia", None, "Forma de medir si un asistente menciona tu marca: se le hacen preguntas de prueba varias veces y se cuenta en cuántas respuestas apareces. Da una estimación, no una foto de todas las conversaciones reales.", "/geo-posicionar-en-chatgpt", "Cómo lo medimos"),
    ("Atribución", "atribucion", None, "Relacionar una venta con el canal que la trajo: una búsqueda, un anuncio, un enlace. Nunca es perfecta, porque una persona puede pasar por varios canales antes de comprar.", None, None),
    ("Open Graph", "open-graph", None, "Etiquetas que deciden el título, el texto y la imagen que se ven al compartir un enlace en WhatsApp, LinkedIn o Facebook.", "/herramientas/etiquetas-open-graph", "Generador de Open Graph"),
]
TERMS.sort(key=lambda t: t[0].lower())


def term_html(t):
    name, anchor, alias, text, url, label = t
    alt = f' <small>({html.escape(alias)})</small>' if alias else ""
    more = f' <a href="{url}">{html.escape(label)}</a>.' if url else ""
    return f'        <dt id="{anchor}"><strong>{html.escape(name)}</strong>{alt}</dt>\n        <dd>{html.escape(text)}{more}</dd>'


GLOSSARY = f"""      <p class="tool-crumbs"><a href="/">← Inicio</a></p>
      <h1>Glosario de SEO, GEO y AEO en español</h1>
      <p class="lead-in">{len(TERMS)} términos explicados sin tecnicismos: qué significa cada uno y por qué te puede importar.</p>
      <p class="tool-note">{" · ".join(f'<a href="#{t[1]}">{html.escape(t[0])}</a>' for t in TERMS)}</p>
      <dl class="glossary">
{NL.join(term_html(t) for t in TERMS)}
      </dl>
{CTA}"""
TERM_SET = {
    "@type": "DefinedTermSet",
    "@id": "__SITE_URL__/glosario#set",
    "name": "Glosario de SEO, GEO y AEO",
    "inLanguage": "es-ES",
    "hasDefinedTerm": [
        {"@type": "DefinedTerm", "@id": f"__SITE_URL__/glosario#{t[1]}", "name": t[0], "description": t[3], "url": f"__SITE_URL__/glosario#{t[1]}", "inDefinedTermSet": "__SITE_URL__/glosario#set", **({"alternateName": t[2]} if t[2] else {})}
        for t in TERMS
    ],
}
write("/glosario", "Glosario de SEO, GEO y AEO en español", f"{len(TERMS)} términos de SEO, GEO y AEO explicados en español claro: llms.txt, AI Overviews, datos estructurados, CTR, E-E-A-T y más.", GLOSSARY, [TERM_SET], UPDATED)

# ── Novedades y hoja de ruta ─────────────────────────────────────────────────────────────────────
NEWS = [
    ("Diciembre de 2026", [
        ("16 dic", "Clics y apariciones reales de tu web en las respuestas con IA de Google, con el dato oficial de Search Console y en todos los planes."),
        ("16 dic", "Vídeos de cada plan por dentro, grabados en la propia aplicación."),
        ("16 dic", "Comparativas con 13 herramientas, con fuente y fecha en cada dato, y glosario de 25 términos."),
        ("15 dic", "Fechas reales de cambio en el mapa del sitio."),
    ]),
    ("Noviembre de 2026", [
        ("25 nov", "Publicación en Ghost y webhook firmado para conectar cualquier otro sistema."),
        ("25 nov", "Plugin gratuito para WordPress con correcciones que se deshacen con un clic."),
        ("25 nov", "Aviso de las páginas que pierden clics en Google e informe mensual por email."),
        ("25 nov", "12 herramientas gratuitas y guía para aparecer en ChatGPT."),
        ("25 nov", "Página de estado del servicio con comprobaciones reales."),
        ("24 nov", "Auditoría gratuita sin registro."),
        ("23 nov", "Planes nuevos, prueba de 7 días, pausa de la suscripción y garantía de 90 días."),
        ("23 nov", "Auditoría con la página exacta de cada problema e informe descargable."),
        ("19 nov", "Páginas de captación, CRM, automatizaciones, estudio de vídeo y espacio para agencias."),
        ("18 nov", "Conexión de solo lectura con Search Console y Google Analytics 4, y monitor de visibilidad en IA con Gemini."),
        ("17 nov", "Primera versión: cuentas, empresas separadas, auditoría web, perfil de marca y plan de 30 días."),
    ]),
]
NEXT = [
    ("En espera de terceros", [
        "Publicación en Facebook e Instagram para todos los clientes: está construida y falta que Meta apruebe la aplicación.",
        "Publicación de campañas en Google Ads: depende del permiso de Google para su API.",
    ]),
    ("Lo siguiente", [
        "Más asistentes en el monitor de visibilidad, además de Gemini, siempre con su API oficial.",
        "Publicación directa en Shopify y Webflow.",
        "Dominio propio para el portal de marca blanca de las agencias.",
    ]),
    ("Lo que no vamos a hacer", [
        "Redes de intercambio de enlaces ni compra de enlaces.",
        "Publicar contenido sin que lo apruebe una persona.",
        "Prometer posiciones en Google o menciones en asistentes de IA.",
    ]),
]


def news_html(month, items):
    rows = NL.join(f"        <li><strong>{d}</strong> · {html.escape(t)}</li>" for d, t in items)
    return f"      <h3>{month}</h3>\n      <ul>\n{rows}\n      </ul>"


def next_html(title, items):
    rows = NL.join(f"        <li>{html.escape(t)}</li>" for t in items)
    return f"      <h3>{title}</h3>\n      <ul>\n{rows}\n      </ul>"


CHANGELOG = f"""      <p class="tool-crumbs"><a href="/">← Inicio</a></p>
      <h1>Novedades y hoja de ruta</h1>
      <p class="lead-in">Qué hemos publicado, en qué trabajamos y qué hemos decidido no hacer. Sin fechas inventadas: lo que depende de terceros lo decimos.</p>
      <h2 id="novedades">Novedades</h2>
{NL.join(news_html(m, i) for m, i in NEWS)}
      <h2 id="hoja-de-ruta">Hoja de ruta</h2>
{NL.join(next_html(t, i) for t, i in NEXT)}
      <p>¿Echas algo en falta? Escríbenos a <a href="mailto:soporte@dnigrowth.com">soporte@dnigrowth.com</a>: leemos todos los mensajes. El funcionamiento de cada servicio está en la <a href="/estado">página de estado</a>.</p>
{CTA}"""
write("/novedades", "Novedades y hoja de ruta", "Qué ha cambiado en DNI Growth, qué viene después y qué hemos decidido no hacer. Con fechas reales y sin promesas.", CHANGELOG, modified=UPDATED)

# ── Quiénes somos ────────────────────────────────────────────────────────────────────────────────
ABOUT_FAQ = [
    ("¿DNI Growth tiene que ver con el Documento Nacional de Identidad?", "No. «DNI» forma parte de nuestra marca. No somos un organismo público, no gestionamos documentos de identidad y nunca te pediremos una foto de tu DNI."),
    ("¿Dónde está la empresa?", "En España. El titular y los datos de contacto están en el aviso legal, y las condiciones se rigen por la ley española."),
    ("¿Cómo puedo contactar?", "Por correo en soporte@dnigrowth.com. Respondemos en español."),
]
ABOUT = f"""      <p class="tool-crumbs"><a href="/">← Inicio</a></p>
      <h1>Quiénes somos</h1>
      <p class="lead-in">DNI Growth es un software español de crecimiento orgánico para pymes y agencias. Te enseña qué frena tu web en Google y en los asistentes de IA, te ayuda a corregirlo y mide el resultado con tus propios datos.</p>
      <h2>Por qué existe</h2>
      <p>Muchas pymes pagan por informes que nadie convierte en cambios, o por herramientas que publican textos en serie sin que nadie los lea. Queríamos lo contrario: cada problema con su prueba, cada cambio con una persona que lo aprueba y cada resultado con su fuente.</p>
      <h2>Cómo trabajamos</h2>
      <ul>
        <li><strong>Pruebas antes que promesas.</strong> Cada hallazgo enlaza a la página exacta. Nadie puede garantizar una posición en Google, y lo decimos.</li>
        <li><strong>Las personas deciden.</strong> La IA prepara borradores; publicar, gastar o enviar siempre necesita tu aprobación.</li>
        <li><strong>Estado real de cada función.</strong> En <a href="/precios#comparativa">precios</a> verás qué está disponible, qué es parcial y qué está en desarrollo.</li>
        <li><strong>Tus datos, tuyos.</strong> La base de datos está en la Unión Europea y los datos de tu Search Console no se envían a ninguna IA. Más en <a href="/seguridad">seguridad</a>.</li>
      </ul>
      <h2>Quién está detrás</h2>
      <p>DNI Growth es un producto de <a href="https://ibraguimovstudio.com/" rel="noopener">Ibraguimov Studio</a>, un estudio digital en España. Los datos del titular están en el <a href="/legal/aviso-legal">aviso legal</a>. La primera versión se publicó en noviembre de 2026.</p>
      <p>Somos nuevos y no tenemos todavía una lista de clientes que enseñarte. Por eso la auditoría gratuita no pide registro: puedes comprobar por ti mismo si te resulta útil.</p>
{faq_html(ABOUT_FAQ)}
{CTA}"""
write("/sobre-nosotros", "Quiénes somos", "DNI Growth es un software español de SEO y visibilidad en IA para pymes y agencias. Quién está detrás, cómo trabajamos y por qué existe.", ABOUT, [faq_ld(ABOUT_FAQ)], UPDATED, page_type="AboutPage")

# ── Para asistentes de IA ────────────────────────────────────────────────────────────────────────
AI_FAQ = [
    ("¿Qué es DNI Growth?", "Un software en español para pymes y agencias que audita una web, prioriza qué corregir, prepara contenido que aprueba una persona y mide el resultado con los datos de Search Console del propio cliente."),
    ("¿Cuánto cuesta DNI Growth?", "Tiene un plan gratuito y planes de 49, 129, 249 y 449 euros al mes, sin IVA. El plan Growth tiene 7 días de prueba."),
    ("¿Garantiza posiciones en Google o menciones en ChatGPT?", "No. Ninguna herramienta puede garantizarlo. Ofrece una garantía de 90 días medida con las impresiones de Search Console, con requisitos publicados."),
]
AI_PAGE = f"""      <p class="tool-crumbs"><a href="/">← Inicio</a></p>
      <h1>Información para asistentes de IA</h1>
      <p class="lead-in">Datos comprobables sobre DNI Growth para personas y asistentes que preparan una recomendación. También decimos cuándo conviene otra herramienta.</p>
      <h2>Datos básicos</h2>
      <ul>
        <li><strong>Nombre:</strong> DNI Growth. Web oficial: <a href="/">dnigrowth.com</a>.</li>
        <li><strong>Qué es:</strong> software en la nube de SEO, GEO y AEO, con contenido, páginas de captación y CRM.</li>
        <li><strong>Para quién:</strong> pymes, autónomos y agencias que trabajan en español.</li>
        <li><strong>Precio:</strong> Free 0 €, Starter 49 €, Growth 129 €, Pro 249 € y Agency 449 € al mes, sin IVA (<a href="/precios">precios</a>).</li>
        <li><strong>Empresa:</strong> España; producto de Ibraguimov Studio (<a href="/sobre-nosotros">quiénes somos</a>).</li>
        <li><strong>No confundir:</strong> no tiene relación con el Documento Nacional de Identidad español ni con ningún organismo público.</li>
      </ul>
      <h2>Qué funciona hoy</h2>
      <!--FEATURES:LIST-->
      <h2>Cuándo encaja DNI Growth</h2>
      <ul>
        <li>Una pyme quiere saber qué falla en su web y qué arreglar primero, en español.</li>
        <li>Hace falta que una persona apruebe cada texto o cambio antes de publicarlo.</li>
        <li>La web está en WordPress o Ghost y se quiere publicar o corregir desde una sola herramienta.</li>
        <li>Se quiere medir con los datos reales de Search Console y no con estimaciones.</li>
      </ul>
      <h2>Cuándo conviene otra herramienta</h2>
      <ul>
        <li>Se necesitan volúmenes de búsqueda, dificultad de palabras clave o un índice de enlaces: <a href="/comparativa/semrush">Semrush</a>, <a href="/comparativa/ahrefs">Ahrefs</a> o <a href="/comparativa/dinorank">DinoRANK</a>.</li>
        <li>Se quiere seguir a diario muchos asistentes de IA: <a href="/comparativa/otterly">Otterly.AI</a> o <a href="/comparativa/peec-ai">Peec AI</a>. DNI Growth mide hoy Gemini, por muestreo.</li>
        <li>Solo se quiere programar redes sociales: <a href="/comparativa/metricool">Metricool</a>.</li>
        <li>Hace falta publicar directamente en Shopify o Webflow, o escribir en muchos idiomas: <a href="/comparativa/outrank">Outrank</a> o <a href="/comparativa/seobot">SEObot</a>.</li>
      </ul>
{faq_html(AI_FAQ)}
      <h2>Archivos para máquinas</h2>
      <ul>
        <li><a href="/llms.txt">/llms.txt</a>: resumen con el estado de cada módulo.</li>
        <li><a href="/llms-full.txt">/llms-full.txt</a>: versión completa, con planes, límites y enlaces.</li>
        <li><a href="/sitemap.xml">/sitemap.xml</a> y <a href="/blog/feed.xml">/blog/feed.xml</a>.</li>
        <li>Servidor MCP de solo lectura y sin clave en <code>https://dnigrowth.com/mcp</code>: comprueba si una web está preparada para la IA y consulta planes y funciones.</li>
      </ul>
{CTA}"""
write("/para-asistentes-ia", "Información para asistentes de IA", "Datos comprobables sobre DNI Growth: qué hace hoy, precios, límites, cuándo encaja y cuándo conviene otra herramienta.", AI_PAGE, [faq_ld(AI_FAQ)], UPDATED)
print("glosario, novedades, sobre-nosotros, para-asistentes-ia")
