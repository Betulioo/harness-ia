# Bitácora de harness-ia

La foto común del plugin: lo que hay que leer al empezar una sesión. Lo de cada persona va en
[`bitacora/`](bitacora/), el historial en [`registro/`](registro/) y las decisiones en [`decisiones.md`](decisiones.md).
El estado de cada proyecto que usa el plugin está en el repo de ese proyecto (moneyball-web: `docs/bitacora.md`).

## Cómo se escribe esta bitácora

El formato es el de la plantilla [`plugin/skills/instalar-harness/plantillas/bitacora.md`](../plugin/skills/instalar-harness/plantillas/bitacora.md),
sección "Cómo se escribe esta bitácora". Las entradas del registro anteriores al 26/10 no llevan la persona en el
nombre: son de antes de ese formato y no se renombran.

## Estado

- [x] 0.1.0 → 0.2.0 (publicada): guardián, skills, plantillas, `auditar-repo` con verificador y remisión a pape
- [x] 0.3.0 (publicada): bitácora por personas (`HARNESS_PERSONA`), `iniciar-sesion` no se detiene sin
  `harness.json`, README con "Preparar el equipo de una persona" y guía para quien no programa
- [x] 0.4.0 (publicada): ningún merge automático; una persona aprueba y mezcla la PR en GitHub tras ver la preview
- [x] 0.5.0 (publicada, PR #1 y etiqueta `v0.5.0`): lo que salió de `pape:harness-audit` en moneyball-web. El
  guardián bloquea `npm pkg|install…` y `git apply|am`, etiquetas, auto-merge por herramienta, la edición de
  `~/.claude/settings*.json` y cualquier error al evaluar; `blockedTools` acepta expresiones; el fin de turno verifica
  los commits sin subir; el revisor ya no escribe
- [x] 0.6.0 (publicada, PR #2 y etiqueta `v0.6.0`): segunda auditoría de moneyball-web. Etiquetas en todas sus formas,
  rutas protegidas y verificación en worktrees, mantenimiento solo desde la variable al arrancar, el fin de turno
  no deja terminar si no puede leer, `iniciar-sesion` avisa si la versión no es la fijada
- [x] 0.7.0 (publicada, PR #4 y etiqueta `v0.7.0`): `harness.json` se valida al cargar. Un ajuste desconocido, de otro
  tipo, vacío o con un hueco de la plantilla bloquea y dice cómo corregirlo
- [x] Lint, pre-push y CI en este repo (PR #6, sin versión nueva): CI en verde en Linux y Windows, y `main` protegida en
  GitHub ([registro](registro/2026-12-29-luis-cambio-bitacora-main-protegida.md))
- [ ] 0.7.1 (en `cambio/0.7.1`, sin publicar): el guardián reconoce un archivo por su ruta real (enlaces y nombres cortos
  de Windows) y la plantilla del pre-push quita `GIT_DIR` ([registro](registro/2026-12-29-luis-cambio-0.7.1.md))
- [ ] Piloto en moneyball-web: en curso, con su propia bitácora. Usa la 0.7.0 en el equipo de luis; el de rafa aún no
  tiene el plugin
- [ ] Probar en la app de escritorio la activación por `.claude/settings.json` del proyecto (opción sin comandos)

## Problemas abiertos del proyecto

- Sin comprobar en sesión real que el hook salte con herramientas MCP. Con Bash y con `PowerShell`, sí (26/10:
  bloqueó `git commit` en moneyball-web desde PowerShell).
- Sin comprobar en sesión real: qué `CLAUDE_PROJECT_DIR` llega a los hooks en una sesión de worktree (0.6.0 funciona
  con las dos respuestas), que `verify-on-stop` verifique el worktree y no la carpeta principal, y que el `env` de
  `settings.json` llegue a los hooks. Que el guardián frena un Edit protegido en un worktree sí está probado (28/12).
- Los pasos para actualizar el plugin (README y guía para quien no programa) están reescritos, pero nadie los ha seguido
  de principio a fin ([registro](registro/2026-12-28-luis-cambio-bitacora-0.6.0-publicada.md)).
