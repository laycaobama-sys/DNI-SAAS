# ADR 0029 · Claude Sonnet como primer motor de IA, con topes de gasto

- Estado: aceptado. En producción queda en espera hasta que la titular guarde la clave.
- Fecha: 2026-12-16
- Relacionado: [ADR 0007](0007-ia-workers-ai-con-respaldo.md), [ADR 0009](0009-openrouter-solo-gratis.md), [ADR 0014](0014-ia-gratuita-y-recomendaciones-geo.md)

## Contexto
La titular pide que Claude sea la IA principal, en un nivel medio (Sonnet, no Opus), con poco consumo, y que la cadena gratuita actual quede de respaldo.

La sesión de Claude Code y el plan de claude.ai no se pueden usar dentro de un SaaS. Hace falta una clave de la API, que se factura aparte. Algunos planes de claude.ai incluyen créditos mensuales de API que se reclaman en su facturación; no se puede comprobar desde aquí.

## Decisión
1. **Modelo:** `claude-sonnet-5-5` con esfuerzo `medium`. Las clasificaciones de una palabra usan `low`. La lista permitida no contiene Opus ni Fable: una variable mal escrita no puede activar un modelo más caro.
2. **Orden:** Claude → Workers AI → Groq → Gemini → OpenRouter gratuito. Sin clave, con el tope agotado o si Claude falla, responde la cadena gratuita como hasta ahora.
3. **Gasto:** es el único proveedor de texto de pago, así que cada llamada **reserva su coste máximo antes de salir** y liquida el real al terminar.
   - Topes por defecto: 0,50 USD al día y 10 USD al mes, para toda la plataforma.
   - Techos en el código: 5 USD al día y 60 USD al mes, aunque alguien cambie la variable.
   - Las cuentas Free comparten como máximo el 30 % del tope diario.
4. **Transparencia:** privacidad, subencargados y «Tu IA y consumo» nombran a Anthropic. El cliente ve «IA DNI Growth» y, en el detalle, el proveedor.

## Consecuencias
- Aparece un coste variable. Su máximo está acotado y se ve en el Control Center.
- Ningún texto público promete Claude mientras la clave no esté guardada.

## Pruebas
`claude.test.ts` (63 con las de la cadena de IA): reserva concurrente, tope diario y mensual, cuota de Free, rechazo, corte por longitud, caída a la cadena gratuita y liquidación. **No verificado contra la API real**: falta la clave.
