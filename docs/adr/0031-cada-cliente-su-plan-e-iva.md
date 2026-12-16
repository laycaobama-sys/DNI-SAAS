# ADR 0031 — Cada cliente, el plan que paga; IVA que se cobra de verdad

- Fecha: 2026-12-16
- Estado: aceptada. Amplía los ADR [0022](0022-cobros-v2.md) y [0024](0024-planes-y-reconciliacion-stripe.md)
- Contexto: la titular pide que nadie reciba un plan distinto del que paga, que Free no vea nada de los demás y que no se toque nada de DNI Directos, que cobra en la misma cuenta de Stripe. Al revisar el circuito de cobro completo aparecieron huecos por los que se podía regalar un plan o cobrar sin IVA.

## Decisión

1. **Manda el precio que Stripe está cobrando.** Orden: precio del catálogo → producto `dni_growth_<plan>` (clientes que conservan un precio antiguo) → plan guardado. Lo que se compró el primer día (metadatos) solo cuenta en el primer aviso.
2. **Subir de plan se cobra en el momento** (`proration_behavior = always_invoice`), como dicen las condiciones. Stripe aplica el plan nuevo aunque la tarjeta falle; por eso se guarda el plan de origen (`subscriptions.upgrade_from_plan`, migración `0031`). Si el cobro falla, el cliente sigue con el plan que sí pagó; al cobrarse, se abre el nuevo.
3. **Una suscripción antigua, abandonada o de otro producto no cambia el plan.** Solo cuenta la que se está pagando. Lo mismo con las facturas.
4. **Al dejar un plan se cierra todo lo suyo, sin borrar nada.** Además de la API y el menú, ahora descansan las automatizaciones, la importación de Google Analytics, el informe mensual y las landings publicadas. Vuelven solas al recuperar el plan.
5. **Agencias:** los clientes heredan el plan solo mientras la agencia tenga Agency. Cada cliente recibe el cupo de una web (por ejemplo, 30 artículos al mes), que es lo que vende `/precios`, y no un plan Agency entero.
6. **Prueba gratis:** una por persona y organización. Antes bastaba crear otra organización para repetirla.
7. **Free no ve los demás planes en el menú** ni en los primeros pasos. Los planes se comparan solo en Facturación y en `/precios`.
8. **IVA.** Stripe Tax figuraba «activo», pero sin ningún país dado de alta calcula un 0 %. Ahora solo se usa si España está registrada en Stripe Tax. Mientras tanto se aplica el tipo fijo del 21 %, en la suscripción (`subscription_data[default_tax_rates]`) para que se mantenga al cambiar de plan. Stripe retiró `dynamic_tax_rates`, que elegía el tipo según el país: responde 400 y nadie podría pagar.
9. **Cuenta de Stripe compartida.** Se quita la herramienta que archivaba «productos que no son de DNI Growth», porque habría desactivado DNI Directos. La sincronización solo escribe en lo que tiene identificador de DNI Growth.
10. **Un cliente de Stripe que ya no existe no bloquea la compra:** se abre el pago con un cliente nuevo.

11. **Vigilancia de los pagos.** `/estado` abre las 8 páginas de pago con los mismos datos que un cliente, comprueba importe e IVA y las cierra. Se repite cada 12 horas, en cuanto cambia lo que se envía a Stripe y en cada ronda mientras falle. Dos fallos seguidos envían un correo a la titular. DNI Directos no recibe nada: su webhook no escucha las páginas caducadas.

## Comprobación

- `stripe.test.ts`, «each customer gets exactly the plan they pay for»: compra los 4 planes, mensual y anual, y comprueba módulo a módulo qué se abre. También cubre la tarjeta rechazada, los avisos cruzados, la prueba repetida y el pago con otro checkout abierto.
- `plan-modules.test.ts` lee **todas** las rutas de la aplicación: una ruta nueva sin módulo asignado hace fallar las pruebas.

## Consecuencias

- El tipo fijo del 21 % es el IVA español y se aplica a todos los clientes, estén donde estén. Si se vende a otros países de la UE por encima del umbral, hay que dar de alta los registros en Stripe Tax; la plataforma cambia sola al modo automático cuando vea España registrada.
- Durante una pausa, las landings del cliente no se ven. La aplicación lo avisa antes de pausar.
