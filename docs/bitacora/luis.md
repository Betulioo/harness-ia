# Bitácora de luis

Su foto vigente: se reemplaza al cerrar cada paso. Formato en [la bitácora común](../bitacora.md#cómo-se-escribe-esta-bitácora).

## En curso

0.7.0, validación de `harness.json`, en la rama `cambio/0.7.0`
([registro](../registro/2026-12-28-luis-cambio-0.7.0.md)). Sale de `cambio/bitacora-0.6.0-publicada`, que está subida y
sin mezclar ([registro](../registro/2026-12-28-luis-cambio-bitacora-0.6.0-publicada.md)).

## Próximo paso

1. Mezclar primero la PR de `cambio/bitacora-0.6.0-publicada`. Después, revisar el diff de `cambio/0.7.0`, commit, PR,
   mezclar y poner la etiqueta `v0.7.0` en ese commit.
2. En moneyball-web, subir el `ref` a `v0.7.0` y actualizar los equipos (README, "Actualizar el plugin").
3. Probar en sesión real lo que falta: `verify-on-stop` en un worktree, una herramienta MCP bloqueada, y el `env` de
   `settings.json` en los hooks. `CLAUDE_PROJECT_DIR` hay que mirarlo desde el hook: en Bash llega vacía.
4. Probar en la app de escritorio la activación por `.claude/settings.json` del proyecto.
5. Sin decidir: perfiles de partida y una página local que genere `harness.json`; fijar el `ref` en la plantilla de
   `settings.json`.
6. Sin decidir: `.gitattributes` con `eol=lf` en el plugin y en la plantilla (el `pre-push` con CRLF falla).

Lo que queda del informe en moneyball-web y en cada equipo se sigue en la bitácora de ese repo.

## Problemas abiertos

- `gh` no está en el PATH de la terminal del agente: lo que lo necesita lo hace luis a mano.
- `isUserSettingsFile` y el bloqueo por terminal de `~/.claude/settings*.json` no miran `CLAUDE_CONFIG_DIR` (el
  mantenimiento sí). Solo importa si algún equipo lo usa.
