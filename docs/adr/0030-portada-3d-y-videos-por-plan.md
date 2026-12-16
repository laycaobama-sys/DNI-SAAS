# ADR 0030 · Portada en 3D y vídeos reales de cada plan

- Estado: aceptado
- Fecha: 2026-12-16

## Contexto
La titular pide que se vea, en un ordenador en 3D y en bucle, lo que incluye cada plan, grabado en la propia plataforma, y animaciones 3D profesionales. La portada tiene que seguir siendo rápida y cumplir la CSP sin scripts de terceros.

## Decisión
1. **Vídeos reales:** los cinco se graban en la aplicación con una cuenta de demostración por plan. La web auditada es un sitio público de prácticas y los contactos son de ejemplo. Solo se aceleran las esperas, y la página lo dice. Nada está maquetado aparte.
2. **Entrega:** MP4 (H.264) sin sonido, en `apps/web/public/demo`. Se probó AV1: con texto en pantalla pesaba más que el MP4, así que se descartó.
   - Se descargan solo al acercarse a la sección y se paran fuera de pantalla.
   - Con «reducir movimiento» o ahorro de datos se ve la imagen fija con un botón.
   - Los sirve el Worker en `/demo/*` con respuestas `206`: Static Assets no atiende `Range` y Safari no reproduce un vídeo sin ello.
3. **Capítulos en el HTML:** cada plan lista lo que se ve, con su minuto. Buscadores y asistentes lo leen sin reproducir nada, y la portada publica `VideoObject` con `Clip`. Una prueba falla si los capítulos no coinciden con la grabación.
4. **3D sin librerías:** el relieve de la cabecera es WebGL propio (unos 2 KB comprimidos) que se carga cuando la página ya está lista. Baja la calidad si el equipo va justo, se para fuera de pantalla y deja una imagen fija sin tarjeta gráfica. El portátil y las tarjetas son CSS (`transform` y `opacity`).
5. Se quita el degradado animado a pantalla completa, que gastaba procesador sin parar.

## Consecuencias
- Si cambia una pantalla que sale en un vídeo, hay que volver a grabarlo.
