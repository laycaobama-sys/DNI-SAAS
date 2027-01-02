# Estado de implementación — DNI Growth

Última actualización: 2026-12-29 · Producción: **https://dnigrowth.com** (Worker `dni-growth`, versión `fe792e84`; workers.dev redirige con 301 a dnigrowth.com) · Workers Paid, sin servicios de pago adicionales ([verificación de la cuenta](CLOUDFLARE_ACCOUNT_VERIFICATION.md)).

Leyenda:
- **VERIFICADO EN PRODUCCIÓN**: probado contra la URL pública con una respuesta comprobable.
- **VERIFICADO SOLO EN LOCAL**: tests automáticos y/o prueba manual en `wrangler dev`; en producción falta el paso indicado.
- **BLOQUEADO POR PERMISOS**: necesita una acción, clave o aceptación del titular.
- **NO IMPLEMENTADO**.

Contador de visitas de anuncios propios (`ad_referral`), 2026-12-29: **VERIFICADO EN PRODUCCIÓN** (el código publicado en `/auditoria-seo-gratis` reconoce la etiqueta). `pnpm -s verify` en verde: 712 tests, 2 saltados, build y escaneo de secretos.

Pruebas automáticas del 2026-12-17: lint, typecheck, **707 tests** (core, API y web; 2 saltados), build y escaneo de secretos en verde el 2026-12-17 (`pnpm -s verify`, código de salida 0), desplegado como `30f30ea0`. La verificación en producción del 2026-12-16 (pagos, planes, Google, IA, portada y blog) está en [STATUS.md](STATUS.md).

Verificación en producción del 2026-11-24 (Fase 2, sin sesión y sin crear cuentas): auditoría gratuita de dnigrowth.com desde el formulario de la portada → completada por la cola al primer intento (92/100); comparación con example.com (71/100); páginas públicas, cabeceras, protecciones y cron en verde. Detalle en la sección «Fase 2 · Activación».

Stripe en real desde el 2026-11-23 22:35 UTC: cuenta «DNI Growth-IA» con `chargesEnabled: true`, catálogo, portal, IVA (21 % fijo desde el 2026-12-16; antes, Stripe Tax automático sin países registrados) y webhook sincronizados en modo real; `GET /api/v1/public/pricing-status` → `{"paymentsOpen": true}`. Detalle en la sección «Stripe en real».

Verificación en producción del 2026-11-23 (sesión de la administradora): **180 de 180** lecturas de la API en 4 organizaciones y en el panel de administración → 200; trabajos en segundo plano de 7 días (auditorías, sincronizaciones de Search Console y Analytics, muestreos GEO) todos completados; Stripe en modo prueba sincronizado e idempotente y Stripe Checkout abierto con «DNI Growth · Plan Pro 249,00 €» y «Growth anual 1.296 €» (sin pagar). Resumen por fases en [STATUS.md](STATUS.md).

Pruebas E2E en producción del 2026-11-18 con la cuenta verificada de la titular (organización propia, plan Free), ejecutadas desde el navegador contra https://dnigrowth.com; cada fila indica la respuesta observada.

## SEO · 2 de enero de 2027

Dato observado en Google Search Console (propiedad `dnigrowth.com`), del 3/12/2026 al 1/1/2027: 9 clics, 195 apariciones, posición media 52; 65 de 66 páginas guardadas por Google. La búsqueda con más apariciones es «seo para empresas de reformas» (45, posición 83).

- **Real:** `/sectores/reformas` ampliada (qué páginas necesita la web, cómo contar una obra, agencia o herramienta y dos preguntas más).
- **Real:** las 12 páginas de producto y sector enlazan a guías del blog y herramientas relacionadas (bloque «Para seguir»), también al artículo que Google aún no tenía.
- **Real:** avisos de Google corregidos: hora y zona en la fecha del vídeo, disponibilidad en la oferta gratuita de las herramientas.
- **Por medir:** comparar apariciones y posición de `/sectores/reformas` a partir del 1/2/2027. Nadie puede garantizar posiciones.

## Dominio, correo y plataforma

| Funcionalidad | Estado | Prueba |
|---|---|---|
| Dominio `dnigrowth.com` + `www` como dominios personalizados del Worker (TLS automático) | VERIFICADO EN PRODUCCIÓN | `wrangler deploy` → `dnigrowth.com (custom domain)`, `www.dnigrowth.com (custom domain)`; `GET /api/v1/health` → 200 `environment: production` |
| `www` → apex 301 (regla de redirección gratuita, conserva ruta y query) | VERIFICADO EN PRODUCCIÓN | `curl https://www.dnigrowth.com/legal/privacidad?x=1` → 301 `https://dnigrowth.com/legal/privacidad?x=1` |
| workers.dev → dnigrowth.com (páginas de la app y login con Google) | VERIFICADO EN PRODUCCIÓN | `/app/login` en workers.dev → 301 a dnigrowth.com |
| Email Sending (SPF `include:_spf.mx.cloudflare.net`, DKIM `cf-bounce._domainkey`, DMARC `p=reject`) | VERIFICADO EN PRODUCCIÓN | DNS consultado por DoH; email de verificación **entregado**: la titular pulsó el enlace y su cuenta figura verificada |
| Email Routing hola@/soporte@/privacidad@/facturacion@ → buzón del titular | VERIFICADO EN PRODUCCIÓN | reglas activas en el panel de Cloudflare |
| Tope mensual de emails (`EMAIL_MONTHLY_CAP=2500` < 3.000 incluidos) | VERIFICADO SOLO EN LOCAL | `mail.ts` devuelve `monthly_cap_reached` sin enviar |
| Search Console `https://dnigrowth.com/` | VERIFICADO EN PRODUCCIÓN | propiedad verificada; `/sitemap.xml` en estado **«Correcto»**, 3 páginas descubiertas (leído el 2026-11-18) |
| Bing Webmaster Tools `https://dnigrowth.com/` | VERIFICADO EN PRODUCCIÓN | 2026-11-19: propiedad verificada con `/BingSiteAuth.xml` (y etiqueta `msvalidate.01`); `sitemap.xml` enviado → «Correcto», 1 sitemap conocido, 0 errores |
| IndexNow (Bing, Yandex, Seznam…) | VERIFICADO EN PRODUCCIÓN | clave pública en `/c2d713b310de907a6ead8590e603ff8c.txt`; envío de las 5 URLs del sitemap a `api.indexnow.org` → HTTP 202 |
| Migración D1 0005 (aditiva) con copia previa | VERIFICADO EN PRODUCCIÓN | `backups/dni-growth-db-pre-0005-20261118-0019.sql`; `wrangler d1 migrations apply --remote` ✅ |

| Worker: errores y CPU | VERIFICADO EN PRODUCCIÓN | `wrangler tail`: peticiones `ok`, 0–1 ms de CPU, 0 excepciones; cron de cada minuto 7 ms de CPU |
| Coste observado 2026-11-18 | VERIFICADO EN PRODUCCIÓN | OpenRouter 0 USD (4 solicitudes); Workers AI 0,0013 USD estimados (incluido); email 2 envíos de 3.000/mes incluidos |

## F0 — Fundaciones

| Funcionalidad | Estado | Prueba |
|---|---|---|
| Monorepo pnpm, TS strict, Zod en fronteras (entradas de IA estrictas: no admiten `model`, `provider` ni precios) | VERIFICADO SOLO EN LOCAL | `pnpm verify` |
| Registro, verificación, login, sesión, logout, CSRF | VERIFICADO EN PRODUCCIÓN | registro + verificación por email + login de la titular; la sesión sobrevive a la recarga y su cookie no es accesible desde JS (HttpOnly); logout → 200 y después `/auth/me` sin usuario y ruta protegida → 401; petición sin cabecera CSRF → 403. Bloqueo por fallos y rate limit solo en local (no se fuerzan en producción para no bloquear cuentas reales) |
| Verificación de email | VERIFICADO EN PRODUCCIÓN | la titular verificó su cuenta con el enlace recibido |
| **Inicio de sesión con Google** (OIDC + PKCE S256, nonce, vinculación segura) | VERIFICADO EN PRODUCCIÓN | 2026-11-18: `/auth/google/start` → 302 a Google con `code_challenge_method=S256`, `nonce` y `prompt=select_account`; tras elegir la cuenta de la titular entra en su panel; `user_identities` registra `google` vinculado a su usuario existente (siguen 2 usuarios: sin duplicado) |
| Organizaciones, invitaciones, roles, aislamiento multiempresa | VERIFICADO EN PRODUCCIÓN (aislamiento) · LOCAL (invitaciones, roles) | prod: otra organización → 404 en `/dashboard` y `/content`; `tenancy.test.ts` (guard SQL estático ampliado a `content_items`, `content_versions`, `organization_ai_preferences`) |
| Créditos con reserva → liquidación/liberación | VERIFICADO EN PRODUCCIÓN | ledger: concesión 50 → auditoría −10, asesor −1 ×2, borrador −3, imagen −5 = **30**; cada operación reserva/libera/liquida una sola vez |
| Stripe detrás de `BILLING_ENABLED=false` | VERIFICADO EN PRODUCCIÓN | sin clave: webhook → 503 `billing_disabled` (versión 7c6037e5) |
| Stripe (modo prueba): sincronización de catálogo, portal y webhook | VERIFICADO EN PRODUCCIÓN | contra la cuenta «DNI Growth» (entorno de prueba): 4 productos/precios EUR creados (39/89/179/349), portal `bpc_…` y webhook `we_…` en `https://dnigrowth.com/api/v1/webhooks/stripe` con firma gestionada y cifrada; segunda sincronización → todo `kept`/`updated` (sin duplicados) |
| Stripe: checkout de prueba pagado | VERIFICADO EN PRODUCCIÓN | la titular pagó Starter con la tarjeta de prueba 4242: webhooks `customer.subscription.created` + `checkout.session.completed` procesados (03:10:14 UTC), plan Starter activo hasta 2026-12-18, `+500` créditos (`plan_upgrade`) concedidos **una sola vez** pese a recibir 2 eventos (saldo 27 → 527) |
| Stripe: una suscripción por organización | VERIFICADO EN PRODUCCIÓN | segundo checkout con la suscripción activa → `409 subscription_exists`; los cambios van por el portal |
| Stripe: portal de cliente | VERIFICADO EN PRODUCCIÓN | «Gestionar suscripción» → `200`, portal del entorno de prueba con plan, facturas y cancelación; auditoría `billing.portal_open` |
| Stripe: cancelación al final del periodo | VERIFICADO EN PRODUCCIÓN | cancelar en el portal → `customer.subscription.updated` procesado, el plan sigue activo hasta el 18 dic; migración 0007 (`cancel_at_period_end`, aditiva, copia previa en `backups/`): renovar → indicador 0; volver a cancelar → la app muestra «Cancelación programada… hasta el 18 de diciembre de 2026» (versión 73543193) |
| Stripe: plan según precio, cambio de plan con prorrateo, eventos antiguos/cruzados ignorados, past_due → Free, baja → Free | VERIFICADO SOLO EN LOCAL | `stripe.test.ts` (11, incluye cancelación programada y deshecha) |
| Cabeceras de seguridad (CSP, HSTS, XFO, nosniff) | VERIFICADO EN PRODUCCIÓN | `curl -I https://dnigrowth.com/` |

