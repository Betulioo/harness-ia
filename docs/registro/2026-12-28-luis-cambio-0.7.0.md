# 2026-12-28 · luis · cambio/0.7.0

Versión 0.7.0: `harness.json` se valida al cargar (`plugin/hooks/config-validation.mjs`). Rama sacada de
`cambio/bitacora-0.6.0-publicada`, aún sin mezclar, porque las dos tocan el README y la bitácora.

## Decisiones

- **Un ajuste desconocido bloquea, no solo avisa** (luis). Es lo que ya pasaba con un `commitPolicy` incorrecto. Un aviso
  se puede perder y la protección seguiría sin efecto. Coste: con el archivo mal, el agente no puede usar ninguna
  herramienta, tampoco en mantenimiento, y lo corrige una persona. Un ajuste de una versión futura también bloquea en
  los equipos atrasados.
- Fuera de esta versión: la UI, los perfiles, el `ref` de la plantilla y comprobar que la rama y las rutas existan.

## Hechos comprobados

- Con la 0.6.0, de 15 configuraciones erróneas 11 pasaban sin aviso. Entre ellas, `protectedPath` (rutas sin proteger),
  `mainBranch` vacío o con `{{main}}`, y una orden bloqueada sin `pattern`, que coincide con todas. Con la 0.7.0, las 15
  dan error y dicen qué está mal.
- El `harness.json` de moneyball-web carga sin errores con la 0.7.0.
- `npm run verify`: 96 tests en verde (15 nuevos).

## Sin comprobar

- Una sesión real con la 0.7.0 instalada. El guardián solo se ha lanzado desde los tests.
- Que bloquee también en mantenimiento no tiene test: el guardián instalado impide al agente escribir un archivo de
  otro proyecto que nombre la variable. Se deduce de `guard.mjs`, que carga la configuración antes de mirar el
  mantenimiento.

## Errores y correcciones

- `instalar-harness` copiaba la plantilla y después rellenaba los huecos → con la validación, el agente se quedaría
  bloqueado a mitad → la skill pide escribir `harness.json` de una vez y ya relleno.
