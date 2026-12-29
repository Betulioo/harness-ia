// Configuración del harness en cada proyecto: `.claude/harness.json`, mezclada con los valores por defecto.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import path from "node:path";
import { compilePattern, toolExpression, validateProjectConfig } from "./config-validation.mjs";

export const CONFIG_PATH = ".claude/harness.json";

// Lo que protege al propio harness: si el agente pudiera editarlo, podría desactivar sus protecciones.
export const HARNESS_PATHS = Object.freeze([
  ".claude/settings.json",
  ".claude/settings.local.json",
  CONFIG_PATH,
  ".githooks/",
  ".github/workflows/",
]);

// Herramientas que mezclan, aprueban o programan el merge de una PR, venga de un MCP o de la app: lo hace una persona.
export const HARNESS_BLOCKED_TOOLS = Object.freeze([
  "/__(merge_pull_request|approve_pull_request|set_auto_merge|enable_auto_merge|enable_pull_request_auto_merge)$/",
]);

export const DEFAULT_CONFIG = Object.freeze({
  mainBranch: "main",
  // "persona": el agente nunca hace commit ni push (los hace alguien técnico).
  // "rama": el agente hace commit y push solo en ramas de trabajo y abre una PR; nada llega a main sin la CI.
  commitPolicy: "persona",
  verifyCommand: null,
  protectedPaths: [],
  blockedTools: [],
  blockedCommands: [],
});

export function loadConfig(projectDir) {
  const configFile = path.join(projectDir, CONFIG_PATH);
  const projectConfig = existsSync(configFile) ? JSON.parse(readFileSync(configFile, "utf8")) : {};
  // Un ajuste mal escrito se descubre al cargar, no a mitad de una evaluación del guardián.
  validateProjectConfig(projectConfig);
  return {
    ...DEFAULT_CONFIG,
    ...projectConfig,
    protectedPaths: [...HARNESS_PATHS, ...(projectConfig.protectedPaths ?? [])],
    blockedTools: [...HARNESS_BLOCKED_TOOLS, ...(projectConfig.blockedTools ?? [])],
  };
}

/**
 * Función que dice si un nombre de herramienta encaja con una entrada de `blockedTools`: nombre exacto, prefijo
 * terminado en `*` (`mcp__vercel__*`) o expresión regular entre barras (`/__execute_sql$/`). La expresión sirve para
 * los conectores que llegan con un prefijo que no se conoce de antemano (`mcp__<uuid>__execute_sql`).
 */
export function toolMatcher(pattern) {
  const expressionText = toolExpression(pattern);
  if (expressionText !== undefined) {
    const expression = compilePattern(expressionText);
    return (toolName) => expression.test(toolName);
  }
  if (pattern.endsWith("*")) return (toolName) => toolName.startsWith(pattern.slice(0, -1));
  return (toolName) => toolName === pattern;
}

/**
 * ¿Hay trabajo sin verificar? Cambios sin commitear o commits que aún no se han subido (por delante de la rama
 * remota o, si no tiene, de la principal). Si git no responde, se verifica: es más seguro que dar el turno por bueno.
 */
