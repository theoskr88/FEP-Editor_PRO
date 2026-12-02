# FEP Editor PRO — Premium 0.9.10 — Reparaciones integradas

Rama: `desarrollo/fep-editor-pro-premium-final`. Rama RC1 y versiones anteriores intactas.

## Implementado en código (pendiente de validación física)

1. **Imports y offline:** dependencias relativas de `app.js` versionadas con el token FEP; el CI regenera `offline-manifest.json` y `sw.js`, ejecuta las pruebas y sincroniza los hashes verificados en la rama Premium. El SW también permite servir la identidad oficial desde caché verificada.
2. **Memoria:** el lienzo blanco temporal de JPEG se libera al finalizar; PNG/JPEG/PDF liberan lienzos de impresión en `finally` y comparten un bloqueo contra doble tap, que también cubre la exportación SVG. Se eliminó una validación redundante en mockup HD. Las vistas HD por zona rechazan PNG corruptos o capturas transparentes y liberan el lienzo de captura.
3. **DPI:** `safePrintDpi` es usado por `printPreflight`, `printDpi` y `zoneExportDpi`, con ajuste para dimensiones redondeadas; se eliminan textos que prometían 300 ppp fijos en Android.
4. **3D:** las reconstrucciones de color de piezas se agrupan en un único frame de `requestAnimationFrame`.
5. **Fotografía:** interfaz para quitar fondo *uniforme* de una capa desbloqueada (hasta 6 MP), con tolerancia ajustable, preparación previa y Deshacer.
6. **Marca:** PNG oficial renombrado sin modificar sus bytes; actualizados splash, icono, encabezado, tests, caché y generador Android.
7. **Usabilidad:** atajos Cmd/Ctrl+Z, Cmd/Ctrl+Y, Cmd/Ctrl+Shift+Z, Delete y flechas (1 mm). El diseño táctil ya tenía `touch-action:none`.
8. **Metadatos:** textos de la versión local y portada del repositorio actualizados.

## Evidencia y límites

- Pruebas agregadas en `tests/audit-fixes.test.mjs`; el CI corre `npm test`, validación JS y regresiones unitarias. Las cifras concretas se verifican en el último workflow exitoso, no se infieren de este documento.
- La validación física **sigue pendiente**: 10 exportaciones seguidas y memoria Android real; impresión de A4/A3 y PNG/PDF con regla, colores/ICC y planchas; revisión de cada modelo 3D; prueba completa del flujo de quitar fondo y atajos en móvil; actualización de APK conservando proyectos y firma.
- **No se ha implementado aún** una firma Release comercial ni AAB publicable: requiere secretos protegidos y aprobación de los propietarios.
- **No se han eliminado** los ZIP históricos de `entregables/`: primero debe verificarse su respaldo externo y sus hashes. Eliminarlos sin custodia podría destruir material de recuperación.
- La política de privacidad, soporte, Play Console y compras permanecen bajo responsabilidad y aprobación comercial del equipo.
- Las suites completas de navegador con Chromium, incluyendo pruebas históricas de 9 vs. 10 productos y de 80 vs. 90 stickers, requieren actualización de fixtures y validación separada: el resultado unitario no certifica esas suites.
- No modificar esquemas JSON ni IndexedDB sin migraciones probadas. No confundir CI verde con aprobación para publicar.

## Checklist de teléfono

- [ ] Tras respaldar biblioteca ZIP/JSON, confirmar instalación/actualización (mismo certificado SHA-256).
- [ ] Iniciar en modo avión y comprobar logo y editor 2D/3D.
- [ ] Exportar 10 PNG/JPEG/PDF consecutivos sin cierres; comprobar PPP y espejo.
- [ ] Exportar todas las zonas a ZIP HD y comprobar vistas no vacías.
- [ ] Quitar fondo uniforme en imagen de hasta 6 MP, deshacer, cerrar/reabrir y verificar persistencia.
- [ ] Pulsar repetidamente exportación; confirmar que no se generan trabajos simultáneos.
- [ ] Comprobar gestos, teclado y selección de capas bloqueadas.
- [ ] Restaurar ZIP válido/corrupto en biblioteca de prueba sin perder proyectos originales.
- [ ] Medir físicamente planchas y validar cada uno de los modelos antes del lanzamiento.

**Estado**: mejoras técnicas integradas; la preparación comercial 1.0 depende de estas pruebas y de firma/publicación segura.
