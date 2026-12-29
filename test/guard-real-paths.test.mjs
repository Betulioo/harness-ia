// Tests del guardián con archivos de verdad: el mismo archivo escrito con otro nombre (enlace o ruta corta de Windows)
// sigue protegido. Se lanza el script como lo lanza Claude Code.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const GUARD_SCRIPT = fileURLToPath(new URL("../plugin/hooks/guard.mjs", import.meta.url));
const ALLOWED_EXIT_CODE = 0;
const BLOCK_EXIT_CODE = 2;

const temporaryDirs = [];
after(() => temporaryDirs.forEach((directory) => rmSync(directory, { recursive: true, force: true })));

function temporaryDir() {
  const directory = mkdtempSync(path.join(tmpdir(), "harness-ia-rutas-"));
  temporaryDirs.push(directory);
  return directory;
}

function projectWithFiles() {
  const projectDir = path.join(temporaryDir(), "proyecto-con-nombre-largo");
  mkdirSync(path.join(projectDir, ".claude"), { recursive: true });
  writeFileSync(path.join(projectDir, ".claude", "harness.json"), "{}");
  writeFileSync(path.join(projectDir, ".env"), "CLAVE=prueba");
  writeFileSync(path.join(projectDir, "documento-normal.txt"), "texto");
  return projectDir;
}

/** Otra ruta a la misma carpeta. "junction" no pide permisos de administrador en Windows; en Linux es un enlace normal. */
function linkTo(directory) {
  const link = path.join(temporaryDir(), "enlace");
  symlinkSync(directory, link, "junction");
  return link;
}

/** Nombre corto que Windows da al archivo (ENV~1), o undefined si el disco no los crea. */
function shortNameOf(directory, fileName) {
  const shortName = execFileSync("cmd.exe", ["/d", "/c", `for %I in (${fileName}) do @echo %~snxI`], {
    cwd: directory,
    encoding: "utf8",
    windowsVerbatimArguments: true,
  }).trim();
  return shortName.includes("~") ? shortName : undefined;
}

function runGuard({ projectDir, toolName, filePath }) {
  const result = spawnSync(process.execPath, [GUARD_SCRIPT], {
    input: JSON.stringify({ cwd: projectDir, tool_name: toolName, tool_input: { file_path: filePath } }),
    encoding: "utf8",
    env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir, HARNESS_MAINTENANCE: "" },
  });
  return result.status;
}

describe("El mismo archivo por otra ruta", () => {
  it("bloquea editar una ruta protegida a través de un enlace, exista ya el archivo o no", () => {
    const projectDir = projectWithFiles();
    const link = linkTo(projectDir);

    const results = [
      runGuard({ projectDir, toolName: "Edit", filePath: path.join(link, ".claude", "harness.json") }),
      runGuard({ projectDir, toolName: "Write", filePath: path.join(link, ".github", "workflows", "nuevo.yml") }),
    ];

    assert.deepEqual(results, [BLOCK_EXIT_CODE, BLOCK_EXIT_CODE]);
  });

  it("permite editar por el enlace un archivo normal, y trabajar con el proyecto abierto por el enlace", () => {
    const projectDir = projectWithFiles();
    const link = linkTo(projectDir);

    const results = [
      runGuard({ projectDir, toolName: "Edit", filePath: path.join(link, "documento-normal.txt") }),
      runGuard({ projectDir: link, toolName: "Edit", filePath: path.join(link, "documento-normal.txt") }),
    ];

    assert.deepEqual(results, [ALLOWED_EXIT_CODE, ALLOWED_EXIT_CODE]);
  });

  it("en Windows, bloquea las credenciales y las rutas protegidas escritas con su nombre corto", { skip: process.platform !== "win32" }, (testContext) => {
    const projectDir = projectWithFiles();
    const configDir = path.join(projectDir, ".claude");
    const shortNames = [shortNameOf(projectDir, ".env"), shortNameOf(configDir, "harness.json"), shortNameOf(projectDir, "documento-normal.txt")];
    if (shortNames.includes(undefined)) return testContext.skip("este disco no crea nombres cortos");
    const [secretName, configName, documentName] = shortNames;

    const results = [
      runGuard({ projectDir, toolName: "Read", filePath: path.join(projectDir, secretName) }),
      runGuard({ projectDir, toolName: "Edit", filePath: path.join(configDir, configName) }),
      runGuard({ projectDir, toolName: "Edit", filePath: path.join(projectDir, documentName) }),
    ];

    assert.deepEqual(results, [BLOCK_EXIT_CODE, BLOCK_EXIT_CODE, ALLOWED_EXIT_CODE]);
  });
});
