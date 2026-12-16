"""Generates /comparativas and /comparativa/{slug}.

Run from apps/web:  python scripts/comparativas.py
Rules: only facts published by each company on its own pages, with the date checked and the source URL in
every row; respectful tone; say where the other product is ahead. Re-check a page before changing its date.
"""
import html

from plantilla import CTA, faq_html, faq_ld, write

DEC = ("16 de diciembre de 2026", "2026-12-16")
GOOGLE_SPAM = "https://developers.google.com/search/docs/essentials/spam-policies#link-spam"

# What DNI Growth does today, once per topic (must match packages/core/src/pricing.ts and features.ts).
OURS = {
    "Para qué sirve": "Auditar la web con evidencia por URL, corregirla, preparar contenido que aprueba una persona, captar contactos y medir con tus datos de Google.",
    "Precio": 'Free 0 €, Starter 49 €, Growth 129 €, Pro 249 € y Agency 449 € al mes, sin IVA (<a href="/precios">precios</a>).',
    "Prueba": "Plan Free sin tarjeta y 7 días de prueba de Growth (con tarjeta, sin cobro hasta el día 8).",
    "Webs o proyectos": "1 en Free, Starter y Growth; 3 en Pro; 15 en Agency.",
    "Usuarios": "1 en Free y Starter, 3 en Growth, 10 en Pro e ilimitados en Agency.",
    "Visibilidad en asistentes de IA": "Gemini por muestreo, de 10 a 100 preguntas según el plan. ChatGPT, Claude y Perplexity, cuando estén conectados.",
    "Palabras clave": "Sin base de datos propia de volúmenes ni seguimiento diario de posiciones: usamos las consultas reales de tu Search Console, en solo lectura.",
    "Contenido con IA": "8 borradores al mes en Starter, 30 en Growth, 60 en Pro y 30 por web en Agency. Nada se publica sin que lo apruebe una persona.",
    "Publicación en tu web": "WordPress, Ghost y un webhook firmado para otros sistemas. La conexión directa con Shopify y Webflow está en desarrollo.",
    "Enlaces": f'No usamos redes de intercambio de enlaces. Google considera los intercambios excesivos una forma de spam (<a href="{GOOGLE_SPAM}" rel="noopener noreferrer" target="_blank">políticas de Google</a>).',
    "Idiomas": "Interfaz, soporte y contenido pensados para el mercado en español.",
    "Marca blanca": "Informes con tu marca en Pro y marca blanca en Agency, con organizaciones separadas por cliente. El dominio propio está en desarrollo.",
    "Redes sociales": "Publicación programada en Facebook e Instagram, pendiente de que Meta apruebe la app para todos los clientes.",
    "SEO": "Auditoría técnica con evidencia por URL, desde el plan Free.",
}

