# 2026-12-28 · luis · cambio/marketplace-con-version

Solo documentación: la orden `claude plugin marketplace add` lleva la versión cuando el proyecto la fija con `ref`.

## Errores y correcciones

- El README y la guía para quien no programa pedían `claude plugin marketplace add Betulioo/harness-ia` también con la
  versión fijada → en el equipo de luis falló con «its source doesn't match its extraKnownMarketplaces entry», y con
  `Betulioo/harness-ia@v0.7.0` funcionó (lo probó luis; está en el registro de moneyball-web del 28/12,
  `cambio/prueba-plugin-0.7.0`) → corregido en la instalación y en la actualización de los dos documentos. La orden sin
  versión se queda solo para proyectos sin `ref`.

## Hechos comprobados

- La 0.7.0 está publicada: `origin/main` y la etiqueta `v0.7.0` apuntan a `1fb3e62` (PR #3 y #4). En el equipo de luis,
  `claude plugin list` muestra las dos copias (`user` y `project`) en la 0.7.0.
