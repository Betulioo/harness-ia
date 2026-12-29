// Tests de la plantilla del pre-push: se instala en un repositorio temporal y la lanza git, sin subir nada.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const TEMPLATE = fileURLToPath(new URL("../plugin/skills/instalar-harness/plantillas/pre-push", import.meta.url));

const temporaryDirs = [];
after(() => temporaryDirs.forEach((directory) => rmSync(directory, { recursive: true, force: true })));

const git = (directory, ...args) =>
  execFileSync("git", ["-c", "user.name=prueba", "-c", "user.email=prueba@example.com", "-c", "commit.gpgsign=false", ...args], {
    cwd: directory,
    stdio: "ignore",
  });

/** Repositorio con la plantilla instalada y un worktree, donde git pasa GIT_DIR a los hooks. */
function worktreeWithHook(verifyCommand) {
  const baseDir = mkdtempSync(path.join(tmpdir(), "harness-ia-pre-push-"));
  temporaryDirs.push(baseDir);
  const repositoryDir = path.join(baseDir, "repositorio");
  const worktreeDir = path.join(baseDir, "sesion");
  mkdirSync(repositoryDir);
  git(repositoryDir, "init", "-b", "main");
  git(repositoryDir, "commit", "--allow-empty", "-m", "inicio");
  git(repositoryDir, "worktree", "add", "-b", "sesion", worktreeDir);
  // Con finales CRLF (git en Windows) sh no puede ejecutarla: aquí se prueba el contenido, no los finales de línea.
  const hook = readFileSync(TEMPLATE, "utf8").replaceAll("\r\n", "\n").replaceAll("{{comando de verificación}}", () => verifyCommand);
  const hooksDir = path.join(repositoryDir, ".git", "hooks");
  mkdirSync(hooksDir, { recursive: true });
  writeFileSync(path.join(hooksDir, "pre-push"), hook, { mode: 0o755 });
  return worktreeDir;
}

function runHook(worktreeDir) {
  const result = spawnSync("git", ["hook", "run", "pre-push"], { cwd: worktreeDir, encoding: "utf8" });
  return { exitCode: result.status, output: result.stdout + result.stderr };
}

describe("Plantilla del pre-push", () => {
  it("desde un worktree, la verificación no recibe GIT_DIR: sus tests harían commits en el repositorio real", () => {
    const worktreeDir = worktreeWithHook("echo GIT_DIR=${GIT_DIR:-ninguno}");

    const result = runHook(worktreeDir);

    assert.equal(result.exitCode, 0);
    assert.match(result.output, /^GIT_DIR=ninguno$/m);
  });

  it("si la verificación falla, el push no sale", () => {
    const worktreeDir = worktreeWithHook("false");

    const result = runHook(worktreeDir);

    assert.notEqual(result.exitCode, 0);
    assert.doesNotMatch(result.output, /todo en verde/);
  });
});