# hub = entry price on the index page; a row may carry a third value when DNI Growth's side is specific.
TOOLS = [
    dict(slug="semrush", name="Semrush", cat="Suite SEO", hub="Desde 134 €/mes", url="https://www.semrush.com/pricing/",
         lead="Semrush es una suite de marketing muy amplia, con datos propios de palabras clave y competidores. DNI Growth es más pequeño y más barato, y se centra en que arregles tu web paso a paso, en español.",
         rows=[("Precio", "SEO 134 €, Starter 190 €, Pro+ 286 € y Advanced 526 € al mes con pago mensual; más baratos con pago anual. También hay un plan Free."),
               ("Prueba", "7 días gratis."),
               ("Webs o proyectos", "5 webs en SEO y Starter, 15 en Pro+ y 40 en Advanced."),
               ("Usuarios", "Cada usuario adicional, desde 43 €/mes."),
               ("Visibilidad en asistentes de IA", "Google, ChatGPT, Perplexity y Gemini, con 50, 100 o 200 preguntas al día de Starter a Advanced."),
               ("Palabras clave", "500, 1.500 o 5.000 palabras clave seguidas a diario según el plan.")],
         ahead=["Tiene base de datos propia de palabras clave, competidores y posiciones; nosotros no.", "Sigue varios asistentes de IA a diario; nosotros, de momento, Gemini por muestreo.", "Cubre más webs en sus planes intermedios."],
         better=["Si llevas una pyme y quieres saber qué arreglar primero, sin aprender una suite completa.", "Si necesitas que las correcciones y los artículos pasen por la aprobación de una persona.", "Si buscas empezar desde 0 € o 49 €/mes, con páginas de captación en la misma herramienta."],
         faq=[("¿DNI Growth sustituye a Semrush?", "No del todo. Si tu trabajo depende de volúmenes de búsqueda, dificultad de palabras clave o seguimiento diario de posiciones, Semrush ofrece datos que nosotros no tenemos."),
              ("¿Puedo usar los dos?", "Sí. Puedes investigar palabras clave en Semrush y usar DNI Growth para auditar, corregir, aprobar contenido y medir con tu Search Console.")]),
    dict(slug="ahrefs", name="Ahrefs", cat="Suite SEO", hub="Desde 27 €/mes", url="https://ahrefs.com/pricing",
         lead="Ahrefs es una referencia en datos de enlaces y palabras clave. DNI Growth no compite en eso: te dice qué falla en tu web, te ayuda a corregirlo y mide el resultado con tus propios datos de Google.",
         rows=[("Precio", "Starter 27 €, Lite 119 €, Standard 229 € y Advanced 419 € al mes, sin impuestos. También hay una versión gratuita."),
               ("Webs o proyectos", "5, 20 o 50 proyectos sin verificar según el plan, e ilimitados los verificados."),
               ("Usuarios", "1 usuario incluido; los adicionales cuestan desde 37,40 €/mes."),
               ("Visibilidad en asistentes de IA", "Brand Radar es un complemento desde 179 €/mes. Las preguntas propias, desde 46,70 €/mes por 2.500 comprobaciones, con Google, ChatGPT, Gemini, Perplexity y Claude."),
               ("Contenido con IA", "Content Kit es un complemento desde 89 €/mes.")],
         ahead=["Tiene su propio índice de enlaces y palabras clave; nosotros no.", "Mide más asistentes de IA, como complemento de pago.", "Es más completo para analizar a fondo a un competidor."],
         better=["Si quieres la auditoría, las correcciones, el contenido y la medición en un mismo precio, sin complementos.", "Si necesitas un flujo de aprobación con historial.", "Si prefieres interfaz y soporte en español."],
         faq=[("¿DNI Growth tiene datos de enlaces como Ahrefs?", "No. Comprobamos enlaces rotos y proponemos oportunidades de autoridad, pero no tenemos un índice propio de enlaces de toda la web."),
              ("¿Cuál es más barato?", "Depende de lo que uses. Ahrefs tiene un plan desde 27 €/mes con funciones limitadas; DNI Growth tiene un plan gratuito y uno de 49 €/mes con borradores y publicación en WordPress.")]),
    dict(slug="dinorank", name="DinoRANK", cat="Suite SEO en español", hub="Desde 39 €/mes", url="https://dinorank.com/",
         lead="DinoRANK es una herramienta SEO en español con buena relación entre precio y funciones. DNI Growth comparte idioma y mercado, y añade flujo de aprobación, publicación, captación y CRM.",
         rows=[("Precio", "Starter 39 €, Pro 65 € y Business 139 € al mes; con pago anual, 33 €, 54 € y 116 €."),
               ("Webs o proyectos", "Proyectos ilimitados en todos los planes."),
               ("Palabras clave", "Seguimiento de 400, 800 o 2.000 palabras clave según el plan."),
               ("Contenido con IA", "DinoBRAIN: 1, 20 u 80 contenidos según el plan."),
               ("Visibilidad en asistentes de IA", "Módulo de SEO en LLM con 50 preguntas en Pro y 120 en Business; no incluido en Starter.")],
         ahead=["Permite proyectos ilimitados en todos los planes.", "Sigue posiciones por palabra clave; nosotros usamos los datos de Search Console.", "Es más barato en los planes equivalentes si solo necesitas SEO."],
         better=["Si quieres publicar en WordPress o Ghost con aprobación previa y poder deshacer las correcciones.", "Si además de SEO necesitas páginas de captación, CRM y atribución.", "Si quieres una garantía medible de 90 días (Growth, Pro y Agency)."],
         faq=[("¿Las dos están en español?", "Sí. DinoRANK y DNI Growth trabajan en español y están pensadas para el mercado hispanohablante."),
              ("¿Cuál conviene a un consultor con muchas webs?", "Si solo necesitas SEO para muchas webs, DinoRANK no limita los proyectos. Si necesitas separar clientes, aprobar contenido y entregar informes con marca blanca, mira nuestro plan Agency.")]),
    dict(slug="se-ranking", name="SE Ranking", cat="Suite SEO", hub="Desde 109 €/mes", url="https://seranking.com/subscription.html",
         lead="SE Ranking es una suite SEO centrada en el seguimiento de posiciones, con un buen paquete para agencias. DNI Growth se centra en corregir, aprobar, publicar y medir.",
         rows=[("Precio", "Core 109 € y Growth 235 € al mes; 87,20 € y 188 € con el descuento del 20 % que muestra su web."),
               ("Prueba", "14 días sin tarjeta."),
               ("Webs o proyectos", "10 proyectos en Core y 30 en Growth."),
               ("Usuarios", "1 puesto de gestor en Core y 3 en Growth."),
               ("Palabras clave", "2.000 o 5.000 palabras clave seguidas a diario."),
               ("Visibilidad en asistentes de IA", "25 preguntas al día en 5 motores de IA. Complemento desde 64 €/mes para más."),
               ("Marca blanca", "Agency Pack por 59 €/mes más, solo con pago anual, con 30 accesos de cliente.")],
         ahead=["Sigue posiciones a diario con muchas palabras clave.", "Mide cinco motores de IA; nosotros, de momento, Gemini.", "Su prueba de 14 días no pide tarjeta."],
         better=["Si el problema no es medir posiciones, sino arreglar la web y publicar.", "Si quieres páginas de captación y CRM en la misma herramienta.", "Si empiezas con poco presupuesto: plan gratuito y Starter a 49 €/mes."],
         faq=[("¿DNI Growth sigue posiciones a diario?", "No. Mostramos la posición media, los clics y las impresiones que Google da en tu Search Console."),
              ("¿Cuál es mejor para agencias?", "SE Ranking si vendes seguimiento de posiciones. DNI Growth si entregas mejoras aprobadas por el cliente, con hasta 15 webs y datos separados por empresa.")]),
    dict(slug="surfer-seo", name="Surfer SEO", cat="Contenido y SEO", hub="Desde 49 €/mes (pago anual)", url="https://surfer.ai/pricing/",
         lead="Surfer ayuda a escribir y optimizar textos para buscadores y asistentes de IA. DNI Growth parte de la auditoría de tu web y lleva cada mejora hasta su publicación.",
         rows=[("Precio", "Discovery 49 € (pago anual), Standard 119 €, Pro 219 € y Peace of Mind 359 € al mes, sin contar promociones."),
               ("Contenido con IA", "120 documentos en Discovery, 360 en Standard y Pro, y sin límite fijo en Peace of Mind."),
               ("Usuarios", "1, 3, 5 o 10 puestos según el plan."),
               ("Visibilidad en asistentes de IA", "Standard: 25 preguntas con actualización semanal. Pro: 50 con actualización diaria en ChatGPT, Perplexity, Gemini, AI Mode y AI Overviews."),
               ("Publicación en tu web", "Integración con WordPress en Standard, Pro y Peace of Mind.")],
         ahead=["Es una herramienta especializada en redactar y optimizar textos.", "Mide más asistentes de IA.", "Incluye muchos más documentos."],
         better=["Si tu web tiene problemas técnicos que frenan cualquier contenido.", "Si quieres medir con Search Console qué cambió después de publicar.", "Si necesitas que otra persona apruebe antes de publicar, con historial."],
         faq=[("¿DNI Growth puntúa los textos?", "No damos una nota frente a los primeros resultados de Google. Comprobamos que el borrador no tenga campos pendientes, cifras sin fuente ni promesas de resultados, y te enseñamos qué revisar."),
              ("¿Puedo pegar un texto escrito en otra herramienta?", "Sí. Content Studio acepta textos propios y les aplica las mismas comprobaciones y la misma aprobación.")]),
    dict(slug="otterly", name="Otterly.AI", cat="Visibilidad en IA", hub="Desde 29 €/mes", url="https://otterly.ai/pricing",
         lead="Otterly.AI se dedica a medir si los asistentes de IA mencionan tu marca. DNI Growth mide menos asistentes, pero también te ayuda a arreglar lo que impide que te citen.",
         rows=[("Precio", "Lite 29 €, Standard 189 € y Premium 489 € al mes, sin impuestos."),
               ("Prueba", "Prueba gratuita; su página no indica cuántos días."),
               ("Visibilidad en asistentes de IA", "16, 120 o 403 preguntas según el plan, en 4 motores a elegir (ChatGPT, Perplexity, Gemini, Claude, Google y otros)."),
               ("Usuarios", "Ilimitados en todos los planes."),
               ("SEO", "Comprobación de rastreo y de contenido para IA. No indica una auditoría SEO técnica tradicional.")],
         ahead=["Mide ChatGPT, Perplexity, Claude y otros; nosotros, de momento, Gemini.", "No limita los usuarios.", "Su plan de entrada es más barato si solo quieres medir."],
         better=["Si además de medir quieres corregir: datos estructurados, llms.txt, contenido y problemas técnicos.", "Si quieres relacionarlo con los clics reales de tu Search Console.", "Si prefieres una sola herramienta para SEO, contenido y captación."],
         faq=[("¿Qué asistentes mide hoy DNI Growth?", "Gemini, por muestreo. Lo decimos en cada informe. El resto se añadirá cuando esté conectado con su API oficial."),
              ("¿Por qué habláis de muestreo?", "Porque una respuesta de IA cambia según el momento y la persona. Ninguna herramienta ve todas las conversaciones reales: se hacen preguntas de prueba y se cuentan las menciones.")]),
    dict(slug="peec-ai", name="Peec AI", cat="Visibilidad en IA", hub="Desde 95 $/mes", url="https://peec.ai/pricing",
         lead="Peec AI es una plataforma de analítica de visibilidad en buscadores de IA para equipos de marketing. DNI Growth es más básico midiendo y más completo a la hora de actuar sobre la web.",
         rows=[("Precio", "Starter 95 $, Pro 245 $ y Advanced 495 $ al mes."),
               ("Prueba", "Su página de precios no indica una prueba gratuita."),
               ("Visibilidad en asistentes de IA", "50, 150 o 350 preguntas según el plan, en 3 modelos a elegir (ChatGPT, Perplexity, Gemini, AI Overviews, AI Mode y otros)."),
               ("Usuarios", "Ilimitados en todos los planes.")],
         ahead=["Mide más modelos y más preguntas.", "No limita los usuarios.", "Está especializada en medir marcas dentro de los asistentes."],
         better=["Si necesitas una auditoría técnica y correcciones, no solo medición.", "Si quieres crear, aprobar y publicar el contenido en la misma herramienta.", "Si prefieres pagar en euros y empezar gratis."],
         faq=[("¿Necesito una herramienta solo para medir la IA?", "Si tu marca ya es conocida y tienes equipo para actuar, puede compensar. Si tu web todavía tiene problemas técnicos o poco contenido, suele rendir más arreglar eso primero."),
              ("¿Se puede garantizar que ChatGPT me recomiende?", "No. Ninguna herramienta puede garantizarlo; se puede mejorar lo que depende de tu web y medir por muestreo.")]),
    dict(slug="outrank", name="Outrank", cat="Contenido automático", hub="Desde 99 $/mes", url="https://www.outrank.so/pricing",
         lead="Outrank escribe y publica artículos y ofrece un intercambio de enlaces entre clientes. DNI Growth produce menos, pero cada texto lo aprueba una persona y no usamos redes de enlaces.",
         rows=[("Precio", "99 $/mes o 999 $/año, con 30 artículos al mes. Ampliaciones a 60 o 90 artículos por 85 $ o 160 $ más."),
               ("Prueba", "3 días, con tarjeta y un cargo de verificación de 1 $ que se devuelve. Reembolso en los primeros 7 días."),
               ("Publicación en tu web", "WordPress, Webflow, Shopify, Wix, Framer, Notion, Ghost, Next.js y webhook."),
               ("Enlaces", "Intercambio de enlaces, que se puede activar o desactivar en cada web."),
               ("Idiomas", "Más de 150 idiomas.")],
         ahead=["Publica directamente en más plataformas.", "Escribe en más de 150 idiomas.", "Su plan incluye 30 artículos al mes por menos dinero."],
         better=["Si prefieres no participar en intercambios de enlaces.", "Si tu sector exige que alguien revise lo que se publica (salud, legal, finanzas).", "Si quieres empezar por arreglar la web, no por añadir artículos."],
         faq=[("¿Es malo publicar un artículo con IA cada día?", "No por usar IA. Google pide que el contenido sea útil y original, y considera abuso publicar muchas páginas sin aportar valor. Por eso pedimos revisión humana y fuentes."),
              ("¿Por qué no ofrecéis intercambio de enlaces?", "Porque las políticas de Google incluyen los intercambios excesivos entre los enlaces que considera spam, y no queremos asumir ese riesgo con la web de un cliente.")]),
    dict(slug="seobot", name="SEObot", cat="Contenido automático", hub="Desde 49 $/mes", url="https://seobotai.com/",
         lead="SEObot funciona en piloto automático: investiga, escribe y publica. DNI Growth pide siempre una aprobación y cubre también la parte técnica, la captación y la medición.",
         rows=[("Precio", "Seis planes; por ejemplo, 49 $/mes con 9 artículos, 199 $/mes con 50 y 1.050 $/mes con 300."),
               ("Prueba", "Sin plan gratuito. Reembolso en el plan de 49 $ si el primer artículo no convence."),
               ("Contenido con IA", "De 9 a 300 artículos al mes, en piloto automático por defecto; se puede pedir aceptar cada artículo."),
               ("Publicación en tu web", "WordPress, Webflow, Shopify, Wix, Framer, Ghost, HubSpot, Notion y API."),
               ("Idiomas", "Más de 50 idiomas.")],
         ahead=["Publica en más plataformas.", "Escribe en más idiomas y en más volumen.", "Requiere menos trabajo si no necesitas revisar."],
         better=["Si quieres revisar antes de publicar, con historial de quién aprobó.", "Si tu web necesita correcciones técnicas además de artículos.", "Si quieres medir con Search Console dentro de la misma herramienta."],
         faq=[("¿DNI Growth publica solo?", "No. Cada publicación necesita la aprobación de una persona con permiso. Es una decisión de producto, no una limitación temporal."),
              ("¿Cuántos artículos necesito al mes?", "Depende de tu web. Pocos artículos que respondan a preguntas reales de tus clientes suelen aportar más que muchos parecidos entre sí.")]),
    dict(slug="writesonic", name="Writesonic", cat="Contenido y visibilidad en IA", hub="Desde 79 $/mes (pago anual)", url="https://writesonic.com/pricing",
         lead="Writesonic combina redacción con IA y seguimiento de visibilidad en asistentes. DNI Growth aporta auditoría técnica con evidencia, aprobación y captación, en español y en euros.",
         rows=[("Precio", "Starter 79 $, Basic 199 $ y Growth 399 $ al mes con pago anual."),
               ("Prueba", "7 días, con tarjeta."),
               ("Contenido con IA", "15, 25 o 50 artículos al mes según el plan."),
               ("Visibilidad en asistentes de IA", "ChatGPT, Gemini y AI Overviews, con 50, 100 o 200 preguntas según el plan. Más plataformas en Enterprise."),
               ("Publicación en tu web", "Integración con WordPress en todos los planes.")],
         ahead=["Mide ChatGPT y AI Overviews además de Gemini.", "Sigue más preguntas en los planes equivalentes.", "Su plan Enterprise cubre 13 plataformas de IA."],
         better=["Si quieres más borradores por menos dinero: 30 al mes en Growth por 129 €.", "Si necesitas correcciones técnicas reversibles en WordPress.", "Si quieres CRM, páginas de captación y atribución."],
         faq=[("¿Los borradores de DNI Growth se publican solos?", "No. Se revisan, se aprueban y después se publican en WordPress, en Ghost o por webhook."),
              ("¿Puedo empezar sin pagar?", "Sí. El plan Free incluye 3 auditorías al mes y un borrador de prueba, sin tarjeta.")]),
    dict(slug="metricool", name="Metricool", cat="Redes sociales", hub="Plan gratuito; desde 20 €/mes", url="https://metricool.com/pricing/",
         lead="Metricool sirve para programar y analizar redes sociales. DNI Growth sirve para que tu web consiga clientes desde Google y los asistentes de IA. Más que rivales, se complementan.",
         rows=[("Para qué sirve", "Gestionar y analizar redes sociales, con conexión a cuentas de Facebook, Google y TikTok Ads."),
               ("Precio", "Free 0 €; Starter desde 20 €/mes y Advanced desde 54 €/mes, más baratos con pago anual."),
               ("Webs o proyectos", "1 marca en Free, hasta 10 en Starter y hasta 50 en Advanced."),
               ("Redes sociales", "Facebook, Instagram, Threads, X, Bluesky, Pinterest, TikTok, YouTube, Twitch, LinkedIn y Google Business Profile, según el plan."),
               ("SEO", "Su página de precios no indica funciones de auditoría SEO.")],
         ahead=["Cubre muchas más redes sociales y está disponible para todos hoy.", "Tiene un plan gratuito para una marca.", "Está especializada en analítica social."],
         better=["Si lo que necesitas es aparecer en Google y en los asistentes de IA.", "Si quieres saber qué falla en tu web y corregirlo.", "Si buscas páginas de captación y CRM."],
         faq=[("¿Puedo usar Metricool y DNI Growth a la vez?", "Sí, y suele tener sentido: Metricool para las redes y DNI Growth para la web, el contenido y los contactos."),
              ("¿DNI Growth publica en redes?", "La publicación en Facebook e Instagram está construida y pendiente de la aprobación de Meta para abrirse a todos los clientes.")]),
    dict(slug="gohighlevel", name="GoHighLevel", cat="CRM para agencias", hub="Desde 97 $/mes", url="https://www.gohighlevel.com/pricing",
         lead="GoHighLevel es una plataforma de CRM y automatización para agencias que revenden software. DNI Growth parte del SEO y de la visibilidad en IA, con un CRM más sencillo.",
         rows=[("Para qué sirve", "CRM, embudos, páginas web y reventa de la plataforma con tu marca."),
               ("Precio", "Desde 97 $/mes el plan Starter; hay planes superiores con subcuentas ilimitadas."),
               ("Prueba", "14 días gratis."),
               ("Webs o proyectos", "3 subcuentas en el plan de 97 $."),
               ("SEO", "Complemento de SEO por 79 $/mes por subcuenta."),
               ("Marca blanca", "Modo SaaS con reventa y app de escritorio con tu marca en los planes superiores.")],
         ahead=["Su CRM y sus automatizaciones son mucho más completos.", "Permite revender la plataforma como propia.", "Ofrece subcuentas ilimitadas en los planes altos."],
         better=["Si tu agencia vende SEO, GEO y contenido, y no un CRM.", "Si quieres la auditoría técnica incluida, sin pagar un complemento por cliente.", "Si prefieres una herramienta más sencilla, en español y en euros."],
         faq=[("¿DNI Growth tiene modo de reventa?", "Todavía no. El plan Agency incluye marca blanca e informes para tus clientes; el dominio propio está en desarrollo."),
              ("¿El CRM de DNI Growth sustituye a GoHighLevel?", "Para una pyme que recibe contactos de su web, suele bastar. Para una agencia que necesita embudos y automatizaciones complejas, GoHighLevel es más completo.")]),
]

