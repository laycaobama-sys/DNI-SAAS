import { parse, type HTMLElement } from "node-html-parser";

/**
 * Editable Markdown copy of a page of the customer's own web, with a checklist of what to review. Used to
 * refresh articles that lose clicks. Deterministic: no AI. The page is untrusted DATA: tags, scripts and
 * links are dropped, only text survives, and every export escapes it again.
 */
const SKIP = "script,style,noscript,template,svg,nav,header,footer,aside,form,iframe,button";
const MAX_CHARS = 18_000;
const text = (el: HTMLElement) => el.text.replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const plain = (s: string) => s.replace(/([\\`*_[\]<>|])/g, "\\$1");

export function buildPageUpdateDraft(html: string, url: string): { title: string; bodyMd: string } {
  const root = parse(html, { comment: false, blockTextElements: { script: false, style: false, noscript: false, pre: true } });
  const scope = root.querySelector("article") ?? root.querySelector("main") ?? root.querySelector("body") ?? root;
  const h1 = root.querySelector("h1");
  const docTitle = root.querySelector("title");
  const title = ((h1 && text(h1)) || (docTitle && text(docTitle)) || new URL(url).pathname).slice(0, 140);
  for (const el of scope.querySelectorAll(SKIP)) el.remove();
  const lines: string[] = [];
  let size = 0;
  for (const el of scope.querySelectorAll("h2,h3,h4,p,li,blockquote")) {
    // A paragraph inside a list item or quote is already part of its parent.
    if (el.rawTagName?.toLowerCase() === "p" && /^(li|blockquote)$/i.test(el.parentNode?.rawTagName ?? "")) continue;
    const t = plain(text(el));
    if (!t) continue;
    const tag = el.rawTagName.toLowerCase();
    const line = tag === "h2" ? `## ${t}` : tag === "h3" || tag === "h4" ? `### ${t}` : tag === "li" ? `- ${t}` : tag === "blockquote" ? `> ${t}` : t;
    size += line.length;
    if (size > MAX_CHARS) {
      lines.push("[COMPLETAR: la página es más larga; copia aquí el resto]");
      break;
    }
    lines.push(line);
  }
  const body = lines.reduce((acc, l, i) => acc + (i === 0 ? "" : l.startsWith("- ") && lines[i - 1]!.startsWith("- ") ? "\n" : "\n\n") + l, "");
  const bodyMd = `# ${plain(title)}

## Qué revisar antes de aprobar

- [COMPLETAR: ¿sigue siendo correcto todo lo que dice? Cambia precios, fechas y datos antiguos]
- [COMPLETAR: ¿responde en las primeras líneas a lo que busca la gente?]
- [COMPLETAR: ¿qué pregunta de tus clientes falta por contestar?]
- [COMPLETAR: añade la fuente de cada cifra]

Página actual: ${url}

---

${body || "[COMPLETAR: no hemos encontrado texto en la página; pégalo aquí]"}
`;
  return { title: `Actualizar: ${title}`.slice(0, 160), bodyMd };
}
