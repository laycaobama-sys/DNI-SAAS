# 0032. Lectura de Google para el panel del estudio y ajustes de páginas aprobados

Fecha: 2027-01-02. Estado: aceptada.

## Contexto
El panel de Ibraguimov Studio reúne las mediciones de las cuatro webs propias y prepara mejoras que una persona aprueba. DNI Growth ya tiene la conexión con Search Console, guardada y cifrada.

## Decisión
- El Worker expone por dentro (`Buscadores`, service binding) tres lecturas: consulta, inspección y estado del mapa. No hay ruta pública, no devuelve la clave y solo admite las cuatro webs propias.
- La tabla `fabrica_ajustes` guarda títulos, descripciones y enlaces aprobados para páginas públicas que ya existen. Si la lectura falla, la página sale como estaba.
- Los enlaces del blog a páginas propias dejan de llevar `nofollow`. Los de fuera lo conservan.

## Consecuencias
No se copia ningún secreto. Si el panel del estudio se cae, DNI Growth sigue igual. Ningún dato de clientes sale por aquí: la organización consultada está fijada en el código.