BLG = "https://www.babylovegrowth.ai"


def blg(path, label="fuente"):
    return f'<a href="{BLG}{path}" rel="nofollow noopener noreferrer" target="_blank">{label}</a>'


TOOLS.insert(0, dict(
    slug="babylovegrowth", name="BabyLoveGrowth", cat="Contenido automático", hub="Desde 99 €/mes", url=f"{BLG}/pricing",
    checked=("25 de noviembre de 2026", "2026-11-25"), sourced=True, title="BabyLoveGrowth o DNI Growth: comparativa honesta",
    lead="Las dos herramientas ayudan a conseguir tráfico desde Google y los asistentes de IA con contenido y SEO. Se diferencian sobre todo en cómo consiguen enlaces, en la transparencia con las imágenes creadas con IA y en dónde están la empresa y los datos.",
    rows=[
        ("Precio", f"Grow 99 €/mes y Scale 399 €/mes. Su página de precios no indica si incluye IVA ({blg('/pricing')})."),
        ("Prueba", f"3 días ({blg('/pricing')})."),
        ("Garantía", f"90 días: si el tráfico o el Domain Rating no mejoran, con solicitud en los 14 días siguientes ({blg('/en/terms-and-conditions', 'condiciones, apartado 8')}).", 'Garantía de 90 días en Growth, Pro y Agency, con requisitos medibles (<a href="/legal/garantia">garantía</a>).'),
        ("Empresa y ley aplicable", f"BLG INC., con dirección en San Rafael, California (EE. UU.); sus condiciones se rigen por la ley del Reino Unido ({blg('/en/terms-and-conditions', 'condiciones, apartado 11')}).", 'Titular en España; condiciones bajo la ley española. Base de datos en la jurisdicción de la UE; algunos proveedores tratan datos fuera del EEE (<a href="/subencargados">subencargados</a>).'),
        ("Enlaces", f"Red de intercambio de enlaces entre clientes: cada cliente de la red publica artículos con enlaces a otros clientes ({blg('/en/backlinks')})."),
        ("Imágenes creadas con IA", f"Indican que quitan los metadatos de las imágenes que generan, incluidas las credenciales de contenido C2PA, para que las plataformas no las etiqueten como IA ({blg('/', 'portada')}).", "Cada imagen que genera DNI Growth lleva la marca estándar IPTC «creada por un modelo de IA» en sus metadatos, que plataformas como Meta y Google pueden leer."),
        ("Revisión antes de publicar", f"Puntuación automática de calidad de 0 a 100 ({blg('/pricing')}). No encontramos descrito un paso de revisión humana obligatorio.", "Nada se publica sin la aprobación de una persona con permiso; cada aprobación queda registrada."),
        ("Publicación en tu web", f"WordPress, Shopify, Webflow, Wix y más, y cualquier CMS por API ({blg('/pricing')})."),
        ("Visibilidad en asistentes de IA", f"ChatGPT, Claude y Gemini; 10 o 50 preguntas en seguimiento diario según el plan ({blg('/pricing')})."),
        ("Idiomas", f"Más de 50 idiomas ({blg('/pricing')})."),
        ("Google Search Console", f"Sí ({blg('/pricing')}).", "Sí, en solo lectura y en todos los planes. Sus datos nunca se envían a modelos de IA."),
    ],
    ahead=["Publica directamente en más plataformas (Shopify, Webflow, Wix y otras).", "Escribe en más de 50 idiomas.", "Sigue ChatGPT, Claude y Gemini; nosotros, de momento, Gemini."],
    better=["Si prefieres no participar en redes de intercambio de enlaces.", "Si quieres que las imágenes creadas con IA se puedan identificar como tales.", "Si necesitas que nada se publique sin la aprobación de una persona, con historial de quién aprobó qué.", "Si buscas una empresa en España, en español y con planes desde 0 €."],
    faq=[("¿Es mala idea una red de intercambio de enlaces?", "Las políticas de Google sobre spam incluyen los intercambios excesivos de enlaces. Que una red concreta perjudique o no a una web depende de cómo funcione y de cómo lo valore Google; nosotros preferimos no asumir ese riesgo en nombre de nuestros clientes."),
         ("¿Por qué marcáis las imágenes como creadas con IA?", "Por transparencia con quien las ve y porque la normativa europea de IA pide que el contenido sintético se pueda identificar. La marca no afecta a la calidad de la imagen."),
         ("¿Cuándo me conviene más BabyLoveGrowth?", "Si necesitas publicar hoy en Shopify, Webflow o Wix, escribir en muchos idiomas o seguir ChatGPT y Claude además de Gemini, hoy ofrece más en esos puntos.")],
))