## F1 — URL → análisis → marca → plan

| Funcionalidad | Estado | Prueba |
|---|---|---|
| SSRF, robots.txt, 31 reglas | VERIFICADO SOLO EN LOCAL | `ssrf.test.ts`, `seo.test.ts` |
| **F1 en producción**: URL → auditoría → perfil de marca → plan 30 días → exportación | VERIFICADO EN PRODUCCIÓN | auditoría de `https://dnigym.com` (solo lectura de la web pública): job `completed`, 10 páginas, puntuación 79, 8 problemas (2 altos); perfil con hechos y fuente (JSON-LD); plan de 9 tareas; `GET /plans/:id/export` → 200 `text/markdown` |
| Confirmación humana del perfil de marca | PENDIENTE DE LA TITULAR | paso de revisión humana deliberado; se hace en la pantalla de Marca |

## IA — OpenRouter solo gratis + Workers AI ([detalle](OPENROUTER_INTEGRATION_STATUS.md))

| Funcionalidad | Estado | Prueba |
|---|---|---|
| Catálogo dinámico de OpenRouter (solo `:free` + `openrouter/free`, todos los precios = 0) | VERIFICADO EN PRODUCCIÓN | cron: `or_last_sync` 478 modelos revisados → 15 gratuitos guardados, 15 elegibles (13 verificados, 2 con fecha de fin) |
| Clave de OpenRouter en nivel gratuito y gasto 0 | VERIFICADO EN PRODUCCIÓN | `GET /api/v1/key` (desde el Worker): `is_free_tier: true`, `usage: 0`, límite gratuito 50/día → cuota de la app 45/día |
| Generación real con OpenRouter y coste 0 | VERIFICADO EN PRODUCCIÓN | Asesor → `baidu/ernie-5.5-flash-preview:free`, `reported_cost_usd = 0`, `cost_state = zero_confirmed`; el panel «Actividad de IA» muestra «0 USD (confirmado)»; uso facturado 0 |
| Modelos de pago bloqueados **antes** de enviar | VERIFICADO EN PRODUCCIÓN | 8 intentos → 422 (preferencia `openai/gpt-4o`, `gpt-4o-mini`, id falso `…:free`, `allowPaid`, inyección de `model`/`provider` en Asesor y Content, health-check admin de un modelo de pago); invocaciones antes = después (ninguna salió a la red) |
| Política FREE ONLY completa (402/401, coste > 0, router que sirve pago, 429, cuotas, concurrencia) | VERIFICADO SOLO EN LOCAL | `openrouter.test.ts` (37) + `ai-models.test.ts` (27); en producción no se provocan cobros ni 429 reales |
| Guardia de privacidad (datos sensibles solo en Workers AI) | VERIFICADO EN PRODUCCIÓN | pregunta con un DNI de ejemplo → `workers_ai` (gemma-4); registro `skipped sensitive_data:dni_nie` sin el valor; `privacy.test.ts` (17) |
| Modelos de razonamiento con margen de tokens | VERIFICADO EN PRODUCCIÓN | antes: ERNIE devolvía `truncated_empty` en artículos; tras el arreglo, contenido FAQ con ERNIE → 201, coste 0 confirmado |
| Centro de IA (estado, cuota, catálogo, estrategia, privacidad, actividad, panel de admin) | VERIFICADO SOLO EN LOCAL | `wrangler dev`: catálogo real de 15 modelos; sin desbordamiento en 375 px |
| Asesor: modelo servido, respaldo y «Usar respaldo automático» | VERIFICADO EN PRODUCCIÓN (modelo servido, respaldo automático) · LOCAL (botón «Usar respaldo») | `openrouter.test.ts` («manual model + policy ask») |
| Creative Studio (FLUX.1 schnell → R2 UE) | VERIFICADO EN PRODUCCIÓN | imagen generada en 3,5 s, 5 créditos, archivo servido en privado (`image/jpeg`, 786 KB, `cache-control: private`) |
| Gemini como último respaldo | NO EJERCITADO EN PRODUCCIÓN | secreto `GEMINI_API_KEY` presente (solo nombre comprobado); se omite en «privacidad primero» y en «solo Cloudflare» |

## IA — Servicio central 100 % gratuito ([ADR 0014](adr/0014-ia-gratuita-y-recomendaciones-geo.md))
| Elemento | Estado | Prueba |
|---|---|---|
| Un único servicio (`apps/api/src/lib/ai.ts`) para Asesor, Content Studio e imágenes; orden «automático»: Workers AI → Groq (si hay clave) → Gemini (si hay clave) → OpenRouter `:free` | VERIFICADO EN PRODUCCIÓN | Asesor de la org «DNI Growth» respondido por `workers_ai` (`@cf/google/gemma-4-26b-a4b-it`, razonamiento desactivado) en 8,3 s: 727 tokens de entrada, 386 de salida, 0,000189 USD ≈ 17 neuronas |
| Modelo pedido `@cf/meta/llama-3.1-8b-instruct-fp8-fast` | NO DISPONIBLE | no figura en `wrangler ai models list --json` (solo `-fp8`, retirada el 2026-11-20); se usa gemma-4-26b y, de respaldo, `@cf/zai-org/glm-4.7-flash`. Cambiable sin código con la variable `WORKERS_AI_TEXT_MODEL` |
| Tope duro de Workers AI ≤ 0,10 USD/día (≈ 9.091 neuronas < 10.000 gratuitas) | VERIFICADO EN PRODUCCIÓN | la cuenta está en Workers Paid: por encima de 10.000 neuronas/día Cloudflare cobraría. `AI_DAILY_BUDGET_USD` se recorta a 0,10 aunque se configure más; el Centro de IA muestra «N / 9091 neuronas hoy» |
| Mensaje claro al agotar el cupo diario (`ai_daily_quota`, 503, «Se renueva cada día a las 00:00 UTC… No se ha cobrado ningún crédito») | VERIFICADO SOLO EN LOCAL | `aiservice.test.ts`; en producción no se agota a propósito |
| Caché de respuestas 24 h por organización (D1 `ai_response_cache`, clave SHA-256; datos sensibles nunca se guardan) | VERIFICADO EN PRODUCCIÓN | migración 0012 con copia previa `backups/dni-growth-db-pre-0012-20261118-2014.sql`; la misma pregunta repetida → «respuesta reutilizada» en 1,5 s y registro `provider=cache`; el cron borra lo caducado; aislamiento entre organizaciones en tests |
| Groq (`openai/gpt-oss-20b`, razonamiento «low», tope `GROQ_DAILY_REQUESTS=900` < 1.000/día gratuitas) | VERIFICADO EN PRODUCCIÓN | clave puesta por la titular. «Probar conexión» (admin): `llama-3.1-8b-instant` → 404 (solo plan Enterprise de Groq); tras el cambio, `openai/gpt-oss-20b` responde en 448 ms. Modelo configurable con `GROQ_TEXT_MODEL` |
| «Probar conexión» por proveedor (solo administración; 1 petición mínima, sin caché ni respaldo, máx. 20/día, auditado sin la clave) | VERIFICADO EN PRODUCCIÓN | Workers AI 841 ms (gemma-4), Gemini 1.206 ms (gemini-3.5-flash-lite), Groq 448 ms; `aiservice.test.ts` |
| Gemini texto (`gemini-3.5-flash-lite`, tope `GEMINI_TEXT_DAILY=100`, se omite con «privacidad primero») | VERIFICADO SOLO EN LOCAL | `aiservice.test.ts` (respaldos, topes, solo Cloudflare, datos sensibles) |
| `max_tokens` limitado (`MAX_OUTPUT_TOKENS=2500`) | VERIFICADO SOLO EN LOCAL | tests |

## F2 — Content Studio (nuevo)

| Funcionalidad | Estado | Prueba |
|---|---|---|
| Brief → borrador con IA (6 tipos), fuentes tratadas como DATOS, marcas [VERIFICAR] | VERIFICADO EN PRODUCCIÓN | `wrangler dev`: borrador real con Workers AI (Gemma 4); `content.test.ts` |
| Editor versionado con concurrencia optimista | VERIFICADO EN PRODUCCIÓN | dos guardados simultáneos → 200 + 409 `version_conflict` |
| Restaurar versión | VERIFICADO SOLO EN LOCAL | `content.test.ts` |
| Flujo borrador → revisión → aprobado, con auditoría | VERIFICADO EN PRODUCCIÓN (owner) · LOCAL (otros roles, devolver, archivar) | submit 200 → approve 200, estado `approved`, 2 versiones |
| Exportación MD/HTML saneado con aviso de borrador | VERIFICADO EN PRODUCCIÓN | borrador con «BORRADOR NO APROBADO»; aprobado: MD 200 sin aviso y con la edición, HTML 200 sin `<script>` |
| Revisión con IA (1 crédito) | VERIFICADO SOLO EN LOCAL | `content.test.ts` |
| Publicación en CMS | PARCIAL | blog propio de dnigrowth.com real (`/blog`, instantánea de la versión aprobada, `site-blog.test.ts`); CMS de clientes (WordPress y demás) no implementado: requiere sus credenciales y un entorno de pruebas |

## F3 — Google Search Console (nuevo, [ADR 0010](adr/0010-search-console-solo-lectura.md))

