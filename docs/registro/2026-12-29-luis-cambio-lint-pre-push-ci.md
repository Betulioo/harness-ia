# 2026-12-29 · luis · cambio/lint-pre-push-ci

Revisión del diff antes del commit. Sigue a la [entrada del 28/12](2026-12-28-luis-cambio-lint-pre-push-ci.md) y resuelve
dos de sus puntos sin comprobar.

## Decisiones

- **Corregir el `pre-push` de este repo y no la plantilla** (luis): la plantilla tiene el mismo hueco, pero cambiarla toca
  el plugin y pide versión nueva.
- **`cmd` entra en la lista de abreviaturas del lint** (luis), aunque no esté en la del TFM: `CLAUDE.md` la pone de ejemplo.

## Hechos comprobados

- En un worktree, git pasa `GIT_DIR` al `pre-push`; en la carpeta principal, no (`git hook run pre-push` en un clon
  temporal, sin tocar `core.hooksPath`).
- Con `GIT_DIR` apuntando a un clon temporal, fallan 8 de los 96 tests y quedan 4 commits "inicio" en la rama del clon.
- Con `unset $(git rev-parse --local-env-vars)` antes de los tests, en las mismas condiciones: 96 en verde y ningún
  commit de más.
- El `.githooks/pre-push` ya corregido, con el `GIT_DIR` de un worktree temporal: con una rama sale con 0, 96 tests en
  verde y ningún commit de más; con `refs/heads/main` sale con 1.
- El lint rechaza `cmd` como nombre de variable.
- Con Node 20.11 en Windows, lint y 96 tests en verde. `hashery`, `hookified` y `qified`, dependencias indirectas de
  ESLint, declaran que necesitan Node 22, pero cargan.

## Errores y correcciones

- El agente intentó editar `.githooks/pre-push` → el guardián lo bloqueó por ser un archivo protegido → la línea la añadió
  luis a mano.
- La primera CI (`6427bde`) falló en los dos sistemas, en "Lint y tests" → los tests suponían un equipo como el de luis →
  corregidos los tests; `plugin/` no cambia. El registro de GitHub pide iniciar sesión: las causas salen de reproducirlas
  en local, no de leerlo.
  - Linux: un test usaba una ruta `C:\…`, que allí no es absoluta. Ahora la construye `path.resolve`. Reproducido con
    `node:path` en modo posix: fallaba 1 de los 55 tests del guardián.
  - Windows: la carpeta temporal llega en formato corto (`RUNNER~1`) y git devuelve la larga. Ahora se compara con
    `realpathSync.native`. Reproducido con una carpeta temporal en formato corto: fallaban 2 de los 96.

## Sin comprobar

- La CI en verde con estos arreglos.
- Si el guardián reconoce un archivo protegido escrito con la ruta corta de Windows (`HARNES~1`). Por el código, parece que
  no. El propio guardián bloqueó la prueba.