def li(items):
    return "\n".join(f"        <li>{html.escape(i)}</li>" for i in items)


def page(t):
    name = html.escape(t["name"])
    day, iso = t.get("checked", DEC)
    source = "" if t.get("sourced") else f' <a href="{t["url"]}" rel="nofollow noopener noreferrer" target="_blank">Fuente</a>'
    rows = "\n".join(f'          <tr><th scope="row">{html.escape(r[0])}</th><td>{r[1]}{source}</td><td>{r[2] if len(r) > 2 else OURS[r[0]]}</td></tr>' for r in t["rows"])
    body = f"""      <p class="tool-crumbs"><a href="/">Inicio</a> › <a href="/comparativas">Comparativas</a></p>
      <h1>{name} o DNI Growth: comparativa honesta</h1>
      <p class="lead-in">{html.escape(t["lead"])}</p>
      <p class="tool-note">Datos de {name} tomados de sus páginas públicas el {day}; cada fila enlaza a su fuente. Los precios y las funciones pueden cambiar: compruébalos en su web antes de decidir. Si ves un dato desactualizado, escríbenos a <a href="mailto:soporte@dnigrowth.com">soporte@dnigrowth.com</a> y lo corregimos.</p>
      <div class="tw" tabindex="0" role="region" aria-label="Tabla comparativa">
        <table class="compare">
          <caption>Comparativa a {day}</caption>
          <thead><tr><th scope="col">Tema</th><th scope="col">{name}</th><th scope="col">DNI Growth</th></tr></thead>
          <tbody>
{rows}
          </tbody>
        </table>
      </div>
      <h2>Dónde {name} va por delante hoy</h2>
      <ul>
{li(t["ahead"])}
      </ul>
      <h2>Cuándo creemos que DNI Growth encaja mejor</h2>
      <ul>
{li(t["better"])}
      </ul>
{faq_html(t["faq"])}
      <p class="tool-note">{name} es una marca de su titular. Esta página no está patrocinada ni revisada por {name}.</p>
{CTA}"""
    title = t.get("title", f"Alternativa a {t['name']}: comparativa honesta")
    desc = f"{t['name']} frente a DNI Growth con datos públicos comprobados el {day}: precios, límites, IA y cuándo conviene cada uno."
    write(f"/comparativa/{t['slug']}", title, desc, body, [faq_ld(t["faq"])], iso, [("Comparativas", "__SITE_URL__/comparativas")])


