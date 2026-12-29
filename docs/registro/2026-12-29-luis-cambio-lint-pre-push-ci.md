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

## Sin comprobar

- Los tests en Linux y con Node 20.19 exacto. Lo dirá la CI.
