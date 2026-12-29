# 2026-12-28 · luis · cambio/lint-pre-push-ci

Lint, pre-push y CI para este repo, para que se aplique las reglas que instala en otros proyectos. Sin versión nueva: el
plugin se comporta igual.

## Decisiones

- **Dependencias de desarrollo solo para el lint** (luis): `eslint`, `@eslint/js` y `globals`. `plugin/` sigue sin
  ninguna, y ahora lo comprueba el lint: solo importa `node:*` o archivos suyos.
- **Del TFM no se trae la regla contra `!`** (`no-non-null-assertion`): es de TypeScript y aquí no hay. Tampoco las de
  capas y solo lectura, que son de la arquitectura de aquel proyecto. Sí las de nombres, con la misma lista de
  abreviaturas, y la que prohíbe `new Date()` en los tests.
- **CI con dos combinaciones** (luis): Linux con Node 20.19 y Windows con Node 22, sin parar una si falla la otra.
- **`.gitattributes` solo para `.githooks/`** (luis). El resto de archivos no lo necesita (ver Hechos comprobados).

## Hechos comprobados

- Antes de empezar, en `9b24b60`: `npm run verify`, 96 tests en verde.
- La primera pasada del lint dio 2 errores, los dos en `plugin/hooks/config-validation.mjs`: el parámetro `_` de
  `editDistance` (`id-length`) y un error relanzado sin su causa en `compilePattern` (`preserve-caught-error`).
  Corregidos sin `eslint-disable`. Los mensajes no cambian: los hooks solo muestran `error.message`.
- Después: `npm run verify` en verde, lint y 96 tests.
- El lint falla con cada regla rota a propósito, en una copia del repo: nombre de dos letras, `cfg`, `new Date()` en un
  test, e import externo en `plugin/` (normal, dinámico y con `../../`). No protesta por `new Date("2026-12-28")` ni por
  un `import("node:fs")`.
- `pre-push`, sin subir nada: con `refs/heads/main` sale con 1 y no ejecuta `verify`; con una rama de trabajo ejecuta
  `verify` y sale con 0.
- Con los archivos en CRLF (en una copia), lint y 96 tests en verde en Windows.
- Los SHA de `actions/checkout` y `actions/setup-node` son los de sus etiquetas `v6.1.0` y `v7.1.0` (`git ls-remote`).

## Sin comprobar

(Los dos últimos puntos se resuelven en la [entrada del 29/12](2026-12-29-luis-cambio-lint-pre-push-ci.md).)

- Los tests en Linux y con Node 20.19: en local solo se han ejecutado en Windows con Node 22. Lo dirá la CI.
- El `pre-push` desde un worktree: el guardián bloqueó la prueba porque cambiaba `core.hooksPath`.
- `cmd`, que `CLAUDE.md` pone como ejemplo de abreviatura, no está en la lista del TFM, así que el lint no la detecta.