def hub_row(t):
    fit = t["better"][0].removeprefix("Si ").rstrip(".")
    return (
        f'          <tr><th scope="row"><a href="/comparativa/{t["slug"]}">{html.escape(t["name"])}</a></th><td>{html.escape(t["cat"])}</td>'
        f'<td>{html.escape(t["hub"])} (<a href="{t["url"]}" rel="nofollow noopener noreferrer" target="_blank">fuente</a>)</td><td>{html.escape(fit[0].upper() + fit[1:])}</td></tr>'
    )


for tool in TOOLS:
    page(tool)

HUB_FAQ = [
    ("¿Cómo hacéis estas comparativas?", "Leemos las páginas públicas de cada empresa, anotamos la fecha y enlazamos la fuente en cada fila. También decimos en qué es mejor la otra herramienta."),
    ("¿Qué herramienta SEO es mejor para una pyme en España?", "Depende de lo que te frene. Si necesitas datos de palabras clave, una suite como Semrush, Ahrefs, SE Ranking o DinoRANK. Si necesitas saber qué arreglar, corregirlo y publicar con aprobación, DNI Growth encaja mejor."),
    ("¿Alguna puede garantizar que salga el primero en Google o en ChatGPT?", "No. Ninguna herramienta puede garantizarlo, tampoco la nuestra."),
]
NL = "\n"
HUB_BODY = f"""      <p class="tool-crumbs"><a href="/">← Inicio</a></p>
      <h1>Comparativas de herramientas SEO, GEO y de visibilidad en IA</h1>
      <p class="lead-in">Elegir herramienta es difícil porque todas dicen hacer de todo. Aquí comparamos {len(TOOLS)} con DNI Growth usando solo datos públicos, con fecha y fuente, y decimos también cuándo te conviene más la otra.</p>
      <div class="tw" tabindex="0" role="region" aria-label="Listado de comparativas">
        <table class="compare">
          <caption>Precios de entrada según la web de cada empresa, a {DEC[0]}</caption>
          <thead><tr><th scope="col">Herramienta</th><th scope="col">Tipo</th><th scope="col">Precio de entrada</th><th scope="col">Cuándo encaja mejor DNI Growth</th></tr></thead>
          <tbody>
{NL.join(hub_row(t) for t in TOOLS)}
          </tbody>
        </table>
      </div>
      <h2>Cómo elegir en tres preguntas</h2>
      <ol>
        <li><strong>¿Qué te falta: datos o manos?</strong> Si te faltan datos de mercado, busca una suite SEO. Si ya sabes que tu web falla y nadie lo arregla, busca una herramienta que lleve la mejora hasta el final.</li>
        <li><strong>¿Quién revisa lo que se publica?</strong> En salud, finanzas o servicios legales, publicar en piloto automático es un riesgo. Comprueba si hay aprobación e historial.</li>
        <li><strong>¿Cómo vas a saber si funcionó?</strong> Pide que el resultado se mida con tu propio Search Console, no solo con una puntuación de la herramienta.</li>
      </ol>
{faq_html(HUB_FAQ)}
      <p class="tool-note">Las marcas citadas pertenecen a sus titulares. Ninguna ha patrocinado ni revisado estas páginas.</p>
{CTA}"""
ITEMS = {"@type": "ItemList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": f"{t['name']} o DNI Growth", "url": f"__SITE_URL__/comparativa/{t['slug']}"} for i, t in enumerate(TOOLS)]}
write("/comparativas", "Comparativas de herramientas SEO y de IA", f"Comparamos {len(TOOLS)} herramientas SEO, GEO y de contenido con DNI Growth: precios con fuente y fecha, y cuándo conviene cada una.", HUB_BODY, [ITEMS, faq_ld(HUB_FAQ)], DEC[1], page_type="CollectionPage")
print(len(TOOLS), "comparativas")
