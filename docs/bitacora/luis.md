# Bitácora de luis

Su foto vigente: se reemplaza al cerrar cada paso. Formato en [la bitácora común](../bitacora.md#cómo-se-escribe-esta-bitácora).

## En curso

Bitácora al día tras publicar la 0.6.0, y corregido cómo se actualiza el plugin en el README y en la guía para quien no
programa. Rama `cambio/bitacora-0.6.0-publicada`
([registro](../registro/2026-12-28-luis-cambio-bitacora-0.6.0-publicada.md)).

## Próximo paso

1. Revisar el diff de esa rama, commit, PR y mezclar. No hace falta versión nueva: solo cambia documentación.
2. Probar en sesión real lo que falta: `verify-on-stop` en un worktree, una herramienta MCP bloqueada, y el `env` de
   `settings.json` en los hooks. `CLAUDE_PROJECT_DIR` hay que mirarlo desde el hook: en Bash llega vacía.
3. Probar en la app de escritorio la activación por `.claude/settings.json` del proyecto.
4. Sin decidir: `.gitattributes` con `eol=lf` en el plugin y en la plantilla (el `pre-push` con CRLF falla).

Lo que queda del informe en moneyball-web y en cada equipo se sigue en la bitácora de ese repo.

## Problemas abiertos

- `gh` no está en el PATH de la terminal del agente: lo que lo necesita lo hace luis a mano.
- `isUserSettingsFile` y el bloqueo por terminal de `~/.claude/settings*.json` no miran `CLAUDE_CONFIG_DIR` (el
  mantenimiento sí). Solo importa si algún equipo lo usa.
