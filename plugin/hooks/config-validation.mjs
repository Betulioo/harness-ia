// Validación de `.claude/harness.json`. Un ajuste mal escrito que se ignora deja una protección sin efecto sin que
// nadie lo sepa: aquí se convierte en un error, y el guardián bloquea hasta que una persona lo corrija.

export const COMMIT_POLICIES = Object.freeze(["persona", "rama"]);

// `$schema` no configura nada: lo usan los editores para ayudar a escribir el archivo.
const IGNORED_SETTINGS = Object.freeze(["$schema"]);

const MAX_TYPO_DISTANCE = 3;

// Cada ajuste conocido y cómo se comprueba. Una comprobación devuelve la lista de problemas (vacía si está bien).
const SETTING_CHECKS = Object.freeze({
  mainBranch: checkFilledText,
  commitPolicy: checkCommitPolicy,
  verifyCommand: (value, name) => (value === null ? [] : checkFilledText(value, name)),
  protectedPaths: (value, name) => checkList(value, name, checkFilledText),
  blockedTools: (value, name) => checkList(value, name, checkBlockedTool),
  blockedCommands: (value, name) => checkList(value, name, checkBlockedCommand),
});

const BLOCKED_COMMAND_CHECKS = Object.freeze({
  pattern: checkExpression,
  reason: checkText,
});

export const KNOWN_SETTINGS = Object.freeze(Object.keys(SETTING_CHECKS));

/** Lanza un único error con todos los problemas, para no descubrirlos de uno en uno. */
export function validateProjectConfig(projectConfig) {
  const problems = isPlainObject(projectConfig)
    ? checkFields(projectConfig, SETTING_CHECKS, IGNORED_SETTINGS)
    : ["tiene que ser un objeto, con los ajustes entre llaves { }"];
  if (problems.length > 0) throw new Error(`${problems.join("; ")} (lo corrige una persona en un editor de texto)`);
}

export function compilePattern(pattern) {
  try {
    return new RegExp(pattern, "i");
  } catch (error) {
    throw new Error(`la expresión "${pattern}" no es válida (${error.message})`);
  }
}

/** La expresión regular de una entrada de `blockedTools` escrita entre barras; undefined si es un nombre. */
export function toolExpression(toolPattern) {
  const isExpression = toolPattern.length > 2 && toolPattern.startsWith("/") && toolPattern.endsWith("/");
  return isExpression ? toolPattern.slice(1, -1) : undefined;
}

function checkFields(object, checks, ignoredFields = [], prefix = "") {
  return Object.entries(object).flatMap(([field, value]) => {
    if (ignoredFields.includes(field)) return [];
    if (!Object.hasOwn(checks, field)) return [unknownField(field, Object.keys(checks), prefix)];
    return checks[field](value, `${prefix}${field}`);
  });
}

function checkText(value, name) {
  if (typeof value !== "string") return [`\`${name}\` tiene que ser un texto entre comillas`];
  return value.trim() === "" ? [`\`${name}\` está vacío`] : [];
}

/** Texto que las plantillas dejan como hueco `{{…}}` para rellenar. */
function checkFilledText(value, name) {
  const problems = checkText(value, name);
  if (problems.length > 0) return problems;
  return /\{\{.*\}\}/.test(value) ? [`\`${name}\` tiene un hueco de la plantilla sin rellenar (${value})`] : [];
}

function checkCommitPolicy(value, name) {
  return COMMIT_POLICIES.includes(value) ? [] : [`\`${name}\` debe ser ${COMMIT_POLICIES.join(" o ")}, no ${JSON.stringify(value)}`];
}

function checkList(value, name, checkEntry) {
  if (!Array.isArray(value)) return [`\`${name}\` tiene que ser una lista, entre corchetes [ ]`];
  return value.flatMap((entry, i) => checkEntry(entry, `${name}[${i + 1}]`));
}

function checkBlockedTool(value, name) {
  const problems = checkFilledText(value, name);
  if (problems.length > 0) return problems;
  const expression = toolExpression(value);
  return expression === undefined ? [] : checkExpression(expression, name);
}

function checkBlockedCommand(value, name) {
  if (!isPlainObject(value)) return [`\`${name}\` tiene que ser un objeto con \`pattern\` y \`reason\``];
  const missing = Object.keys(BLOCKED_COMMAND_CHECKS)
    .filter((field) => !Object.hasOwn(value, field))
    .map((field) => `a \`${name}\` le falta \`${field}\``);
  return [...checkFields(value, BLOCKED_COMMAND_CHECKS, [], `${name}.`), ...missing];
}

function checkExpression(value, name) {
  const problems = checkText(value, name);
  if (problems.length > 0) return problems;
  try {
    compilePattern(value);
    return [];
  } catch (error) {
    return [`en \`${name}\`, ${error.message}`];
  }
}

function unknownField(field, knownFields, prefix) {
  const suggestion = closestField(field, knownFields);
  const hint = suggestion ? `¿querías decir \`${prefix}${suggestion}\`?` : `los que hay son ${knownFields.join(", ")}`;
  return `\`${prefix}${field}\` no existe: ${hint}`;
}

function closestField(field, knownFields) {
  const [closest] = knownFields
    .map((knownField) => ({ knownField, distance: editDistance(field.toLowerCase(), knownField.toLowerCase()) }))
    .sort((first, second) => first.distance - second.distance);
  return closest.distance <= MAX_TYPO_DISTANCE ? closest.knownField : undefined;
}

/** Letras que hay que añadir, quitar o cambiar para pasar de un texto al otro (distancia de Levenshtein). */
function editDistance(source, target) {
  let previousRow = Array.from({ length: target.length + 1 }, (_, i) => i);
  for (const [sourceIndex, sourceLetter] of [...source].entries()) {
    const currentRow = [sourceIndex + 1];
    for (const [targetIndex, targetLetter] of [...target].entries()) {
      const replaceCost = previousRow[targetIndex] + (sourceLetter === targetLetter ? 0 : 1);
      currentRow.push(Math.min(previousRow[targetIndex + 1] + 1, currentRow[targetIndex] + 1, replaceCost));
    }
    previousRow = currentRow;
  }
  return previousRow.at(-1);
}

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
