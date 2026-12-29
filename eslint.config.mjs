// Lint: las reglas de CLAUDE.md que se pueden comprobar solas (nombres completos y plugin sin dependencias) y las
// recomendadas de ESLint. Las de nombres y la de fechas vienen del TFM; todo es error, para que `verify` falle.
import eslintJs from "@eslint/js";
import globals from "globals";

/**
 * Lo que puede importar plugin/: Node o un archivo suyo. Solo se admite un `../` porque el código está en
 * plugin/hooks/ y con dos se saldría del plugin. La barra va como \x2F: los selectores de ESLint no admiten `/`.
 */
const ALLOWED_PLUGIN_IMPORT = "node:|\\.{1,2}\\x2F(?!.*\\.\\.)";

const PLUGIN_IMPORT_MESSAGE = "plugin/ solo importa node:* o archivos del propio plugin: se instala sin dependencias.";

export default [
  { linterOptions: { reportUnusedDisableDirectives: "error" } },
  eslintJs.configs.recommended,
  { languageOptions: { globals: globals.node } },

  // --- Nombres legibles (CLAUDE.md, "Convenciones") ---
  {
    rules: {
      // properties "never": los campos que imponen Claude Code, ESLint o Node se dejan como vienen.
      "id-length": ["error", { min: 3, exceptions: ["id", "i"], properties: "never" }],
      // Abreviaturas de 3+ letras que id-length no detecta.
      "id-denylist": ["error", "cmd", "prs", "ctx", "deps", "opts", "res", "req", "cfg", "tmp", "val", "obj", "arr", "str", "num", "idx", "cb"],
    },
  },

  // Un test que lee la hora real pasa hoy y falla mañana (skill tests-semanticos).
  {
    files: ["test/**/*.mjs"],
    rules: {
      "no-restricted-syntax": ["error", {
        selector: "NewExpression[callee.name='Date'][arguments.length=0]",
        message: "Fecha fija en tests: usa una fecha ISO literal.",
      }],
    },
  },

  // --- El plugin se instala sin `npm install`: un import externo fallaría en cada equipo ---
  {
    files: ["plugin/**/*.mjs"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{ regex: `^(?!${ALLOWED_PLUGIN_IMPORT})`, message: PLUGIN_IMPORT_MESSAGE }],
      }],
      // no-restricted-imports no mira los `import()` dinámicos.
      "no-restricted-syntax": ["error", {
        selector: `ImportExpression:not([source.value=/^(${ALLOWED_PLUGIN_IMPORT})/])`,
        message: PLUGIN_IMPORT_MESSAGE,
      }],
    },
  },
];
