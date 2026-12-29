# Bitácora de luis

Su foto vigente: se reemplaza al cerrar cada paso. Formato en [la bitácora común](../bitacora.md#cómo-se-escribe-esta-bitácora).

## En curso

Rama `cambio/lint-pre-push-ci`: lint, pre-push y CI para este repo
([registro](../registro/2026-12-29-luis-cambio-lint-pre-push-ci.md)). Subido con PR; la primera CI falló y los
tests están corregidos en local.

## Próximo paso

1. Commit y push de los tests corregidos y estas notas: la PR ya abierta se actualiza sola. No hace falta versión nueva.
2. Ver la CI en verde en Linux y Windows, mezclar y proteger `main` en GitHub: exigir PR y las dos comprobaciones.
3. Probar en sesión real lo que falta: `verify-on-stop` en un worktree, una herramienta MCP bloqueada, y el `env` de
   `settings.json` en los hooks. `CLAUDE_PROJECT_DIR` hay que mirarlo desde el hook: en Bash llega vacía.
4. Probar en la app de escritorio la activación por `.claude/settings.json` del proyecto.
5. Sin decidir: perfiles de partida y una página local que genere `harness.json`; fijar el `ref` en la plantilla de
   `settings.json`.
6. Sin decidir: `.gitattributes` con `eol=lf` en la plantilla (el `pre-push` con CRLF falla). En este repo ya está.

Lo que queda del informe en moneyball-web y en cada equipo se sigue en la bitácora de ese repo.

## Problemas abiertos

- La plantilla del `pre-push` no quita `GIT_DIR`: al subir desde un worktree, los tests que crean repos temporales pueden
  hacer sus commits en el repo real. En este repo ya está corregido; la plantilla pide versión nueva del plugin.
- Sin comprobar: que el guardián reconozca un archivo protegido escrito con la ruta corta de Windows (`HARNES~1`). Por el
  código, parece que no.
- `gh` no está en el PATH de la terminal del agente: lo que lo necesita lo hace luis a mano.
- `isUserSettingsFile` y el bloqueo por terminal de `~/.claude/settings*.json` no miran `CLAUDE_CONFIG_DIR` (el
  mantenimiento sí). Solo importa si algún equipo lo usa.