export function hasWorkToVerify(directory, mainBranch) {
  const runGit = (args) =>
    execFileSync("git", args, { cwd: directory, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  try {
    if (runGit(["status", "--porcelain"]) !== "") return true;
  } catch {
    return true;
  }
  for (const base of ["@{upstream}", mainBranch]) {
    try {
      return Number(runGit(["rev-list", "--count", `${base}..HEAD`])) > 0;
    } catch {
      // Sin rama remota: se prueba con la principal.
    }
  }
  return true;
}

/**
 * Raíz de la copia de trabajo que contiene `targetPath` (un archivo, que puede no existir aún, o una carpeta), si es
 * del mismo repositorio que `projectDir`: la carpeta principal o uno de sus worktrees, estén donde estén. undefined
 * si es otro repositorio o git no responde.
 */
export function findWorktreeRoot(targetPath, projectDir) {
  const target = readRepository(nearestExistingDir(targetPath));
  const project = readRepository(projectDir);
  if (!target || !project) return undefined;
  return path.relative(target.commonDir, project.commonDir) === "" ? target.root : undefined;
}

function readRepository(directory) {
  try {
    const [root, commonDir] = execFileSync("git", ["rev-parse", "--path-format=absolute", "--show-toplevel", "--git-common-dir"], {
      cwd: directory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    })
      .trim()
      .split(/\r?\n/);
    return root && commonDir ? { root: path.resolve(root), commonDir: path.resolve(commonDir) } : undefined;
  } catch {
    return undefined;
  }
}

/** Write puede crear un archivo en carpetas que aún no existen: git se pregunta desde la más cercana que sí. */
function nearestExistingDir(targetPath) {
  let current = path.resolve(targetPath);
  while (!existsSync(current) && path.dirname(current) !== current) current = path.dirname(current);
  return existsSync(current) && statSync(current).isFile() ? path.dirname(current) : current;
}

const MISSING_FILE_ERRORS = new Set(["ENOENT", "ENOTDIR"]);

/**
 * Ruta real de un archivo: sin enlaces ni nombres cortos de Windows (`ENV~1` es `.env`). Si aún no existe, la de la
 * carpeta más cercana que sí, con el resto detrás. Cualquier otro error se lanza: el guardián bloquea si no puede saber
 * qué archivo es. `native` porque la versión de JavaScript no deshace los nombres cortos.
 */
export function resolveRealPath(targetPath) {
  const absolutePath = path.resolve(targetPath);
  try {
    return realpathSync.native(absolutePath);
  } catch (error) {
    if (!MISSING_FILE_ERRORS.has(error.code)) throw error;
    const parentDir = path.dirname(absolutePath);
    return parentDir === absolutePath ? absolutePath : path.join(resolveRealPath(parentDir), path.basename(absolutePath));
  }
}

/**
 * Modo mantenimiento: solo con `HARNESS_MAINTENANCE=1` puesto al arrancar Claude Code. Si la variable aparece en un
 * archivo de ajustes que el agente podría escribir (el bloque `env` de un settings.json), no vale: Claude Code no le
 * dice al hook de dónde viene la variable, y así el agente no puede activarlo para la sesión siguiente.
 * Devuelve { active, ignoredBecause: [archivos donde aparece] }.
 */
export function readMaintenance(environment, settingsFiles) {
  if (environment.HARNESS_MAINTENANCE !== "1") return { active: false, ignoredBecause: [] };
  const ignoredBecause = settingsFiles.filter(definesMaintenance);
  return { active: ignoredBecause.length === 0, ignoredBecause };
}

function definesMaintenance(settingsFile) {
  if (!existsSync(settingsFile)) return false;
  const text = readFileSync(settingsFile, "utf8");
  try {
    const environment = JSON.parse(text).env;
    return typeof environment === "object" && environment !== null && Object.hasOwn(environment, "HARNESS_MAINTENANCE");
  } catch {
    // Un archivo que no se puede leer como JSON tampoco se da por limpio.
    return text.includes("HARNESS_MAINTENANCE");
  }
}

/** Archivos de ajustes de Claude Code (de la persona y de cada carpeta del proyecto) que pueden definir variables. */
export function settingsFilesFor({ claudeConfigDir, projectDirs }) {
  const userFiles = [path.join(claudeConfigDir, "settings.json"), path.join(claudeConfigDir, "settings.local.json")];
  const projectFiles = [...new Set(projectDirs)].flatMap((directory) => [
    path.join(directory, ".claude", "settings.json"),
    path.join(directory, ".claude", "settings.local.json"),
  ]);
  return [...userFiles, ...projectFiles];
}

/** Rama actual, o "" si no se puede saber (fuera de git o HEAD separado se tratan como la rama principal). */
export function readCurrentBranch(directory) {
  try {
    const branch = execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      cwd: directory,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return branch === "HEAD" ? "" : branch;
  } catch {
    return "";
  }
}
