// Tests de la validación de harness.json: ningún ajuste mal escrito se ignora, y lo correcto no se rechaza.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { KNOWN_SETTINGS, validateProjectConfig } from "../plugin/hooks/config-validation.mjs";
import { DEFAULT_CONFIG } from "../plugin/hooks/config.mjs";

const GUARD_SCRIPT = fileURLToPath(new URL("../plugin/hooks/guard.mjs", import.meta.url));
const BLOCK_EXIT_CODE = 2;

const temporaryDirs = [];
after(() => temporaryDirs.forEach((directory) => rmSync(directory, { recursive: true, force: true })));

const validating = (projectConfig) => () => validateProjectConfig(projectConfig);

/** Lanza el guardián como lo lanza Claude Code, con la lectura de un archivo cualquiera del proyecto. */
function runGuardOnRead(projectConfig) {
  const projectDir = mkdtempSync(path.join(tmpdir(), "harness-ia-validacion-"));
  temporaryDirs.push(projectDir);
  mkdirSync(path.join(projectDir, ".claude"));
  writeFileSync(path.join(projectDir, ".claude", "harness.json"), JSON.stringify(projectConfig));
  const result = spawnSync(process.execPath, [GUARD_SCRIPT], {
    input: JSON.stringify({ cwd: projectDir, tool_name: "Read", tool_input: { file_path: path.join(projectDir, "a.txt") } }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir },
  });
  return { exitCode: result.status, message: result.stderr };
}

describe("Validación de harness.json: lo que rechaza", () => {
  it("un ajuste desconocido es un error y sugiere el que se le parece", () => {
    assert.throws(validating({ protectedPath: ["src/"] }), /`protectedPath` no existe: ¿querías decir `protectedPaths`\?/);
  });

  it("un ajuste que no se parece a ninguno enumera los que hay", () => {
    assert.throws(validating({ idioma: "es" }), /`idioma` no existe: los que hay son mainBranch, commitPolicy/);
  });

  it("el archivo tiene que ser un objeto", () => {
    [[], null, "main", 5].forEach((content) => assert.throws(validating(content), /tiene que ser un objeto/));
  });

  it("un texto donde va una lista es un error, no se parte en letras", () => {
    ["protectedPaths", "blockedTools", "blockedCommands"].forEach((setting) =>
      assert.throws(validating({ [setting]: "src/" }), new RegExp(`\`${setting}\` tiene que ser una lista`)),
    );
  });

  it("los textos tienen que ser textos y no estar vacíos", () => {
    const wrongType = [{ mainBranch: ["main"] }, { verifyCommand: 5 }, { protectedPaths: [5] }, { blockedTools: [null] }];
    const empty = [{ mainBranch: "" }, { verifyCommand: " " }, { protectedPaths: [""] }, { blockedTools: [""] }];

    wrongType.forEach((content) => assert.throws(validating(content), /tiene que ser un texto/));
    empty.forEach((content) => assert.throws(validating(content), /está vacío/));
  });

  it("un hueco de la plantilla sin rellenar es un error", () => {
    const unfilled = [{ mainBranch: "{{main}}" }, { verifyCommand: "{{npm run verify}}" }, { protectedPaths: ["{{carpeta de migraciones}}/"] }];

    unfilled.forEach((content) => assert.throws(validating(content), /sin rellenar/));
  });

  it("una orden bloqueada sin pattern es un error: coincidiría con todas", () => {
    const loading = validating({ blockedCommands: [{ patern: "psql", reason: "x" }] });

    assert.throws(loading, /`blockedCommands\[1\]\.patern` no existe: ¿querías decir `blockedCommands\[1\]\.pattern`\?/);
    assert.throws(loading, /a `blockedCommands\[1\]` le falta `pattern`/);
  });

  it("una orden bloqueada necesita reason, y no puede ser un texto suelto", () => {
    assert.throws(validating({ blockedCommands: [{ pattern: "psql" }] }), /le falta `reason`/);
    assert.throws(validating({ blockedCommands: ["psql"] }), /tiene que ser un objeto con `pattern` y `reason`/);
  });

  it("muestra todos los problemas a la vez", () => {
    const loading = validating({ mainBranch: "", commitPolicy: "ramas", blockedTools: ["/(/"] });

    assert.throws(loading, (error) => [/mainBranch/, /commitPolicy/, /no es válida/].every((expected) => expected.test(error.message)));
  });
});

describe("Validación de harness.json: lo que acepta", () => {
  it("un objeto vacío, solo algunos ajustes, `$schema` o verifyCommand en null", () => {
    const accepted = [{}, { commitPolicy: "rama" }, { $schema: "./harness.schema.json" }, { verifyCommand: null }, { protectedPaths: [] }];

    accepted.forEach((content) => assert.doesNotThrow(validating(content)));
  });

  it("una configuración completa, con las tres formas de blockedTools", () => {
    const complete = {
      mainBranch: "main",
      commitPolicy: "rama",
      verifyCommand: "npm run verify",
      protectedPaths: ["package.json", "supabase/"],
      blockedTools: ["mcp__supabase__execute_sql", "mcp__vercel__*", "/__(apply_migration|execute_sql)$/"],
      blockedCommands: [{ pattern: "supabase\\s+db\\s+push", reason: "las migraciones las aplica una persona" }],
    };

    assert.doesNotThrow(validating(complete));
  });

  it("las llaves dobles dentro de un pattern no son un hueco", () => {
    const content = { blockedCommands: [{ pattern: "docker inspect .*{{.*}}", reason: "x" }] };

    assert.doesNotThrow(validating(content));
  });

  it("conoce exactamente los ajustes que tienen valor por defecto", () => {
    assert.deepEqual([...KNOWN_SETTINGS].sort(), Object.keys(DEFAULT_CONFIG).sort());
  });
});

describe("El guardián con harness.json", () => {
  it("mal escrito, bloquea hasta una lectura y dice qué corregir y quién", () => {
    const result = runGuardOnRead({ protectedPath: ["src/"] });

    assert.equal(result.exitCode, BLOCK_EXIT_CODE);
    assert.match(result.message, /harness\.json no es válido: `protectedPath` no existe.*lo corrige una persona/);
  });

  it("correcto, deja leer", () => {
    assert.equal(runGuardOnRead({ protectedPaths: ["src/"] }).exitCode, 0);
  });
});
