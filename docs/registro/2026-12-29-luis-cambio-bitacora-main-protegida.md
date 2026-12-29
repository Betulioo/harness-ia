# 2026-12-29 · luis · cambio/bitacora-main-protegida

Cierre del lint, el pre-push y la CI de este repo: la bitácora al día, con la PR #6 mezclada y `main` protegida. Solo
documentación. Sigue a la [entrada de `cambio/lint-pre-push-ci`](2026-12-29-luis-cambio-lint-pre-push-ci.md).

## Hechos comprobados

- CI en verde en Linux (Node 20.19) y Windows (Node 22), en la PR (`bd53601`) y en `main` tras mezclar (`ddff50e`).
  Confirma los dos arreglos de los tests, y es la primera vez que consta que pasan en Linux.
- `.githooks/pre-push` está en `main` como ejecutable (`git ls-tree`, modo 100755).
- `main` está protegida por la regla `Protect`, activa: exige PR (0 aprobaciones) y las dos comprobaciones de la CI, y
  bloquea el force-push y el borrado (API pública de GitHub, sin intentar un push).

## Sin comprobar

- Si la regla `Protect` tiene excepciones (Bypass list): la API pública no las muestra.
