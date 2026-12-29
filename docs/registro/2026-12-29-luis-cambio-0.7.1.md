# 2026-12-29 · luis · cambio/0.7.1

Versión 0.7.1: dos huecos encontrados al preparar la CI de este repo
([entrada](2026-12-29-luis-cambio-lint-pre-push-ci.md)). Plan aprobado por luis.

## Decisiones

- **El guardián comprueba dos rutas, la escrita y la real, y bloquea si cualquiera está protegida** (luis). Mirar solo la
  real podría dejar de bloquear algo que hoy bloquea.
- **Los comandos de terminal quedan como límite conocido, en el README** (luis): ahí el guardián solo analiza texto, y `~1`
  aparece también en órdenes normales como `git diff HEAD~1`.
- Si no se puede saber cuál es la ruta real por un error que no sea "no existe", el guardián bloquea, como con cualquier
  otro fallo al evaluar.

## Hechos comprobados

- El hueco existía. Antes del arreglo, el guardián dejaba leer `.env` y editar `.claude/harness.json` por su nombre corto de
  Windows, y editar rutas protegidas a través de un enlace a la carpeta (`test/guard-real-paths.test.mjs`, que lanza
  `guard.mjs` con archivos de verdad).
- La plantilla del `pre-push` pasaba `GIT_DIR` a la verificación desde un worktree (`test/pre-push-template.test.mjs`, con
  `git hook run`).
- Los tests se escribieron antes: fallaban 7 de los 10 primeros. Los otros 3 comprueban lo que ya se cumplía.
- Después: lint y 107 tests en verde con Node 22, y los 107 con Node 20.11 y la carpeta temporal en formato corto. Los 61
  de las reglas del guardián, también con `node:path` en modo posix.

## Errores y correcciones

- La primera versión del arreglo no miraba si la carpeta del proyecto estaba abierta por un enlace o una ruta corta → sin
  git, un archivo protegido escrito por su ruta real pasaba → se comparan también las rutas reales de las carpetas, con su
  test.

- El primer test de la plantilla mostraba todas las variables de entorno al fallar → en la CI, que es pública, podría
  enseñar algo sensible → ahora solo muestra `GIT_DIR`.

## Sin comprobar

- Los tests nuevos en un Linux de verdad. Lo dirá la CI.
- La 0.7.1 instalada, en una sesión real.
