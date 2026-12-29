# Bitácora de luis

Su foto vigente: se reemplaza al cerrar cada paso. Formato en [la bitácora común](../bitacora.md#cómo-se-escribe-esta-bitácora).

## En curso

Rama `cambio/0.7.1`: rutas reales en el guardián y `GIT_DIR` en la plantilla del pre-push
([registro](../registro/2026-12-29-luis-cambio-0.7.1.md)). Hecho en local; falta subirla.

## Próximo paso

1. Commit, push y PR de `cambio/0.7.1`. Con la CI en verde, mezclar y poner la etiqueta `v0.7.1` en ese commit.
2. Actualizar el plugin en este equipo. En moneyball-web, subir el `ref` si lo fija y mirar su `pre-push`: actualizar el
   plugin no cambia los hooks ya instalados.
3. Probar en sesión real lo que falta: `verify-on-stop` en un worktree, una herramienta MCP bloqueada, y el `env` de
   `settings.json` en los hooks. `CLAUDE_PROJECT_DIR` hay que mirarlo desde el hook: en Bash llega vacía.
4. Probar en la app de escritorio la activación por `.claude/settings.json` del proyecto.
5. Sin decidir: perfiles de partida y una página local que genere `harness.json`; fijar el `ref` en la plantilla de
   `settings.json`.
6. Sin decidir: `.gitattributes` con `eol=lf` en la plantilla (el `pre-push` con CRLF falla). En este repo ya está.

Lo que queda del informe en moneyball-web y en cada equipo se sigue en la bitácora de ese repo.

## Problemas abiertos

- `gh` no está en el PATH de la terminal del agente: lo que lo necesita lo hace luis a mano.
- `isUserSettingsFile` y el bloqueo por terminal de `~/.claude/settings*.json` no miran `CLAUDE_CONFIG_DIR` (el
  mantenimiento sí). Solo importa si algún equipo lo usa.
