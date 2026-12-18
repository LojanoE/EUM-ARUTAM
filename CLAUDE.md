# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es

Web estática (HTML + módulos ES, sin build, sin package.json, sin tests ni linter) para registrar e imprimir la asistencia de la sección vespertina de la UE "Arutam". Se aloja en GitHub Pages (rama `main`, raíz) y usa Firebase Firestore (proyecto `uem-arutam`; el id es del nombre anterior de la institución, no cambiarlo). Todo el texto de UI y los comentarios van en español. El README tiene el detalle funcional de cada módulo.

## Comandos

- Servir en local (los módulos ES no andan con `file://`): `python -m http.server 8080` y abrir `http://localhost:8080/`.
- Desplegar: `git push origin main` (GitHub Pages publica solo) **y además** `firebase deploy --only hosting --project uem-arutam` (Firebase Hosting, `https://uem-arutam.web.app`, que algunos usuarios usan y NO se actualiza con el push; hacerlo en cada cambio). Las reglas de Firestore, solo si cambian: `firebase deploy --only firestore:rules --project uem-arutam`.
- Regenerar `seed/*.json` desde los Excel de `DOC/`: `python scripts/extraer_excel.py` (requiere `openpyxl`). `seed/seed.html` carga esos JSON a Firestore.

## Arquitectura

- **Shell + módulos**: `app.html` carga `js/app.js`, que exige sesión y define `MODULOS`. Cada módulo `js/mod-*.js` exporta `initX(contenedor, ctx)` y pinta su propia sección. `ctx` trae `sesion`, `esAdmin`, `esDocente`, `irA(modulo, params)` y `params`. Para añadir un módulo: archivo nuevo, entrada en `MODULOS` y botón `data-modulo` en el menú de `app.html`; si hay que cachearlo, también va en `ESTATICOS` de `sw.js`.
- **Acceso a datos**: todo pasa por `js/data.js` (único lugar que habla con Firestore; las consultas evitan `where`+`orderBy` para no exigir índices compuestos). Tiene una caché en memoria con TTL de 2 min que se invalida en cada escritura. Usa `esc()` al interpolar texto en HTML: los grados llevan comillas (`8vo EGB "A"`).
- **Auth propia**: `js/auth.js` compara usuario/contraseña (texto plano) contra la colección `usuarios`; la sesión va en `sessionStorage`. Las reglas de Firestore están abiertas a propósito (limitación conocida, ver README). El rol `admin` edita; los demás solo consultan y registran asistencia. Quién ve qué módulo lo decide `moduloPermitido()` en `app.js` (`soloAdmin`, `roles` y `MODULOS_DOCENTE`: el docente solo ve Notas y Himnos); es una restricción solo de interfaz. Las cuentas con `debeCambiarPassword` son redirigidas por `exigirSesion` a `index.html?cambiar=1`.
- **Impresión y offline**: `imprimir.html`, `imprimir-lote.html`, `reporte.html`, `reporte-estudiante.html` (reporte de un estudiante, se abre desde su ficha) y `libreta.html` (libreta de notas; el PDF se genera con `html2pdf.js` desde cdnjs) son páginas aparte con `css/print.css`. `imprimir.js` e `imprimir-lote.js` comparten `js/hoja-asistencia.js` (`cargarDatosHoja`, `pintarHoja`). `js/offline.js` precarga en la caché persistente de Firestore los datos que esas páginas necesitan para imprimir sin internet; **debe ejecutar exactamente las mismas consultas** que `hoja-asistencia.js` (`cargarDatosHoja`), `imprimir.js`, `reporte.js` y `reporte-estudiante.js`, porque Firestore cachea por consulta. Si cambias una consulta en un lado, cámbiala en el otro. La libreta y `obtenerFeriados` (lote) no se precargan.
- **Service worker (`sw.js`)**: los archivos propios van "red primero" (con 4 s de espera y caída a caché) y se piden con `cache: "no-cache"` para saltarse el `max-age=600` de GitHub Pages: sin eso, tras un despliegue se ve la versión vieja hasta 10 min. `CACHE` solo se sube al agregar/renombrar archivos. `app.js` muestra un modal de versión nueva (`controllerchange` y una comprobación de `version.js` al volver a la pestaña; «Más tarde» lo pospone 10 min); los scripts de `gstatic.com` y `cdnjs.cloudflare.com` van "caché primero". El tráfico de Firestore no pasa por él.
- **UI compartida**: `js/notificaciones.js` da toasts, `confirmarAccion` y `mostrarDialogo` (úsalos en vez de `alert`/`confirm`). `js/preferencias.js` guarda tamaño de letra y alto contraste por dispositivo en `localStorage` (escala `html{font-size}`, por eso el CSS usa `rem`); las páginas de impresión no la leen.
- **PWA**: `manifest.webmanifest` + `icons/`; en ≤820px la barra lateral se vuelve menú deslizable (`.barra-movil`, `abrirMenu/cerrarMenu` en `app.js`).

## Convenciones del repo

- **Regla: siempre desplegar en los dos sitios.** Cada vez que se despliegue (por pedido del usuario), hacer `git push origin main` (GitHub Pages) **y** `firebase deploy --only hosting --project uem-arutam` (Firebase Hosting). Nunca uno sin el otro; al terminar, confirmar al usuario que ambos quedaron publicados.

- Cada cambio sube `js/version.js` (única fuente de la versión), agrega su entrada en `CHANGELOG.md`, y se etiqueta con `git tag vX.Y.Z` (semver). `DECISIONES.md` es la bitácora del *motivo* de cada cambio (pedido, decisión, pendientes); las entradas nuevas van arriba.
- Si agregas o renombras archivos estáticos, actualiza `ESTATICOS` y sube `CACHE` (`uem-arutam-vN`) en `sw.js`; si no, los clientes conservan la copia vieja.
- Códigos de asistencia: `P` presente, `I` injustificado, `J` justificado, `A` atraso, `N` no hay clases.
- `graphify-out/` es salida de una herramienta de análisis, no parte de la app: no se edita. Está en `.gitignore`, pero sus archivos siguen versionados (se subieron antes).
