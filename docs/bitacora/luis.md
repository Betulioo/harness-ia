# Bitácora de luis

Su foto vigente: se reemplaza al cerrar cada paso. Formato en [la bitácora común](../bitacora.md#cómo-se-escribe-esta-bitácora).

## En curso

Rama `cambio/marketplace-con-version`, solo documentación: la orden `marketplace add` lleva la versión cuando el proyecto
la fija ([registro](../registro/2026-12-28-luis-cambio-marketplace-con-version.md)). La 0.7.0 ya está publicada.

## Próximo paso

1. Revisar el diff de `cambio/marketplace-con-version`, commit, PR y mezclar. No hace falta versión nueva.
2. En una sesión de mantenimiento, rama `cambio/lint-pre-push-ci`: lint, pre-push y CI para este repo (plan aprobado por
   luis el 28/12). Después, proteger `main` en GitHub.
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
