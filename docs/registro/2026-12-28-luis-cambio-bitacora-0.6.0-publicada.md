# 2026-12-28 · luis · cambio/bitacora-0.6.0-publicada

Pone la bitácora al día: seguía diciendo que la 0.6.0 estaba sin commit. Corrige también cómo se
actualiza el plugin, en el README y en la guía para quien no programa. Solo documentación, el plugin no cambia.

## Hechos comprobados

- La 0.6.0 está en `main` (PR #2, `e498e78`) y la etiqueta `v0.6.0` apunta a ese commit (`git ls-remote`).
- El `main` local estaba en `f836e52`, 4 commits por detrás. Se avanzó hasta `e498e78` con
  `git fetch origin main:main`.
- En el equipo de luis solo quedan copias 0.6.0: la de usuario y la de moneyball-web (`claude plugin list`). Hoy se han
  quitado las dos 0.4.0 y sus worktrees (ISSUE-24).
- `claude plugin uninstall --scope project` modifica el `.claude/settings.json` de la carpeta donde se ejecuta: quita el
  plugin de `enabledPlugins` (`git diff` en los dos worktrees).

Del registro de moneyball-web, `docs/registro/2026-12-28-luis-cambio-prueba-p10.md`, sin repetirlo en esta sesión:

- `iniciar-sesion` 0.6.0 coincide con el `ref`, las dos órdenes con etiqueta quedan bloqueadas y un Edit de `CLAUDE.md`
  en un worktree también.
- `claude plugin update` sin `--scope` actualizó la copia de proyecto y no la de usuario. La sesión siguió usando la
  0.5.0 de usuario hasta actualizarla con `--scope user`.
- El plugin no cargaba con un marketplace sin `"ref"` en `~/.claude/settings.json`, distinto del instalado.

## Errores y correcciones

- El README decía que la sesión usa la versión más reciente → la prueba del 28/12 lo desmiente → ahora explica el `ref`,
  `--scope`, qué copia se usa y la etiqueta al publicar. Los pasos salen de esa prueba y de
  `docs/preparar-equipo-rafa.md` de moneyball-web; no se han vuelto a ejecutar.
- La guía para quien no programa daba las dos órdenes sin `--scope` ni `ref` → quien la siguiera podía quedarse en la
  versión antigua → mismos pasos que el README, en lenguaje llano, con una comprobación al final y cuándo parar.

## Sin comprobar

- Que la copia de usuario gane siempre a la de proyecto: encaja con lo visto, pero no se ha probado de otra forma.
- Que `verify-on-stop` verifique el worktree, y qué `CLAUDE_PROJECT_DIR` llega a los hooks. En Bash llega vacía.