| Funcionalidad | Estado | Prueba |
|---|---|---|
| Panel sin cuenta conectada: ausencia visible, ninguna cifra | VERIFICADO EN PRODUCCIÓN | `/app/o/…/search-console` (versión d5b448f0): «Sin cuenta de Search Console conectada… No estimamos ni inventamos clics» |
| OAuth de solo lectura y conexión | VERIFICADO EN PRODUCCIÓN | 2026-11-18: la titular concedió `webmasters.readonly` (antes, Google devolvió `403 access_denied` hasta añadirla como usuaria de prueba; la app de Google se publicó en producción el mismo día). Integración `connected`; auditoría `integration.connect` con la cuenta enmascarada |
| Token de actualización solo cifrado | VERIFICADO EN PRODUCCIÓN | `integration_secrets`: sobre `v1.` de 332 caracteres, sin forma de token de Google; la respuesta de `/search-console` no contiene ni el sobre ni ningún token |
| Propiedades permitidas | VERIFICADO EN PRODUCCIÓN | `sites.list` real: 4 propiedades `siteOwner`; ninguna se elige sola si hay varias; se eligió `https://dnigrowth.com/` (auditoría `integration.gsc_property_select`) |
| Sincronización (trabajo `gsc_sync`) | VERIFICADO EN PRODUCCIÓN | completado al primer intento en 5 s, 0 créditos, sin filas en el libro de créditos; Google devolvió **0 filas** del 2026-08-20 al 2026-11-17 (`dataState=final`) para dnigrowth.com, sitio recién añadido. El panel lo dice así, sin estimaciones |
| Panel con cifras (gráfico, tabla, consultas/páginas, comparación) | VERIFICADO SOLO EN LOCAL | `wrangler dev` con datos de prueba locales (`demo.example`, borrados después): gráfico de una sola serie con detalle al pasar el ratón, vista de tabla (58 días), sin desplazamiento horizontal en 375 px. En producción se verá cuando Google publique datos de la propiedad |
| Desconectar con revocación, `invalid_grant`, roles, aislamiento, cron diario | VERIFICADO SOLO EN LOCAL | `searchconsole.test.ts` (14): token nunca en claro en D1/auditoría/eventos, roles (editor/analista/lector 403), aislamiento entre organizaciones, sesión distinta y consentimiento parcial rechazados, `state` no reutilizable, `invalid_grant` → volver a conectar, cron diario idempotente, 0 créditos |

## F3 — Google Analytics 4 (nuevo, [ADR 0011](adr/0011-google-analytics-solo-lectura.md))

| Funcionalidad | Estado | Prueba |
|---|---|---|
| Migración 0009 (tablas `ga4_*`, índice de una conexión por organización) | VERIFICADO EN PRODUCCIÓN | aplicada el 2026-11-18 tras la copia `backups/dni-growth-db-pre-0009-20261118-1301.sql`; solo añade |
| Panel sin cuenta conectada: ausencia visible, ninguna cifra | VERIFICADO EN PRODUCCIÓN | `/app/o/…/analytics` (versión ab2bbe5a): «Sin cuenta de Google Analytics conectada… No estimamos ni inventamos visitas» |
| OAuth de solo lectura y conexión | VERIFICADO EN PRODUCCIÓN | 2026-11-18 13:03: la titular concedió `analytics.readonly`; integración `connected` con `scopes=[analytics.readonly]`; la respuesta de `/analytics` no contiene token ni sobre |
| Propiedades permitidas (Admin API real) | VERIFICADO EN PRODUCCIÓN | `accountSummaries.list` devolvió 1 propiedad: `dni-gym-c6fa2` (cuenta «Default Account for Firebase»), es decir, **de DNI GYM**; la cuenta no tiene ninguna propiedad de GA4 de DNI Growth |
| Sincronización real `ga4_sync` (Data API) | VERIFICADO EN PRODUCCIÓN — con incidencia corregida | la versión ab2bbe5a eligió sola esa única propiedad y el cron la sincronizó a las 13:14 (1.er intento, 7 s, 0 créditos: 3 días, 3 canales, 5 páginas de entrada). Incumplía la regla de no tocar DNI GYM: en la versión b4fd58a3 ya **nunca se elige una propiedad automáticamente** (GA4 y Search Console), se añadió «Dejar de usar esta propiedad» con borrado opcional, y los trabajos revalidan la selección. Se desmarcó la propiedad desde el panel con borrado: consulta de solo lectura en D1 → 0 filas en `ga4_daily_metrics`/`ga4_period_totals`/`ga4_top_rows`, 0 propiedades elegidas, 0 trabajos pendientes; auditoría `integration.ga4_property_deselect` con `dataPurged: true` |
| Panel con cifras de una propiedad propia | BLOQUEADO (falta propiedad) | hace falta una propiedad de GA4 de DNI Growth con la etiqueta instalada en dnigrowth.com |
| Desconectar con revocación, `invalid_grant`, roles, aislamiento, cron, dejar de usar con purga | VERIFICADO SOLO EN LOCAL | `analytics.test.ts` (13): token nunca en claro, sobres intercambiados ilegibles, usuarios del periodo leídos de GA4 (no suma diaria), propiedad sin acceso no se elige ni se sincroniza, `invalid_grant` → volver a conectar, purga, 0 créditos |
| Política de privacidad completa (incluye datos de usuario de Google y uso limitado) | VERIFICADO EN PRODUCCIÓN (pendiente de revisión jurídica) | versión 88f00104: 13 apartados. Responsable del tratamiento completado desde la configuración legal centralizada (ver fila siguiente) |
| Configuración legal centralizada (Aviso legal, Privacidad, Condiciones) | VERIFICADO EN PRODUCCIÓN (pendiente de revisión jurídica) | versión 74c3b3ef, publicada tras la aprobación expresa de la titular de los datos visibles (2026-11-18); correo mostrado `privacidad@dnigrowth.com` (Email Routing) a elección de la titular. Producción: las 3 páginas 200 sin cookies; NIF/NIE y domicilio presentes solo en aviso legal y privacidad (0 en portada, `llms.txt` y sitemap); `mailto:`/`tel:` correctos; sin desbordamiento a 375 px. Detalle técnico: identidad del titular en `apps/web/legal/legal-identity.local.json` (excluido de git: el repositorio es público) e inyectada al compilar por `legal/legal-identity.ts`; la compilación de producción falla si falta y si queda un marcador sin sustituir; en CI se compila con un aviso visible «no configurado». NIF/NIE y domicilio solo aparecen en `/legal/aviso-legal` y `/legal/privacidad` (no en la portada, JSON-LD, `llms.txt`, sitemap, API ni registros). `wrangler dev`: las 3 páginas 200, sin cookies, `mailto:`/`tel:` correctos, sin desbordamiento a 375 px; enlaces legales en el pie de la portada, registro, inicio de sesión y panel |
| Condiciones de uso (`/legal/condiciones`) | VERIFICADO EN PRODUCCIÓN (pendiente de revisión jurídica) | nueva: servicio, cuenta, plan gratuito y **planes de pago no contratables** mientras `BILLING_ENABLED=false`, uso aceptable, contenido e IA, terceros, responsabilidad, baja por correo, cambios y ley aplicable; el registro remite a ellas |
| Permisos declarados en Google Auth Platform | VERIFICADO EN PRODUCCIÓN | «Acceso a los datos»: `openid`, `userinfo.email`, `webmasters.readonly`, `analytics.readonly` con justificación guardada; ver [GOOGLE_VERIFICATION.md](GOOGLE_VERIFICATION.md) |
| Search Console tras compartir el código con GA4 | VERIFICADO EN PRODUCCIÓN | versión bfe01bbc: `/search-console` 200, conexión `connected`, propiedad `https://dnigrowth.com/` conservada, sin token ni sobre en la respuesta |

## F3 — Biblioteca de prompts GEO (nuevo, [ADR 0012](adr/0012-biblioteca-prompts-geo.md))
| Elemento | Estado | Prueba |
|---|---|---|
| Migración 0010 `tracked_prompts` + límite `trackedPrompts` por plan | VERIFICADO EN PRODUCCIÓN | copia previa `backups/dni-growth-db-pre-0010-20261118-1519.sql`; migración aplicada; consulta de solo lectura: límites 10/50/150/400/1500 y 0 filas |
| API (listar, crear pregunta × motor, editar, pausar, archivar, restaurar, sugerencias, exportar CSV/JSON) | VERIFICADO SOLO EN LOCAL | `geo.test.ts` (13 tests): duplicados normalizados, validación de motor/idioma/país, limpieza de caracteres de control y bidi, límite del plan y guarda en la misma transacción, roles (lector/analista no escriben), aislamiento entre organizaciones (404), CSV contra inyección de fórmulas, sugerencias sin inventar ni usar la calle; tabla añadida a la guarda estática de SQL |
| Pantalla «AI Visibility (GEO)» | VERIFICADO EN PRODUCCIÓN (solo lectura) | versión 34d73cb4: carga sin errores de consola ni desbordamiento; catálogo de 6 motores con estado (API oficial / sin API, manual), aviso de que no hay muestreo, uso 0/50, biblioteca vacía. **No se crearon preguntas en producción**: la única marca de la organización de la titular es DNI GYM, que no se toca, y el plan solo admite una marca |
| Preguntas en producción (marca DNI Growth) | VERIFICADO EN PRODUCCIÓN | organización «DNI Growth» (separada de DNI GYM): 8 preguntas Gemini es-ES/ES (4 sugerencias aceptadas + 4 manuales), uso 8/10; las sugerencias se añaden todas (comprobado tras recargar) |

## F3 — Monitor GEO con Gemini gratuito (nuevo, [ADR 0013](adr/0013-monitor-geo-gemini-gratis.md))
| Elemento | Estado | Prueba |
|---|---|---|
| Migración 0011 `ai_response_samples` | VERIFICADO EN PRODUCCIÓN | copia previa `backups/dni-growth-db-pre-0011-20261118-1608.sql`; aditiva; tabla en la guarda estática de SQL multitenant |
| Trabajo `geo_sample` (cola + outbox), topes diarios 40/organización y 150/plataforma, auditoría `geo.sample_run` | VERIFICADO EN PRODUCCIÓN | `geomonitor.test.ts` (17 tests). Producción: trabajos completados con eventos; contador «Hoy: N de 40» actualizado por cada llamada |
| Modelo configurable `GEMINI_MODEL=gemini-3.8-flash` + respaldo `GEMINI_FALLBACK_MODEL=gemini-3.5-flash-lite` (ambos nivel gratuito, sin facturación vinculada) | VERIFICADO EN PRODUCCIÓN | a petición de la titular. `gemini-2.5-flash-lite` → 404 para esta clave (registrado). `gemini-3.8-flash` con búsqueda → 429 de cuota cero → se repite sin búsqueda; con 503 «high demand» → 2 reintentos y respaldo. Muestras correctas guardadas con `model=gemini-3.5-flash-lite`, `grounded=0`, método `gemini-api:generateContent:v1` |
| Respuestas sin búsqueda etiquetadas; tasa de citas solo sobre respuestas con búsqueda; «Fuente» con los modelos que respondieron | VERIFICADO EN PRODUCCIÓN | pantalla: «1 de 3 · 33 % · observado», citas «—» con explicación, desglose por intención, periodo y fuente; sin errores de consola |
| Paradas seguras | VERIFICADO SOLO EN LOCAL | 404/401/403: 1 llamada y fallo definitivo; 3 errores temporales seguidos: `gemini_unavailable`; cuota agotada también en el respaldo: `gemini_quota`; extracto del error de Google ≤ 300 caracteres sin claves |
| Sondeo de progreso tras pulsar «Muestrear ahora» (también Search Console y Analytics) | VERIFICADO EN PRODUCCIÓN | antes la barra se quedaba en 0 % porque el sondeo solo se encadenaba desde la carga inicial; ahora sigue a los datos actuales (`useApi`) |
| Limitación conocida | — | con el nivel gratuito no hay búsqueda de Google para los modelos 3.x: las respuestas reflejan el conocimiento del modelo, sin fuentes. El nivel gratuito sufre saturación (503) en horas punta; lo pendiente se muestrea en la siguiente ejecución |

