# Firma Android de FEP Editor PRO 0.9.11-premium-rc2

El paquete es `com.fep.editorpro` y el código de versión permanece en `1151`. El APK firmado con la nueva identidad de prueba requiere una instalación limpia para migrar desde el APK Premium de referencia. La nueva firma se puede reutilizar para futuras versiones de prueba, con el mismo identificador de paquete y un código de versión adecuado.

## Resultado de recuperación

Se revisaron el entorno Cloud disponible, archivos compartidos, ZIP entregados, referencias de Git, inventario de cachés de Actions y artefactos históricos de ocho ejecuciones. El APK Premium de referencia tiene certificado SHA-256 `45cf85f6c206d02114c56b17a63e13c825c928a9eb223c72016ee952ae2c4cf1`. El almacén de la caché de su rama tiene certificado `2d24ec11462081d2c3fc48d7b6c65c9f9f1708ecb50365638a4d85a7fde664b8`. La auditoría encontró certificados distintos en los otros siete APK y ningún almacén archivado que coincida con el certificado de referencia. Los APK contienen certificados públicos. El acceso al listado de secretos de GitHub devolvió 403. El entorno Cloud seleccionado no tenía secretos de firma vinculados. [Auditoría de artefactos](https://github.com/theoskr88/FEP-Editor_PRO/actions/runs/46917450449) · [Comprobación de la caché](https://github.com/theoskr88/FEP-Editor_PRO/actions/runs/46910134681)

## Custodia de la nueva identidad de prueba

- Huella pública del certificado SHA-256 `056b774c22bd961f7bd599c6e14543bf71027bb858e893dcb262b1dbcda2810c`.
- El almacén es un PKCS#12 cifrado con una clave RSA de 3072 bits. El alias es `fep-android-test`.
- El custodio debe transferir el PKCS#12 al almacenamiento privado de la organización y registrar la contraseña por separado en su gestor de secretos. Mantén dos copias cifradas del almacén en ubicaciones independientes con acceso restringido y conserva la huella pública con el inventario. La copia privada de esta sesión Cloud depende de la disponibilidad del entorno.
- Prueba la recuperación desde una copia antes de depender de ella para publicar. Abre el almacén con `keytool`, exporta solo el certificado y compara la huella. Firma un APK de prueba con la copia y valida su certificado con `apksigner verify --print-certs`. GitHub Actions genera el APK intermedio sin firma. La firma se aplica fuera de GitHub.
- Conserva el mismo certificado en las futuras actualizaciones de prueba. Verifica el certificado y ejecuta una actualización en un emulador desechable con proyectos de prueba antes de distribuir una versión posterior.

## Respaldo y restauración de proyectos

1. En la aplicación anterior, espera a que termine el autoguardado. Entra en **Proyecto → Mis proyectos → Exportar biblioteca ZIP**. Guarda el ZIP en Documentos o en otro almacenamiento que sobreviva a la desinstalación. Copia el archivo a una segunda ubicación y conserva el original.
2. Antes de retirar la aplicación anterior, prueba la restauración en un perfil o equipo de prueba y abre los proyectos importantes. Comprueba cantidad, nombres, dimensiones y zonas. Si la biblioteca supera 95 proyectos o el ZIP alcanza el límite de 60 MiB en Android, usa **Exportar** en las fichas de proyecto para guardar JSON individuales. Verifica su apertura con **Importar proyecto JSON**.
3. Con los respaldos ya verificados, instala el APK de instalación limpia en el destino elegido. En **Proyecto → Mis proyectos → Restaurar biblioteca ZIP**, selecciona el respaldo y confirma. La restauración crea copias con identificadores nuevos y conserva los proyectos que ya haya en el destino. Con JSON, importa cada proyecto individualmente. El ZIP transporta el contenido guardado de cada documento. Conserva también los respaldos originales si necesitas mantener revisiones históricas.
4. Abre los proyectos restaurados y comprueba su contenido. Conserva las copias de respaldo hasta completar esa verificación.

La prueba `node tests/android-migration-browser.mjs` exporta desde la revisión Premium anterior, abre una biblioteca independiente en Chromium con viewport móvil y restaura las copias. Verifica los hashes de los documentos, conserva el contenido del destino y rechaza un ZIP truncado. La prueba usa almacenamiento aislado del navegador.

## Compilación y firma

El flujo de la rama prepara `app-release-unsigned.apk` y registra su SHA-256. Usa Android SDK Build Tools 36 o posterior. En una estación privada, ejecuta el firmador con rutas locales y la huella pública esperada. La herramienta pide la contraseña cuando el operador no facilita un archivo privado de contraseña mediante `FEP_RC2_STORE_PASSWORD_FILE`.

```sh
scripts/sign-android-rc2.sh "$ANDROID_HOME/build-tools/36.0.0" \
  app-release-unsigned.apk /ruta/privada/fep-android-test.p12 fep-android-test \
  056b774c22bd961f7bd599c6e14543bf71027bb858e893dcb262b1dbcda2810c \
  FEP_Editor_PRO_0.9.11-premium-rc2_instalacion-limpia.apk
```

El script coteja paquete, versión, alineación y certificado, y calcula el SHA-256 del APK firmado. Si aparece el almacén histórico, usa la huella completa del APK anterior para verificarlo y prueba la instalación sobre 0.9.10-Premium con un emulador desechable antes de distribuirlo como actualización.