## F3 — Recomendaciones GEO explicables, intervalos e informes ([ADR 0014](adr/0014-ia-gratuita-y-recomendaciones-geo.md))
| Elemento | Estado | Prueba |
|---|---|---|
| Visibilidad comparable con intervalo de Wilson al 95 % (global, por intención y por competidor) | VERIFICADO EN PRODUCCIÓN | marca DNI Growth: «2 de 7 · 28,6 % · margen 95 %: 8–64 %»; `geo-recs.test.ts` comprueba valores de referencia (2/7 → 0,082–0,641) |
| Recomendaciones deterministas (sin IA ni coste): hueco observado → página existente / nueva / todo el sitio, con prueba, método y limitaciones | VERIFICADO EN PRODUCCIÓN | `GET /brands/:id/geo/recommendations`: 7 recomendaciones basadas en 7 respuestas y la auditoría de 5 páginas; las preguntas de marca apuntan a la portada; botón «Crear borrador» rellena Content Studio. `reports.test.ts` verifica 0 llamadas de red |
| Informe de rendimiento exportable (pantalla «Informes», JSON, CSV, PDF por impresión) | VERIFICADO EN PRODUCCIÓN | versión `b9cf00ee-01f9-4f00-a6a0-c1d17d0e12a1`: CSV 200 `text/csv; charset=utf-8`, `attachment; filename="informe-dnigrowth.com-2026-11-18.csv"`, 26 líneas con fuente, periodo, tipo de medida y nota por fila; Search Console y Analytics «not_connected» (correcto: no conectados en esta org); estilos de impresión activos (menú y cabecera ocultos, tema claro); sin desbordamiento a 390 px |
| CSV contra inyección de fórmulas, exportación auditada (`report.export`) y limitada (30/h), aislamiento entre organizaciones | VERIFICADO SOLO EN LOCAL | `reports.test.ts` (6 tests) |
| Pantalla GEO a 390 px | VERIFICADO EN PRODUCCIÓN | antes 757 px de ancho por un `sr-only` absoluto de la tabla; ahora 390 = 390; enlaces con color de texto accesible (#3f6212) |

## F5 — Captación de leads y CRM (nuevo, [ADR 0015](adr/0015-captacion-leads-crm.md))
| Elemento | Estado | Prueba |
|---|---|---|
| Migración 0013 (`lead_forms`, `leads`, `lead_events`, `crm_tasks`, límite `leadForms` por plan) | VERIFICADO EN PRODUCCIÓN | copia previa `backups/dni-growth-db-pre-0013-20261118-2155.sql`; aditiva; tablas en la guarda estática de SQL multitenant |
| Formulario de contacto real en dnigrowth.com (con y sin JavaScript) → CRM de la organización «DNI Growth» | VERIFICADO EN PRODUCCIÓN | envío desde la portada con UTM de prueba → mensaje «Gracias…»; contacto guardado con UTM `verificacion/prueba/crm-e2e`, página sin parámetros, consentimiento (texto y fecha); aviso a la titular por email `accepted` **sin datos de la persona**. El contacto de prueba se marcó como prueba y después se borró (200; quedan 0) |
| Antispam sin cookies ni terceros (campo trampa, tiempo mínimo, enlaces, límites por IP/formulario/día) y webs autorizadas | VERIFICADO EN PRODUCCIÓN | campo trampa → «gracias» pero no se guarda (contador `spam_blocked`=1); sin consentimiento → 422 `consent_required`; origen no autorizado → 403 y preflight sin cabeceras CORS; el resto de la API sigue exigiendo CSRF (403) |
| Deduplicación por email, historial completo, etapas, valor, responsable, notas y tareas | VERIFICADO EN PRODUCCIÓN (etapa, tareas, prueba) · LOCAL (resto) | historial `submitted → updated → stage_changed → task_created ×2`; `crm.test.ts` (13) y `core/crm.test.ts` (5) |
| Roles (solo propietario, administración y marketing ven contactos; solo propietario/administración borran), aislamiento entre organizaciones | VERIFICADO SOLO EN LOCAL | `crm.test.ts`: editor/analista/lector 403; responsable sin acceso al CRM → 422; otra organización 404 en leer, cambiar, exportar y borrar |
| Exportación CSV (auditada, contra fórmulas) y derecho de supresión | VERIFICADO EN PRODUCCIÓN | CSV 200 `contactos-2026-11-18.csv`; borrado 200 con auditoría `lead.erase` solo con ids |
| Política de privacidad actualizada (formulario de contacto, plazos y formularios de clientes como encargado) | VERIFICADO EN PRODUCCIÓN | `/legal/privacidad#contacto` |
| Borrado de un contacto cancela su respuesta automática pendiente | VERIFICADO EN PRODUCCIÓN | tras borrar el contacto de prueba, su envío programado pasó a `dead` / `lead_erased` y se eliminó la copia cifrada (consulta de estado sin datos personales) |
| Pendiente F5 | NO IMPLEMENTADO | dominio propio por cliente para las landings (Cloudflare for SaaS, puede tener coste) y avisos por WhatsApp (verificación de empresa en Meta y conversaciones de pago) |

## F5 — Landing pages por bloques · F7 — Tests A/B · F5 — Automatizaciones de seguimiento (nuevo, [ADR 0016](adr/0016-landings-ab-automatizaciones.md))
| Elemento | Estado | Prueba |
|---|---|---|
| Migración 0014 (`landing_pages`, `landing_versions`, `landing_stats_daily`, `crm_automations`, `crm_automation_runs`, `leads.landing_id/landing_variant`, límite `landingPages` 1/5/20/50/200) | VERIFICADO EN PRODUCCIÓN | copia previa `backups/dni-growth-db-pre-0014-20261118-235930.sql`; aditiva; tablas añadidas a la guarda estática multitenant |
| Constructor por bloques (portada, ventajas, texto, preguntas, llamada a la acción, formulario), SEO, color y modo; versiones con bloqueo optimista y restauración | VERIFICADO EN PRODUCCIÓN | landing «Prueba E2E (test)» creada desde la plantilla; versión 2 «Variante B (prueba)» guardada desde la interfaz; contenido solo texto (todo se escapa), solo enlaces `https://` o `#formulario` |
| Vista previa privada y publicación en `dnigrowth.com/l/<organización>/<slug>` | VERIFICADO EN PRODUCCIÓN | vista previa 200 con `noindex`, banner y `form-action 'none'`; publicada → página pública con CSP con nonce, 1 solo script, sin cookies, sin desbordamiento a 572 px; despublicada → 404 |
| Formulario del CRM en la landing con UTM y atribución a la landing | VERIFICADO EN PRODUCCIÓN | envío real desde la landing → contacto con UTM `verificacion/prueba/landing-e2e`; visita 1 y conversión 1 en la variante A (medición observada, sin robots ni HEAD) |
| Test A/B (hipótesis obligatoria, reparto 5–95 %, asignación estable por conexión sin cookies, prueba z de dos proporciones, mínimos de 100 visitas por variante y 10 conversiones, avisos de «mirar demasiado») | VERIFICADO EN PRODUCCIÓN (iniciar, medir, detener) · LOCAL (reparto, promover B) | test iniciado desde la interfaz con la versión 2; veredicto «Aún sin datos suficientes»; detenido. `landings.test.ts` (40 conexiones: misma variante al repetir, ambas variantes vistas, promover B) y `core/landing.test.ts` |
| Respuesta automática al contacto nuevo (asunto/mensaje con `{nombre}`, «responder a» propio, horas de silencio en hora de Madrid, tope 50/día, una sola vez por contacto, nunca con spam) | VERIFICADO EN PRODUCCIÓN (programación en horas de silencio) · LOCAL (envío inmediato) | contacto enviado a las 00:09 → ejecución `scheduled` hasta las 08:00 de Madrid; pruebas locales: un solo email aunque reenvíe, nada con spam, nada si está desactivada |
| Tarea automática de seguimiento para el equipo | VERIFICADO EN PRODUCCIÓN | tarea «Llamar o escribir al nuevo contacto» con vencimiento a 24 h creada al llegar el contacto |
| Roles y aislamiento | VERIFICADO SOLO EN LOCAL | editor edita pero no publica (403); analista solo lee; otra organización 404; límite de plan 402; automatizaciones solo con `forms:manage` |
| Limpieza de la prueba en producción | HECHO | test detenido, landing despublicada (404) y archivada (0 de 1 usadas), automatizaciones desactivadas y contacto de prueba borrado |

## Módulos de crecimiento sin coste (nuevo, [ADR 0017](adr/0017-modulos-crecimiento-sin-coste.md))
Versión `75a82608`, migración 0015 aplicada con copia previa `backups/dni-growth-db-pre-0015-20261119.sql` (aditiva, 42 sentencias; tablas nuevas en la guarda estática multitenant). Pruebas E2E del 2026-11-19 en la organización «DNI Growth»; los datos de prueba se borraron después.

| Elemento | Estado | Prueba |
|---|---|---|
| SEO técnico: comparación entre auditorías (nuevos, resueltos, persistentes, delta de salud), estado por incidencia, CSV | VERIFICADO EN PRODUCCIÓN | `/seo/overview` y `/seo/compare` → 200 con la auditoría real de dnigrowth.com; `growth.test.ts` |
| Keywords: consultas reales de Search Console con intención y oportunidades, términos del sitio, lista guardada, CSV; **sin volumen, CPC ni dificultad inventados** (marcados «no disponible») | VERIFICADO EN PRODUCCIÓN | `/keywords/overview` → 200; palabra clave de prueba creada y borrada |
| Competencia: lectura educada (robots.txt, 30/día, anti-SSRF) y huecos de términos | VERIFICADO EN PRODUCCIÓN | `example.com` → 201; `127.0.0.1` → 422 `unsafe_url` |
| Autoridad / backlinks: registro manual o CSV, comprobación de enlace vivo/perdido/bloqueado, límite por plan | VERIFICADO EN PRODUCCIÓN | página de ayuda de iana.org → enlace a `/domains` **vivo**, ancla «Domains». Limitación: un Worker no puede leer páginas de su propia zona (dnigrowth.com → HTTP 522), así que esas comprobaciones muestran «error» |
| Automatizaciones (contacto nuevo, cambio de etapa, tarea vencida → crear tarea, mover etapa, asignar, avisar al equipo sin datos personales, webhook firmado con reintentos y cola muerta) y simulación | VERIFICADO EN PRODUCCIÓN (reglas, tarea, simulación, límite 402) · LOCAL (firma, reintentos, cola muerta) | regla creó la tarea «[PRUEBA E2E] Llamar en 1 h»; tercera regla en Free → 402; la simulación solo coincidió tras «Ganado» con valor 1.500 |
| Atribución primer contacto por origen, campaña, landing o formulario (CSV) | VERIFICADO EN PRODUCCIÓN | contacto de prueba excluido; avisos «valor declarado, no cobro verificado», sin ROAS |
| Ads sin gasto: borradores, anuncios, envío, aprobación con separación de funciones, Spend Guardian (interruptor de corte activo por defecto), exportación con UTM | VERIFICADO EN PRODUCCIÓN | sin anuncios → bloqueado; aprobación bloqueada por interruptor y tope; con tope → aprobada; exportación con `utm_source=meta&utm_medium=paid_social&utm_campaign=prueba-e2e-navidad`; archivada y Guardian restablecido |
| Medios (derechos confirmados, lista blanca MIME + bytes mágicos, 5/15 MB) | VERIFICADO EN PRODUCCIÓN | sin derechos 422, archivo falso 415, PNG 201 servido con `nosniff`; borrado |
| Estudio de vídeo en el navegador (escenas, subtítulos SRT, render MP4/WebM sin coste de servidor) | VERIFICADO EN PRODUCCIÓN | MP4 720×1280, 10 s, 131.705 bytes; SRT correcto; proyecto archivado |
| Agencia: organizaciones cliente (Agency 50; Pro 0 desde ADR 0018), herencia del plan de la agencia, marca blanca (nombre, logo, color, pie de informes) | VERIFICADO EN PRODUCCIÓN (límites por plan) · LOCAL (crear cliente, herencia, marca) | con Pro → `clientOrgs` 5 y marca blanca 200; con Agency → 50; con Free → 0. Dominio propio por cliente: bloqueado por coste |
| Panel: KPIs con fuente o acción siguiente (tráfico orgánico, visibilidad IA, ingresos atribuidos, plan de anuncios) | VERIFICADO EN PRODUCCIÓN | visibilidad IA 29 % observada; resto con acción («Conectar Search Console», «Ver el CRM», «Preparar una campaña») |
| Menú sin etiquetas «pronto»; rutas antiguas `/m/<módulo>` redirigen | VERIFICADO EN PRODUCCIÓN | capturas de la app |

## Stripe en modo prueba: planes que se activan de verdad
| Paso (2026-11-19, organización «PRUEBA Stripe planes (modo test)», cliente de prueba sin datos personales, cobro por factura sin tarjeta) | Estado | Prueba |
|---|---|---|
| Crear suscripción Starter 39 € | VERIFICADO EN PRODUCCIÓN (modo test) | webhook `evt_1UdJZT…` → plan `starter`, landings 5, reglas 10 |
| Cambiar a Growth 89 € | VERIFICADO EN PRODUCCIÓN (modo test) | `evt_1UdJbu…` → `growth`, 3 asientos, landings 20, reglas 30 |
| Cambiar a Pro 179 € | VERIFICADO EN PRODUCCIÓN (modo test) | `evt_1UdJcy…` → `pro`, 10 asientos, 5 clientes, marca blanca |
| Cambiar a Agency 349 € | VERIFICADO EN PRODUCCIÓN (modo test) | `evt_1UdJdq…` → `agency`, 25 asientos, 50 clientes |
| Cancelar | VERIFICADO EN PRODUCCIÓN (modo test) | `evt_1UdJeK…` → `free/canceled`, límites Free |

## Stripe en real (cuenta «DNI Growth-IA», desde el 2026-11-23)
| Elemento | Estado | Prueba |
|---|---|---|
| Clave real guardada por la titular con `wrangler secret put` (nunca pasó por el chat) | VERIFICADO EN PRODUCCIÓN | ajuste `stripe_account_live`: «DNI Growth-IA», `chargesEnabled: true`, `detailsSubmitted: true`, comprobado 2026-11-23 22:35 UTC |
| Sincronización automática en modo real: 4 productos × mensual/anual, portal de cliente y webhook firmado (secreto cifrado) | VERIFICADO EN PRODUCCIÓN | ajustes `stripe_catalog_signature_live` (v3, 9 eventos), `stripe_portal_config_live` (`bpc_…`), `stripe_webhook_endpoint_live` → `https://dnigrowth.com/api/v1/webhooks/stripe` |
| IVA | VERIFICADO EN PRODUCCIÓN | `stripe_tax_mode_live = automatic`: la cuenta real tiene Stripe Tax activo (comisión aproximada del 0,5 % por cobro; decisión con el gestor en [BLOQUEOS §3](BLOQUEOS.md)) |
| Pago abierto al público (`BILLING_ENABLED="auto"`) | VERIFICADO EN PRODUCCIÓN | `GET /api/v1/public/pricing-status` → `{"paymentsOpen":true}` (2026-11-24) |
| Primer cobro real | SIN DATOS | no se ha hecho ningún pago real (prohibido usar tarjetas de prueba en producción); el circuito completo se probó en modo prueba |

## Cada plan abre lo que vende /precios y reconciliación con Stripe (nuevo, [ADR 0024](adr/0024-planes-y-reconciliacion-stripe.md))
| Pieza | Estado | Prueba |
|---|---|---|
| Tabla de `/precios` = módulos que abre cada plan (fila a fila) y límites ≥ lo vendido | VERIFICADO EN PRODUCCIÓN | `plan-access.test.ts` y `plan-modules.test.ts`; `/precios` en producción muestra «Google Search Console (solo lectura)» y «Google Analytics 4 (solo lectura)»; la portada marca Analytics como «Starter» (2026-11-24) |
| El plan se abre solo con el pago confirmado (pagado / prueba / pendiente) | VERIFICADO SOLO EN LOCAL | `stripe.test.ts` «Money safety»: prueba gratuita en cualquier orden y adeudo bancario pendiente; en producción aún no hay cobros reales |
| Reconciliación horaria con Stripe (solo lecturas) | VERIFICADO EN PRODUCCIÓN | cron desplegado: ajuste `billing_reconcile_last` = 2026-11-24 00:31 UTC; sin correcciones necesarias (1 suscripción activa coherente, 1 cancelada en Free); pruebas de aviso perdido, renovación, cancelación, suscripción ajena y límite horario |
| `POST /orgs/:id/billing/sync` al volver de Checkout | VERIFICADO EN PRODUCCIÓN (sin sesión) y EN LOCAL (con sesión) | sin sesión → 403; en local, organización Free: «Comprobando el pago con Stripe…» y luego «Stripe aún está confirmando el pago» (no «Plan activado»), sin errores en consola |
| Inicio de sesión con Google con los permisos registrados | VERIFICADO EN PRODUCCIÓN | `GET /api/v1/auth/google/start` → 302 con `scope=openid+email` |

## Módulos por plan, uso justo de IA y consola de plataforma (nuevo, [ADR 0018](adr/0018-modulos-por-plan.md))
| Pieza | Estado | Prueba |
|---|---|---|
| Matriz plan × módulo aplicada por la API (402 `plan_required`; DELETE nunca bloqueado) | VERIFICADO EN PRODUCCIÓN | `plan-modules.test.ts` (cada plan × módulo); Stripe test 2026-11-19 con «Ver como cliente»: Starter → Backlinks bloqueado «desde Growth», Landings abierto; Pro → Ads abierto, Agencia bloqueada «desde Agency»; Agency → «0 de 50 organizaciones cliente»; cancelada → Free, Landings bloqueado «desde Starter» |
| Uso justo de IA por plan (10/60/150/300/600 al día, caché no cuenta) | VERIFICADO SOLO EN LOCAL | test «fair use per plan» → 429 `ai_plan_daily_limit` sin cobrar créditos |
| Consola de plataforma `/app/admin` (resumen, organizaciones, usuarios, facturación, IA, actividad), adaptada a móvil | VERIFICADO EN PRODUCCIÓN | 2 usuarios, 3 organizaciones, 1 suscripción en modo test (MRR 39 € etiquetado «datos de prueba»); 404 para no administradores (test) |
| Asignación interna de plan auditada (`platform.plan_assign`, 409 si factura Stripe) | VERIFICADO EN PRODUCCIÓN | org «DNI Growth» en Agency interno; tests de auditoría y 409 |
| URL canónica: 301 de workers.dev, http, `/index.html`, `.html` y barra final a `https://dnigrowth.com` | VERIFICADO EN PRODUCCIÓN | `curl -I` → 301; archivos de verificación de Google/Bing y `/api` siguen respondiendo |
| Favicon en buscadores (`/favicon.ico` 48×48, SVG, PNG 192) en todas las páginas | VERIFICADO EN PRODUCCIÓN | 200 en los tres; `<link rel="icon">` en landing, app y legales |
| Agencia en Pro | SUSTITUIDO | ahora solo Agency (migración 0016: `clientOrgs` de Pro = 0) |
| El cliente solo ve lo de su plan: el menú ya no lista los módulos de planes superiores (antes salían con candado) y el Command Center no ofrece tarjetas de módulos no incluidos. Se añade el enlace «Plan X · Mejorar plan» | VERIFICADO EN PRODUCCIÓN | versión `d7859be4`, 2026-11-19, con «Ver como cliente». Org Gratis: 13 apartados base y tarjetas «Tráfico orgánico» y «Contactos». Org Growth: sin Ads ni Agencia. `/ads` en Gratis → bloqueo «Disponible desde el plan Pro». Tests: `plan-access.test.ts` (menú por plan, código de plan manipulado → gratis) y `plan-modules.test.ts` (org nueva = free, no admin; tarjetas por plan) |
| «Desconectar» Google en una organización ya no revoca el permiso de la cuenta de Google si otra conexión lo usa (otra organización o el otro módulo). Antes Google retiraba el permiso entero y rompía las demás conexiones | VERIFICADO SOLO EN LOCAL | test «disconnecting one organisation never revokes a Google grant another organisation still uses»: la org B sigue `connected`, 0 llamadas de revocación y el registro de auditoría lo indica. La última conexión sí revoca. Política de privacidad y página de eliminación de datos actualizadas (publicadas, versión `aa57211b`) |

## Control Center de plataforma, cuotas por plan e «IA DNI Growth» (nuevo, [ADR 0019](adr/0019-control-center-plataforma.md))
Migración aditiva 0017 aplicada en remoto el 2026-11-20 con copia previa `backups/pre-0017-platform-20261120-0128.sql`. Pruebas en producción hechas con la cuenta de la titular en **acceso provisional** (aún sin vincular), sobre la org de prueba `PRUEBA Stripe planes` y la consola. No se tocó DNI GYM.

| Pieza | Estado | Prueba |
|---|---|---|
| Vinculación de la propietaria con código de un solo uso (solo hash en D1, 30 min, `owner_exists`) | VERIFICADO SOLO EN LOCAL | `platform.test.ts`: código válido, reutilizado, caducado, segundo propietario → 409. En producción falta que la titular ejecute `node scripts/platform-claim.mjs` |
| TOTP + 10 códigos de recuperación, sin reutilización (UPDATE condicional) | VERIFICADO SOLO EN LOCAL | `platform.test.ts` (mismo código dos veces → rechazado; recuperación de un uso); `totp.test.ts` con vectores RFC 6238 |
| Step-up de 15 min para acciones críticas; acceso provisional solo lectura | VERIFICADO EN PRODUCCIÓN | suspender la org de prueba → **401 `platform_claim_required`** y la org siguió `active`. Pantalla Seguridad muestra «Vincula tu cuenta de propietaria» |
| Consola solo para personal (404 al resto; 401 sin sesión) | VERIFICADO EN PRODUCCIÓN | `curl` sin sesión: `/api/v1/admin/overview`, `/admin/ops`, `/platform/session` → 401; test de 404 para cliente y de mínimo privilegio del rol analista |
| Ficha de organización (equipo con email enmascarado, plan, créditos, IA hoy, soporte, acciones) | VERIFICADO EN PRODUCCIÓN | «Gestionar» en «Demo verificación Google»: `i***@gmail.com`, IA hoy 0/150, 1550 créditos |
| Suspender (423 sin motivo visible), borrar con 30 días para restaurar (410), restaurar, renombrar | VERIFICADO SOLO EN LOCAL | `platform.test.ts`: suspend/delete/restore, la propietaria borra y restaura su propia org. En producción bloqueado hasta la vinculación (comprobado arriba). Purgado definitivo: NO IMPLEMENTADO (decisión aparte) |
| Soporte temporal 1–24 h, solo lectura, revocable | VERIFICADO SOLO EN LOCAL | `platform.test.ts`: el soporte lee pero un POST → 403 |
| Topes de IA por organización, por usuario y de imágenes; liberación si falla; tope personalizado con caducidad | VERIFICADO SOLO EN LOCAL | `ai.test.ts` (growth 60/usuario → mejora a Pro 100; cuota liberada en fallo); `platform.test.ts` (override de límites) |
| Ajuste de créditos idempotente (nunca saldo negativo) | VERIFICADO SOLO EN LOCAL | `platform.test.ts`: misma clave → `duplicate:true`; saldo negativo → 409 |
| Parada global de IA sin desplegar | VERIFICADO EN PRODUCCIÓN (lectura) | `/admin/ai/usage` → `halt: null`, interruptor visible; activar requiere vinculación. Test: con parada → la IA del cliente responde no disponible y no cobra |
| Uso y avisos del cliente (`/orgs/:id/usage`, 75/90/100 %, mejora de plan, banner) | VERIFICADO EN PRODUCCIÓN | org de prueba Free: 7 contadores reales (IA org 0/10, IA usuario 0/10, créditos 0/50, auditorías 0/3, marcas 0/1, personas 1/1 «Completo», formularios 0/1); sin banner porque nada pasa del 75 % (el asiento único no avisa a diario) |
| «IA DNI Growth»: el cliente no ve proveedor, modelo ni coste | VERIFICADO SOLO EN LOCAL | `scrub.test.ts`, `openrouter.test.ts` («customers never see which provider»), `ai.test.ts` (`provider: dni_ai`, sin `model`); `/ai/provider-status`, `/ai/models`, `/ai/preferences` → 404 para clientes. GEO conserva «Gemini» como fuente de la métrica, sin id de modelo |
| BI de IA (7 días con días a cero, por motor y por plan; hoy por organización) | VERIFICADO EN PRODUCCIÓN | gráfico con datos reales: 13 consultas el 18-nov, 2 el 19-nov; motores reales solo en la consola |
| Operaciones (trabajos atascados, fallos, outbox, webhooks, recuentos) y auditoría con email enmascarado | VERIFICADO EN PRODUCCIÓN | `/admin/ops`: 5 orgs, 3 usuarios, 0 atascados; trabajos 7 días (ga4_sync 3, geo_sample 5, gsc_sync 3, site_analysis 3); `/admin/audit` 200. R2/métricas del Worker: NO IMPLEMENTADO (requiere token) |
| Versión móvil | VERIFICADO EN PRODUCCIÓN | 375×812 y 768×1024 (navegador integrado): sin scroll horizontal (`scrollWidth` = ancho), campos a 16 px, menú como diálogo que bloquea el fondo y se cierra con Escape, botón de menú de 44 px; la tabla de planes se desplaza dentro de su caja; tema aplicado antes de pintar (`/theme-init.js` 200) |

## Recorrido hallazgo → borrador → exportación, fallos B1–B15 y blog propio (nuevo, [ADR 0020](adr/0020-recorrido-hallazgo-borrador-y-blog.md) · [mapa T01–T16](roadmap/ESTADO.md))
Versión `fe8d5379` (verificación funcional sobre `92dc1ff6`, mismo código de la web); migración 0018 aditiva (`site_blog_posts`) aplicada con copia previa `backups/dni-growth-db-pre-0018-20261123-0229.sql`. Pruebas del 2026-11-23 en producción con la cuenta de la titular, en la organización «DNI Growth».

| Elemento | Estado | Prueba |
|---|---|---|
| Auditoría con tipo de página, peso (las legales al final), horas estimadas y «Potencial orgánico» (derivada) | VERIFICADO EN PRODUCCIÓN | auditoría de dnigrowth.com: 6 páginas en 16 s, salud 96/100, potencial 55/100 «medio»; las 2 mejoras «Solo páginas legales» quedan en los puestos 4 y 5; «~0,25 h estimadas» |
| og:image real (formato y tamaño) | VERIFICADO EN PRODUCCIÓN | con la nueva PNG 1200×630 la auditoría no genera `og_image_format`; con SVG sí (`journey.test.ts`) |
| Respuestas no HTML fuera de las páginas | VERIFICADO SOLO EN LOCAL | `journey.test.ts` (feed RSS omitido como `not_html`; llms.txt revisado aparte) |
| Informe de auditoría y brief por hallazgo (MD/HTML, todos los planes) | VERIFICADO EN PRODUCCIÓN | `/crawls/e3eab7d6…/export?format=html` 200 `text/html`, adjunto, CSP `default-src 'none'`, sin `<script>`; MD 200; brief `site_sparse` 200 con «BORRADOR NO APROBADO» |
| Borrador de corrección desde un hallazgo (sin IA, 0 créditos, idempotente) | VERIFICADO EN PRODUCCIÓN | «Crear borrador de corrección» → `/content/438a4f06…` con origen, evidencia y panel «Quedan 3 campo(s) por completar o verificar. Impide aprobar.» |
| Comprobaciones antes de aprobar y confirmación auditada | VERIFICADO SOLO EN LOCAL | `journey.test.ts` (422 `draft_checks_failed` → 422 `draft_checks_ack_required` → 200 con `acknowledgedChecks` en el registro), `content.test.ts` |
| Borrador manual sin IA | VERIFICADO SOLO EN LOCAL | `journey.test.ts` (0 créditos, sin proveedor) |
| B1 Asesor: abrir y cambiar de conversación sin pantalla en blanco | VERIFICADO EN PRODUCCIÓN | dos conversaciones abiertas y salida a Auditorías: sin `role="alert"` y 0 errores en consola; `advisor.test.tsx` con `scrollIntoView` que devuelve Promise |
| B2 Contención de fallos por módulo | VERIFICADO SOLO EN LOCAL | `advisor.test.tsx` (Reintentar, vuelta al Command Center, sin datos del error) |
| B13 Auditar un dominio de una marca existente | VERIFICADO EN PRODUCCIÓN | «Este dominio ya pertenece a la marca DNI Growth: la auditoría se guardará allí»; evento «El perfil de marca ya estaba confirmado: no se sobrescribe» |
| Sin desbordamiento horizontal en borradores y auditoría | VERIFICADO EN PRODUCCIÓN | 1024 px y 375 px: `scrollWidth` = ancho visible (antes 896 > 737 por la tabla de evidencia) |
| `/blog` funcional, alimentado por Content Studio | VERIFICADO EN PRODUCCIÓN | `/blog` 200 con «Todavía no hemos publicado artículos» y JSON-LD `Blog`; `/blog/no-existe` 404 `noindex`; `/blog.html` y `/blog/` → 301 `/blog`; publicar/retirar solo aprobados de la organización del sitio: `site-blog.test.ts` |
| Sitemap dinámico | VERIFICADO EN PRODUCCIÓN | `/sitemap.xml` 200 con 6 URLs (incluye `/blog`); los artículos publicados se añaden con `lastmod` (`site-blog.test.ts`) |
| RSS del blog | VERIFICADO EN PRODUCCIÓN | `/blog/feed.xml` 200 `application/rss+xml` |
| og:image PNG 1200×630 | VERIFICADO EN PRODUCCIÓN | `/og-dni-growth.png` 200 `image/png` 214 556 B; `og:image:width/height/alt` y `twitter:image` en la portada |
| `llms.txt` al día | VERIFICADO EN PRODUCCIÓN | 200, incluye informe, borradores desde hallazgos, Content Studio y blog |
| Sin códigos internos en la interfaz ni en integraciones | VERIFICADO SOLO EN LOCAL | `ui-guards.test.tsx`; `/integrations` sin campo de fase |

## Fase 0 de la web pública: una sola fuente, analítica sin cookies, portada, /seguridad y 404 (nuevo, [ADR 0021](adr/0021-analitica-producto-sin-cookies.md))
Desplegada. Migración `0020_product_analytics.sql` aditiva, aplicada en remoto con copia previa.

| Elemento | Estado | Prueba |
|---|---|---|
| `FEATURES` como única fuente: etiquetas de la portada, `llms.txt` (generado en el build) y marcas «Parcial» del menú | VERIFICADO SOLO EN LOCAL | `features.test.ts` (registro y `llms.txt`), `site-sources.test.tsx` (portada = registro, menú contiene cada módulo, `MenuStatus`) |
| Misma CSP y cabeceras en `_headers` y en las páginas del Worker (blog, app, 404); sin `cloudflareinsights` porque no se carga | VERIFICADO SOLO EN LOCAL | `site-pages.test.ts` |
| Analítica de producto sin cookies: `product_events` sin IP, `POST /api/v1/public/events` (lista cerrada, 2 KB, origen propio, 60/10 min por IP, bots no cuentan, GPC/DNT sin código de visitante), retención 13 meses | VERIFICADO SOLO EN LOCAL | `product-events.test.ts` |
| Eventos del servidor: `signup` (correo y Google), `onboarding_step` (correo verificado, organización creada), `gsc_connected`, `audit_started` (sin contar repeticiones idempotentes) | VERIFICADO SOLO EN LOCAL | `product-events.test.ts`. Instrumentados después: `trial_started`, `subscribed`, `upgraded`, `canceled`, `paused` (Fase 1) y `audit_teaser_viewed` (Fase 2). Sin instrumentar todavía: `cms_connected`, `first_article_published` |
| `GET /api/v1/admin/funnel` (7/30 días, solo agregados, fuente y advertencias) y tarjeta «Embudo» en la consola | VERIFICADO SOLO EN LOCAL | `product-events.test.ts` (404 sin permiso, ventanas, eventos sin instrumentar, sin códigos de visitante en la respuesta) |
| Visitantes-día en producción | VERIFICADO EN PRODUCCIÓN | `IP_HASH_SALT` guardada por la titular; 2026-11-24: 5 de 5 eventos con código de visitante (nunca la IP) |
| Portada nueva (titular, 4 beneficios, «Ya funciona hoy» con el plan de cada función, módulos como sección secundaria, sin jerga) | VERIFICADO SOLO EN LOCAL | `site-sources.test.tsx`. Precios sin tocar |
| Capturas reales y vídeo demo | NO IMPLEMENTADO | huecos preparados y ocultos; falta material real |
| `/seguridad` («Seguridad y confianza») en el sitemap y con URL canónica; familia de marcas DNI solo allí | VERIFICADO SOLO EN LOCAL | `site-pages.test.ts`, `site-sources.test.tsx` |
| 404 propia para rutas públicas desconocidas (404, `noindex`, misma CSP; `/api` y `/app` sin cambios) | VERIFICADO SOLO EN LOCAL | `site-pages.test.ts` |
| Política de privacidad: apartado «Estadística de uso, sin cookies» | VERIFICADO SOLO EN LOCAL | `legal/privacidad.html`; al ser un cambio de la política hay que avisar a los usuarios según su apartado 13 |

## Fase 2 · Activación: auditoría gratuita sin registro, bienvenida guiada y correos de ayuda (nuevo, [ADR 0023](adr/0023-activacion-fase-2.md))
Desplegada como `4c47d2b4` el 2026-11-24. Migración `0021_activation.sql` aditiva aplicada en remoto tras la copia `backups/dni-growth-db-pre-0021-20261124.sql` (610 KB).

| Elemento | Estado | Prueba |
|---|---|---|
| Auditoría gratuita sin cuenta desde la portada (hasta 5 páginas, sin IA ni créditos) | VERIFICADO EN PRODUCCIÓN | formulario de la portada con «dnigrowth.com» → `/auditoria/3d01fe03…` «Revisando…» → completada por la cola al primer intento en menos de 15 s: global 92, Técnica 100, SEO 88, GEO/AEO 78 |
| Adelanto: 3 problemas con evidencia y solución + «Y 1 problema más» + botón al alta | VERIFICADO EN PRODUCCIÓN | «Título demasiado largo» (67 caracteres), «Meta description demasiado larga» (173), «Sin datos estructurados»; enlace `/app/register?audit=3d01fe03…` |
| Comparación con un competidor | VERIFICADO EN PRODUCCIÓN | example.com → tabla «Tu web frente a example.com»: 92/71, 100/86, 88/78, 78/56; la auditoría original no cambia |
| Caché de 24 h por dominio | VERIFICADO EN PRODUCCIÓN | segundo `POST` de dnigrowth.com → `{"status":"completed","cached":true}` al instante, sin rastrear |
| Solo desde el propio dominio y solo webs públicas | VERIFICADO EN PRODUCCIÓN | `Origin` ajeno → 403; `http://127.0.0.1/` → 422 `url_not_allowed` |
| Límites por IP (6/h, 20/día) y tope global (400/día) | VERIFICADO SOLO EN LOCAL | `activation.test.ts` (no se fuerzan en producción) |
| Página `/auditoria/{id}`: `noindex, nofollow` (cabecera y meta), `no-store`, CSP sin scripts ajenos, HSTS, `nosniff` | VERIFICADO EN PRODUCCIÓN | `curl -D -`; `/auditoria/no-existe` → 404 con `noindex`; `/auditoria` → 302 a `/#auditar` |
| Móvil (375 px) | VERIFICADO EN PRODUCCIÓN | sin desplazamiento lateral (`scrollWidth = 375`), tarjetas de nota en 2 columnas; consola sin errores |
| Compartir (copiar enlace, LinkedIn, X, WhatsApp, menú nativo del móvil) | VERIFICADO SOLO EN LOCAL | enlaces presentes en producción; imagen social fija (título y descripción con la nota) |
| Alta con la auditoría: `?audit=` guarda el id, al crear la organización pasa a la cuenta, se borra el código de IP, análisis completo precargado | VERIFICADO EN PRODUCCIÓN (paso 1) · LOCAL (resto) | producción: `/app/register?audit=…` muestra «Al entrar verás el informe completo de tu web y tu plan de 30 días» y guarda `dni.pendingAudit`. Sin crear cuentas reales: recorrido completo URL → adelanto → alta → verificación → organización → bienvenida → análisis precargado probado en `wrangler dev` con D1 local y en `activation.test.ts`. Sin sesión: reclamar → 403, activación → 401 |
| Bienvenida de 6 pasos leídos de datos reales, «dejar para más tarde», modo y artículos por semana | VERIFICADO SOLO EN LOCAL | `wrangler dev`: «1 de 6 pasos hechos · 17 %», saltar y retomar, guardar modo; `activation.test.ts` (aislamiento entre organizaciones y permisos) |
| Lista de activación en el panel | VERIFICADO SOLO EN LOCAL | `wrangler dev`; se oculta cuando no queda ningún paso pendiente |
| CMS | VERIFICADO SOLO EN LOCAL (2026-11-25) | el paso «Conecta tu CMS» lleva a conectar WordPress desde Starter; en Free dice que está incluido desde Starter (`activation.test.ts`) |
| Piloto automático | NO IMPLEMENTADO | solo se guarda la preferencia; la interfaz dice que todo sigue esperando aprobación |
| Correos de ayuda a 24 h y 72 h con baja en un clic | VERIFICADO EN PRODUCCIÓN (arranque) · LOCAL (envío) | cron en producción: `lifecycle_emails_since = 2026-11-23T23:25:04Z` (solo cuentas nuevas desde entonces), 0 envíos todavía; `activation.test.ts`: una vez por persona y tipo, máximo 48 h de retraso, sin envío si no queda nada, baja firmada. Firma falsa → 400 en producción |
| Eventos `audit_started` y `audit_teaser_viewed` | VERIFICADO EN PRODUCCIÓN | `product_events`: 1 y 3 |
| Cron sin errores | VERIFICADO EN PRODUCCIÓN | `wrangler tail` 70 s: cron `outcome: ok`, 0 excepciones |
| Política de privacidad: auditoría gratuita (30 días), correos de ayuda y `dni.pendingAudit` | VERIFICADO EN PRODUCCIÓN | `/legal/privacidad` → 200 |

## Entrega 2 · Confianza, redes sociales, WordPress y herramientas gratuitas (2026-11-25, [ADR 0025](adr/0025-publicacion-externa-meta-y-wordpress.md))
Versiones `6f914e1f` (`/estado` y copias), `aec5e64b` (Meta), `a1038509` (WordPress y herramientas) `6c8906bc` (herramientas públicas, landings, comparativa y guía) y `f14057fe` (páginas que pierden clics e informe mensual). Migraciones `0022` a `0027`, todas aditivas y aplicadas tras su copia (`backups/dni-growth-db-pre-00NN-20261125.sql`).

| Elemento | Estado | Prueba |
|---|---|---|
| `/estado` con 8 comprobaciones cada 5 min e historial de 90 días; `/api/v1/public/status` | VERIFICADO EN PRODUCCIÓN | 8 en verde; `status-backup.test.ts` |
| Alerta por email a la titular a la 2.ª caída seguida y al recuperarse (nunca a otros usuarios) | VERIFICADO SOLO EN LOCAL | `status-backup.test.ts` |
| Copia diaria de D1 a R2 en la UE, 30 días, SHA-256 y registro | VERIFICADO EN PRODUCCIÓN | `backups/db/2026-11-25.sql.gz` (106.961 bytes) restaurada en local con las filas comparadas ([RESTAURACION.md](RESTAURACION.md)) |
| Auditoría propia 100/100 en cada despliegue | VERIFICADO EN PRODUCCIÓN | `pnpm deploy` → `scripts/audit-own.mjs` en verde para `a1038509` |
| Facebook e Instagram: conexión, cuentas, redacción con imagen, aprobación, publicación por cron, pausa, desconexión, retirada de permisos y borrado firmados por Meta | PARCIAL EN PRODUCCIÓN | `social.test.ts` (12). Clave de la app guardada por la titular el 2026-11-25: `/estado` → «Meta acepta las credenciales de la app». La titular puede conectar sus páginas (tiene rol en la app); para el resto de clientes falta la revisión de Meta ([BLOQUEOS §5](BLOQUEOS.md)) |
| WordPress: conectar con contraseña de aplicación (cifrada y ligada a la organización), comprobar `publish_posts`, publicar o borrador, actualizar sin duplicar, reintento tras corte sin duplicar, retirar a borrador, revocar al desconectar | VERIFICADO CONTRA WORDPRESS REAL (local) | `cms.test.ts` (11, incluye SSRF, http, roles, plan, concurrencia y aislamiento entre organizaciones) y `wordpress-live.test.ts` contra WordPress Playground (PHP 8.3, última versión de WordPress) el 2026-11-25. En producción: rutas desplegadas, migración `0024` aplicada; sin conectar todavía ninguna web de cliente |
| `/precios`: «Publicación en tu blog o CMS» Parcial (WordPress) y «Publicación programada en Facebook e Instagram» En desarrollo | VERIFICADO EN PRODUCCIÓN | `plan-access.test.ts`: cada plan que muestra la fila abre su módulo (`cms`, `social`) |
| `/herramientas` + 8 herramientas en el navegador (robots.txt y bots de IA, llms.txt, JSON-LD, FAQ, vista previa en Google, sitemap, Open Graph, valor del tráfico) | VERIFICADO EN PRODUCCIÓN | 9 páginas → 200, en `sitemap.xml`, canónicas; generador de llms.txt usado en producción sin errores de consola; `free-tools.test.ts` (9) y `free-tools-pages.test.ts` (2) |
| 4 herramientas que leen una web pública: preparada para IA (12 comprobaciones), palabras clave frente a un competidor, enlaces rotos (hasta 50) e imagen al compartir ([ADR 0026](adr/0026-captacion-guia-herramientas-publicas-iptc.md)) | VERIFICADO EN PRODUCCIÓN | dnigrowth.com → 11/11 en preparación para IA; imagen OG 1200×630 detectada; `public-tools.test.ts` (5, incluye SSRF, otro origen y límites) y `site-tools.test.ts` (9). `/estado` con 9 comprobaciones (nueva: Meta) |
| 12 landings (SEO con IA, GEO, auditoría gratis, WordPress, Shopify, agencias y 6 sectores) y `/comparativa/babylovegrowth` con fuente por fila | VERIFICADO EN PRODUCCIÓN | 13 páginas → 200, en el sitemap, sin desbordamiento en móvil; auditoría propia 100/100; `landing-pages.test.ts` (14) |
| Guía «Cómo aparecer en ChatGPT (2027)» a cambio del email con doble confirmación, baja y borrado a los 7 días | VERIFICADO EN PRODUCCIÓN | Registro de prueba → fila pendiente y correo aceptado por el proveedor; `/guia/contenido` → 404; `guide.test.ts` (3). Migración `0025` aplicada tras copia. Huella del email con HMAC (no reversible con una lista de emails) |
| Marca IPTC «creada con IA» (XMP `trainedAlgorithmicMedia`) en PNG y JPEG generados | VERIFICADO SOLO EN LOCAL | `provenance.test.ts`, `ai.test.ts`. En producción se aplica a cada imagen nueva |
| 10 borradores del blog en la organización «DNI Growth» | HECHO · PENDIENTE DE APROBACIÓN DE LA TITULAR | Consulta a D1: 10 `blog_article` en `in_review`, versión 2. Pasan `checkDraft` sin avisos. No se publica nada sin aprobación ([BLOQUEOS §7 bis](BLOQUEOS.md)) |
| Páginas que pierden clics (Search Console, 28 días frente a los 28 anteriores, sin IA) | VERIFICADO EN PRODUCCIÓN | `declining.test.ts` (3) y `searchconsole.test.ts` (16, incluye la comparación, 4 consultas a Google y el borrado al desvincular). Migración `0026` aplicada; sincronización real en producción completada el 2026-11-25 y la tarjeta se muestra (dnigrowth.com aún no tiene 28 días anteriores, y la tarjeta lo dice) |
| Informe mensual por email (días 1–7, propietarios y administradores, nunca dos veces, baja en un clic) | VERIFICADO SOLO EN LOCAL | `monthly-report.test.ts` (2). Migración `0027` aplicada; el primer envío real será el 1 de diciembre de 2026 (informe de noviembre). `/api/v1/public/monthly-report/unsubscribe` responde en producción |
| Plugin «DNI Growth Connector» (descarga en `/descargas/dni-growth-connector.zip`, metadatos SEO y JSON-LD al publicar, compatible con Yoast y Rank Math) | VERIFICADO CONTRA WORDPRESS REAL (local) · DESCARGA VERIFICADA EN PRODUCCIÓN | `pnpm wp:plugin-test`: 28/28 en WordPress Playground con PHP 8.3 y 7.4 (rutas, idempotencia, `<head>` con JSON-LD escapado, canónica única, llms.txt, copia en Yoast, roles, desinstalación). Producción `60c0846d`: el zip responde 200 `application/zip` y es válido (3 archivos) |
| Correcciones reversibles en WordPress (título, descripción, canónica, JSON-LD, `alt`, llms.txt): aprobación por rol, idempotentes, auditadas y con «Deshacer» | VERIFICADO SOLO EN LOCAL | `cms.test.ts` (15, 4 nuevos: zip, sin plugin → 409, aplicar/auditar/deshacer/otra web/URL rechazada/llms, roles). Migración `0028` aplicada tras su copia. Sin ninguna web de cliente conectada todavía |
| Fuentes servidas desde dnigrowth.com (sin Google Fonts) y CSP sin terceros de fuentes | VERIFICADO EN PRODUCCIÓN | `scripts/smoke-prod.mjs` → «Todo correcto» (incluye «la portada no carga Google Fonts»); `site-pages.test.ts` (misma CSP en `_headers` y en el Worker) |
| Lighthouse ≥ 95 en SEO, accesibilidad y buenas prácticas (`/`, `/precios`, `/herramientas`) | VERIFICADO EN PRODUCCIÓN | `scripts/lighthouse-check.mjs`: 100/100/100 en las tres; rendimiento 57–90 en la portada según la máquina (umbral de rendimiento bajo a propósito) |
| Comprobaciones nocturnas (smoke, auditoría propia, Lighthouse) y auditoría propia en cada push a `main` | HECHO (GitHub Actions) | `.github/workflows/nightly.yml` y job `own-site-audit` en `ci.yml`, subidos el 2026-11-25 (commit `4537a10`) |
| Ghost: conectar con Admin API key (JWT), publicar/borrador, actualizar sin duplicar (etiqueta interna), reintento tras corte sin duplicar, retirar a borrador | VERIFICADO SOLO EN LOCAL (Ghost simulado) | `cms-external.test.ts` (3 de Ghost). Producción `c3a16902`: rutas desplegadas, migración `0029` aplicada y la tarjeta se ve en un contenido. No probado aún contra un Ghost real |
| Webhook de publicación firmado (`ping`, `content.publish`, `content.unpublish`), OpenAPI 3.1 | VERIFICADO SOLO EN LOCAL · CONTRATO PUBLICADO | `cms-external.test.ts` (http e IP interna rechazados, firma válida, entrega estable, 5xx, retirada, desconexión borra el secreto). `/openapi/webhook-publicacion.yaml` → 200 en producción y se lee como OpenAPI 3.1 |
| Capturas reales y vídeo demo, programa de referidos | NO IMPLEMENTADO | Referidos necesita decidir la recompensa (descuento en Stripe = cambio de precios): decisión de la titular. Vídeo: [BLOQUEOS §8](BLOQUEOS.md) |
| IA de pago para planes de pago (B1) | NO IMPLEMENTADO POR DECISIÓN DE LA TITULAR | se sigue con proveedores gratuitos hasta que entren pagos ([BLOQUEOS §7 bis](BLOQUEOS.md)) |

## Marca DNI Growth (producción)
| Elemento | Estado | Prueba |
|---|---|---|
| Organización y marca «DNI Growth» (dnigrowth.com) | VERIFICADO EN PRODUCCIÓN | org `9fe0d8cc…`, auditoría del 2026-11-23: 6 páginas, salud 96/100, potencial orgánico 55/100; borrador de corrección `438a4f06…` desde «title_too_long» pendiente de revisión |
| Perfil de marca revisado y confirmado | VERIFICADO EN PRODUCCIÓN | versión 2 confirmada: rechazados la variante de nombre con eslogan, 5 titulares H2 que no eran servicios y el teléfono; público, tono, objetivo «Leads / contactos» y afirmación prohibida «Garantizar posiciones en Google o menciones en motores de IA»; sin competidores inventados |
| Avisos del perfil que ya se resolvieron | VERIFICADO SOLO EN LOCAL | el aviso «varias variantes del nombre» y «Información no encontrada» se ocultan cuando ya están resueltos (antes seguían visibles tras rechazar/rellenar) |

## Conexión con el panel del estudio
| Elemento | Estado | Prueba |
|---|---|---|
| Lectura de Search Console para las cuatro webs propias (`Buscadores`, sin ruta pública) y ajustes de páginas aprobados (`fabrica_ajustes`) | DESPLEGADO 2027-01-02 | 712 pruebas en verde; ADR 0032 |

## BLOQUEADO EXTERNO (no depende del código)
Conexión de clientes a Search Console/Analytics (vídeo de verificación de Google), publicación y gasto real en Meta/Google Ads (aprobación de sus API), volúmenes y CPC de keywords (proveedor de pago), dominio propio por cliente (Cloudflare for SaaS, coste), avisos por WhatsApp (verificación de empresa en Meta y conversaciones de pago), 2FA/SSO para clientes (fase F8; la consola de plataforma ya tiene TOTP).

## Bloqueos que requieren al titular
Guía paso a paso de Google y Meta: [GUIA_APROBACIONES_GOOGLE_META.md](GUIA_APROBACIONES_GOOGLE_META.md). Ya publicados para las revisiones: `/legal/eliminacion-datos` y los iconos `/icon-1024.png` y `/icon-120.png` (versión `762e157f`).

| Bloqueo | Acción mínima |
|---|---|
| Search Console y Analytics para clientes | 2026-11-19: **marca verificada y publicada** por Google; `webmasters.readonly` figura ya como no sensible y solo `analytics.readonly` requiere aprobación. 2026-11-19 (noche): vídeo https://youtu.be/iCyrb1Xcc1Q pegado y **enviado a revisión**. El Centro de verificación indica «en proceso de revisión». Falta la respuesta de Google por correo ([GOOGLE_VERIFICATION.md](GOOGLE_VERIFICATION.md)) |
| GA4 de la propia web de DNI Growth | Propiedad GA4 «DNI Growth» creada el 2026-11-19 (ID 565232679, sitio `https://dnigrowth.com`) y conectada en la organización «Demo verificación Google». Aún no tiene datos: falta instalar la etiqueta con un banner de consentimiento de cookies. Hoy la web no usa cookies de analítica |
| Stripe (cobros reales) | **Hecho el 2026-11-23**: clave real guardada, catálogo, portal, IVA y webhook sincronizados solos y pagos abiertos al público ([STRIPE_PLAN.md](STRIPE_PLAN.md)). Queda para la titular: revisión legal de condiciones y garantía y decisión de IVA con el gestor ([BLOQUEOS §2–§3](BLOQUEOS.md)) |
| Textos legales definitivos | Revisión jurídica de Aviso legal, Privacidad y Condiciones; condiciones de contratación (precio con impuestos, renovación, desistimiento) antes de activar cobros; baja de cuenta autoservicio (hoy por correo) |
