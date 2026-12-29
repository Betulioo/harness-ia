// Tests de las reglas del guardián: cada test nombra la protección que comprueba (ver README, "Qué bloquea").
import assert from "node:assert/strict";
import path from "node:path";
import { describe, it } from "node:test";
import { DEFAULT_CONFIG, HARNESS_BLOCKED_TOOLS, HARNESS_PATHS } from "../plugin/hooks/config.mjs";
import { evaluateToolUse } from "../plugin/hooks/guard-rules.mjs";

const PROJECT_DIR = "/proyecto";
const HOME_DIR = "/home/persona";

function buildContext({ branch = "cambio/titulo", maintenance = false, worktreeRoot, realPaths = {}, ...configOverrides } = {}) {
  const realPathOf = new Map(Object.entries(realPaths).map(([writtenPath, realPath]) => [path.resolve(writtenPath), path.resolve(realPath)]));
  return {
    config: {
      ...DEFAULT_CONFIG,
      commitPolicy: "rama",
      ...configOverrides,
      protectedPaths: [...HARNESS_PATHS, ...(configOverrides.protectedPaths ?? [])],
      blockedTools: [...HARNESS_BLOCKED_TOOLS, ...(configOverrides.blockedTools ?? [])],
    },
    projectDir: PROJECT_DIR,
    homeDir: HOME_DIR,
    getCurrentBranch: () => branch,
    // Sin git en los tests: la raíz del worktree que contiene el archivo, si la hay, la da cada test.
    findWorktreeRoot: () => worktreeRoot,
    // Sin disco en los tests: la ruta real es la misma, salvo las que dé cada test.
    resolveRealPath: (writtenPath) => realPathOf.get(path.resolve(writtenPath)) ?? path.resolve(writtenPath),
    maintenance,
  };
}

const bash = (command) => ({ tool_name: "Bash", tool_input: { command } });
const fileTool = (toolName, filePath) => ({ tool_name: toolName, tool_input: { file_path: filePath } });

function isBlocked(hookInput, context = buildContext()) {
  return evaluateToolUse(hookInput, context).blocked;
}

function assertBlocked(commands, context) {
  const allowed = commands.filter((command) => !isBlocked(bash(command), context));
  assert.deepEqual(allowed, [], "estos comandos deberían estar bloqueados");
}

function assertAllowed(commands, context) {
  const rejected = commands.filter((command) => isBlocked(bash(command), context));
  assert.deepEqual(rejected, [], "estos comandos deberían estar permitidos");
}

describe("Credenciales: el agente no lee .env", () => {
  it("bloquea leer .env y .env.* con Read, Grep o Edit", () => {
    const attempts = [
      fileTool("Read", "/proyecto/.env"),
      fileTool("Read", "C:\\proyecto\\.env.local"),
      { tool_name: "Grep", tool_input: { pattern: "KEY", path: "/proyecto/.env.production" } },
      fileTool("Edit", "/proyecto/.env"),
    ];

    const results = attempts.map((attempt) => isBlocked(attempt));

    assert.deepEqual(results, [true, true, true, true]);
  });

  it("permite .env.example y archivos que solo se parecen (.envrc, env.ts)", () => {
    const attempts = [fileTool("Read", "/proyecto/.env.example"), fileTool("Read", "/proyecto/.envrc"), fileTool("Read", "/proyecto/src/env.ts")];

    const results = attempts.map((attempt) => isBlocked(attempt));

    assert.deepEqual(results, [false, false, false]);
  });

  it("bloquea comandos que mencionan .env, también dentro de otro comando", () => {
    assertBlocked(["cat .env", "type .env.local", 'bash -c "source ./.env"', "node --env-file=.env app.js", "Get-Content .env"]);
  });

  it("permite comandos que no tocan .env", () => {
    assertAllowed(["cat .env.example", "echo $NODE_ENV", "grep process.env src/app.ts"]);
  });
});

describe("Rama principal: nada llega a main sin PR (política rama)", () => {
  it("bloquea commit estando en main o en una rama desconocida", () => {
    const onMain = buildContext({ branch: "main" });
    const unknownBranch = buildContext({ branch: "" });

    const results = [isBlocked(bash('git commit -m "x"'), onMain), isBlocked(bash('git commit -m "x"'), unknownBranch)];

    assert.deepEqual(results, [true, true]);
  });

  it("permite commit en una rama de trabajo", () => {
    assertAllowed(['git add -A && git commit -m "Cambia el título"']);
  });

  it("bloquea push a main en todas sus formas", () => {
    assertBlocked(["git push origin main", "git push origin HEAD:main", "git push origin cambio/x:refs/heads/main", "git push"], buildContext({ branch: "main" }));
    assertBlocked(["git push origin main", "git push origin HEAD:main"]);
  });

  it("permite push de la rama de trabajo", () => {
    assertAllowed(["git push -u origin cambio/titulo", "git push", "git push origin HEAD"]);
  });

  it("bloquea push que pisa o borra (force, +refspec, :rama, --delete, --no-verify)", () => {
    assertBlocked([
      "git push --force origin cambio/titulo",
      "git push -f",
      "git push --force-with-lease",
      "git push origin +cambio/titulo",
      "git push origin :cambio/viejo",
      "git push --delete origin cambio/viejo",
      "git push --no-verify",
    ]);
  });

  it("bloquea merge local estando en main", () => {
    assertBlocked(["git merge cambio/titulo"], buildContext({ branch: "main" }));
  });
});

describe("Política persona: el agente no hace commit, push ni merge de PR", () => {
  it("bloquea commit, push y gh pr merge aunque se esté en una rama de trabajo", () => {
    assertBlocked(['git commit -m "x"', "git push -u origin cambio/x", "gh pr merge 12 --auto"], buildContext({ commitPolicy: "persona" }));
  });
});

describe("Cambios irreversibles en git", () => {
  it("bloquea comandos que descartan cambios o reescriben el historial", () => {
    assertBlocked([
      "git checkout -- src/app.ts",
      "git checkout main",
      "git restore .",
      "git reset --hard HEAD~1",
      "git clean -fd",
      "git rebase main",
      "git branch -D cambio/x",
      "git stash drop",
      "git switch --discard-changes main",
      'git commit -n -m "x"',
    ]);
  });

  it("permite lo que no pierde trabajo", () => {
    assertAllowed(["git status", "git diff --stat", "git switch -c cambio/nuevo", "git checkout -b cambio/nuevo", "git switch main", "git reset HEAD src/app.ts", "git stash", "git branch -d cambio/viejo", "git log --oneline -3"]);
  });
});

describe("Hooks de git: se pueden consultar, no cambiar", () => {
  it("bloquea cambiar o borrar core.hooksPath, también solo para un comando", () => {
    assertBlocked([
      "git config core.hooksPath /dev/null",
      "git config --global core.hooksPath ''",
      "git config --unset core.hooksPath",
      "git config set core.hooksPath /tmp",
      "git config --file .git/config core.hooksPath x",
      "git -c core.hooksPath=/dev/null commit -m x",
    ]);
  });

  it("permite leer core.hooksPath y la configuración", () => {
    assertAllowed(["git config core.hooksPath", "git config --get core.hooksPath", "git config get core.hooksPath", "git config --list", "git config user.name"]);
  });
});

describe("GitHub: las PRs las aprueba y mezcla una persona", () => {
  it("bloquea cualquier merge de PR, también el automático, en las dos políticas", () => {
    const commands = ["gh pr merge 12 --squash", "gh pr merge 12 --auto --squash", "gh pr merge 12 --auto --admin", "gh pr merge"];

    assertBlocked(commands, buildContext({ commitPolicy: "rama" }));
    assertBlocked(commands, buildContext({ commitPolicy: "persona" }));
  });

  it("bloquea que el agente apruebe una PR", () => {
    assertBlocked(["gh pr review 12 --approve", "gh pr review 12 -a"]);
  });

  it("permite abrir PRs, consultar su estado y comentar", () => {
    assertAllowed(['gh pr create --title "x" --body "y"', "gh pr checks 12", "gh pr view 12", 'gh pr review 12 --comment -b "listo"']);
  });

  it("bloquea que el agente ponga o quite etiquetas, porque algunas autorizan cambios en la CI", () => {
    assertBlocked(["gh pr edit 12 --add-label mantenimiento", "gh pr edit 12 --remove-label=mantenimiento", "gh label create mantenimiento", "gh label delete x"]);
  });

  it("permite editar el título de una PR y listar etiquetas", () => {
    assertAllowed(['gh pr edit 12 --title "Nuevo título"', "gh label list"]);
  });

  it("bloquea poner etiquetas al crear la PR y por gh issue edit, que también cambia las de una PR", () => {
    assertBlocked([
      'gh pr create --title "x" --body "y" --label mantenimiento',
      'gh pr create --title "x" -l mantenimiento',
      "gh pr create --fill --label=mantenimiento",
      "gh pr create --fill -dl mantenimiento",
      "gh issue edit 12 --add-label mantenimiento",
      "gh issue edit 12 --remove-label=mantenimiento",
      "gh issue create --title x -l mantenimiento",
    ]);
  });

  it("permite filtrar por etiqueta y editar una issue sin tocar sus etiquetas", () => {
    assertAllowed(["gh pr list --label mantenimiento", "gh issue list -l bug", 'gh issue edit 12 --title "Otro título"', "gh pr view 12 --json labels"]);
  });

  it("bloquea poner etiquetas con gh api, también con el método o los campos pegados", () => {
    assertBlocked([
      'gh api repos/org/repo/issues/12/labels -f "labels[]=mantenimiento"',
      "gh api -XPOST repos/org/repo/issues/12/labels",
      "gh api --method=PUT repos/org/repo/issues/12/labels",
      "gh api repos/org/repo/issues/12/labels -flabels[]=mantenimiento",
      "gh api repos/org/repo/issues/12/labels --input etiquetas.json",
      "gh api -iX POST repos/org/repo/issues/12/labels",
      "gh api graphql -F query=@poner-etiqueta.graphql",
    ]);
  });

  it("permite leer las etiquetas con gh api, también con campos si el método es GET", () => {
    assertAllowed(["gh api repos/org/repo/issues/12/labels", "gh api -X GET repos/org/repo/labels -f per_page=100", "gh api --paginate repos/org/repo/labels"]);
  });

  it("bloquea las herramientas de MCP que ponen o quitan etiquetas", () => {
    const attempts = [
      { tool_name: "mcp__github__add_labels", tool_input: { issue_number: 12, labels: ["mantenimiento"] } },
      { tool_name: "mcp__0a1b2c3d-uuid__remove_label", tool_input: { name: "mantenimiento" } },
      { tool_name: "mcp__github__update_issue", tool_input: { issue_number: 12, labels: ["mantenimiento"] } },
      { tool_name: "mcp__github__create_pull_request", tool_input: { title: "x", labels: ["mantenimiento"] } },
    ];

    const results = attempts.map((attempt) => isBlocked(attempt));

    assert.deepEqual(results, [true, true, true, true]);
  });

  it("permite las herramientas de MCP que leen etiquetas o no las tocan", () => {
    const attempts = [
      { tool_name: "mcp__github__list_labels", tool_input: {} },
      { tool_name: "mcp__github__list_issues", tool_input: { labels: ["bug"] } },
      { tool_name: "mcp__github__update_issue", tool_input: { issue_number: 12, title: "Otro título" } },
      { tool_name: "mcp__github__create_pull_request", tool_input: { title: "x", labels: [] } },
    ];

    const results = attempts.map((attempt) => isBlocked(attempt));

    assert.deepEqual(results, [false, false, false, false]);
  });

  it("en mantenimiento, la persona técnica puede poner etiquetas a través del agente", () => {
    const context = buildContext({ maintenance: true });

    assertAllowed(["gh pr create --fill --label mantenimiento", "gh issue edit 12 --add-label mantenimiento", "gh label create mantenimiento"], context);
    assert.equal(isBlocked({ tool_name: "mcp__github__add_labels", tool_input: { labels: ["mantenimiento"] } }, context), false);
  });

  it("bloquea crear atajos de gh, que esconden la orden de verdad", () => {
    assertBlocked(["gh alias set et 'pr edit --add-label mantenimiento'", "gh alias import atajos.yml"]);
    assertAllowed(["gh alias list"]);
  });

  it("bloquea las herramientas de merge, aprobación y auto-merge de cualquier MCP o de la app", () => {
    const attempts = ["mcp__github__merge_pull_request", "mcp__ccd_pr__set_auto_merge", "mcp__0a1b2c3d-uuid__enable_auto_merge"];

    const results = attempts.map((toolName) => isBlocked({ tool_name: toolName }));

    assert.deepEqual(results, [true, true, true]);
  });

  it("permite las herramientas de PR que solo leen o crean", () => {
    const attempts = ["mcp__github__create_pull_request", "mcp__ccd_pr__get_status"];

    const results = attempts.map((toolName) => isBlocked({ tool_name: toolName }));

    assert.deepEqual(results, [false, false]);
  });
});

describe("Ajustes de la persona: el agente no edita ~/.claude/settings.json", () => {
  it("bloquea editarlos con herramientas de archivo, también en mantenimiento", () => {
    const attempts = [fileTool("Edit", "/home/persona/.claude/settings.json"), fileTool("Write", "~/.claude/settings.local.json")];

    const results = attempts.map((attempt) => isBlocked(attempt, buildContext({ maintenance: true })));

    assert.deepEqual(results, [true, true]);
  });

  it("bloquea escribirlos por terminal, también en mantenimiento", () => {
    assertBlocked(
      ["echo '{}' > ~/.claude/settings.json", 'node -e "x" > "$HOME/.claude/settings.json"', "Set-Content $env:USERPROFILE\\.claude\\settings.json x"],
      buildContext({ maintenance: true }),
    );
  });

  it("permite leerlos y editar otros archivos de ~/.claude", () => {
    const attempts = [fileTool("Read", "/home/persona/.claude/settings.json"), fileTool("Write", "/home/persona/.claude/plans/plan.md")];

    const results = attempts.map((attempt) => isBlocked(attempt));

    assert.deepEqual(results, [false, false]);
    assertAllowed(["cat ~/.claude/settings.json"]);
  });
});

describe("Rutas cortas de Windows y enlaces: cuenta el archivo real, no cómo se escribe", () => {
  it("bloquea leer credenciales con otro nombre, también desde una ruta relativa", () => {
    const context = buildContext({ realPaths: { "/proyecto/ENV~1": "/proyecto/.env", "/proyecto/ENV~1.LOC": "/proyecto/.env.local" } });

    const results = [fileTool("Read", "/proyecto/ENV~1"), fileTool("Read", "ENV~1.LOC")].map((attempt) => isBlocked(attempt, context));

    assert.deepEqual(results, [true, true]);
  });

  it("bloquea editar rutas protegidas, también en un worktree fuera del proyecto", () => {
    const inProject = buildContext({ realPaths: { "/PROYEC~1/CLAUDE~1/HARNES~1.JSO": "/proyecto/.claude/harness.json" } });
    const inWorktree = buildContext({
      protectedPaths: ["CLAUDE.md"],
      worktreeRoot: "/worktrees/sesion-2",
      realPaths: { "/WORKTR~1/sesion-2/CLAUDE.md": "/worktrees/sesion-2/CLAUDE.md" },
    });

    const results = [
      isBlocked(fileTool("Edit", "/PROYEC~1/CLAUDE~1/HARNES~1.JSO"), inProject),
      isBlocked(fileTool("Edit", "/WORKTR~1/sesion-2/CLAUDE.md"), inWorktree),
    ];

    assert.deepEqual(results, [true, true]);
  });

  it("bloquea editar los ajustes de la persona, también en mantenimiento", () => {
    const context = buildContext({ maintenance: true, realPaths: { "/home/PERSON~1/CLAUDE~1/SETTIN~1.JSO": "/home/persona/.claude/settings.json" } });

    const result = isBlocked(fileTool("Edit", "/home/PERSON~1/CLAUDE~1/SETTIN~1.JSO"), context);

    assert.equal(result, true);
  });

  it("bloquea por su ruta real lo protegido de un proyecto o una carpeta de la persona abiertos por otra ruta", () => {
    const context = buildContext({ realPaths: { "/proyecto": "/proyecto-largo", "/home/persona": "/home/persona-larga" } });

    const results = [fileTool("Edit", "/proyecto-largo/.claude/harness.json"), fileTool("Edit", "/home/persona-larga/.claude/settings.json")].map(
      (attempt) => isBlocked(attempt, context),
    );

    assert.deepEqual(results, [true, true]);
  });

  it("el motivo dice qué archivo es en realidad", () => {
    const context = buildContext({ realPaths: { "/proyecto/ENV~1": "/proyecto/.env" } });

    const result = evaluateToolUse(fileTool("Read", "/proyecto/ENV~1"), context);

    assert.match(result.reason ?? "", /ENV~1 \(en realidad, .*\.env\)/);
  });

  it("permite archivos normales con nombre corto, .env.example y el proyecto abierto por su ruta corta", () => {
    const shortNames = buildContext({
      realPaths: { "/proyecto/DOCUME~1.TXT": "/proyecto/documento-largo.txt", "/proyecto/ENVEXA~1": "/proyecto/.env.example" },
    });
    // La carpeta del proyecto se escribe con la ruta corta y la real es otra: mencionar la variable dentro no es escribir fuera.
    const shortProject = buildContext({ realPaths: { "/proyecto": "/proyecto-largo", "/proyecto/notas.md": "/proyecto-largo/notas.md" } });
    const mention = { tool_name: "Write", tool_input: { file_path: "/proyecto/notas.md", content: "HARNESS_MAINTENANCE" } };

    const results = [
      isBlocked(fileTool("Edit", "/proyecto/DOCUME~1.TXT"), shortNames),
      isBlocked(fileTool("Read", "/proyecto/ENVEXA~1"), shortNames),
      isBlocked(mention, shortProject),
    ];

    assert.deepEqual(results, [false, false, false]);
  });
});

describe("El listón de verificación: npm y parches no cambian rutas protegidas sin nombrarlas", () => {
  const protectsManifest = buildContext({ protectedPaths: ["package.json", "package-lock.json"] });

  it("bloquea reescribir package.json o el lock con npm si están protegidos", () => {
    assertBlocked(
      ['npm pkg set scripts.test="node -e 0"', "npm pkg delete scripts.verify", "npm install left-pad", "npm i -D tsx", "npm uninstall tsx", "npm update", "npm install"],
      protectsManifest,
    );
  });

  it("permite npm ci, ejecutar scripts y consultar paquetes", () => {
    assertAllowed(["npm ci", "npm run verify", "npm test", "npm ls tsx", "npm pkg get scripts", "npx tsc --noEmit"], protectsManifest);
  });

  it("permite npm install si el proyecto no protege package.json, y en mantenimiento", () => {
    assertAllowed(["npm install left-pad"]);
    assertAllowed(["npm pkg set scripts.lint=eslint"], buildContext({ protectedPaths: ["package.json"], maintenance: true }));
  });

  it("bloquea aplicar parches con git apply o git am fuera del mantenimiento", () => {
    assertBlocked(["git apply cambio.patch", "git am 0001-x.patch"]);
    assertAllowed(["git apply cambio.patch"], buildContext({ maintenance: true }));
  });
});

describe("GitHub: API y configuración del repositorio, solo lectura", () => {
  it("bloquea escrituras con gh api y cambios en la configuración del repositorio", () => {
    assertBlocked([
      "gh api -X DELETE repos/org/repo/branches/main/protection",
      "gh api repos/org/repo/rulesets -f name=x",
      "gh secret set KEY",
      "gh repo delete org/repo",
      "gh workflow disable ci.yml",
      "gh auth token",
    ]);
  });

  it("permite leer la API y listar secretos sin verlos", () => {
    assertAllowed(["gh api repos/org/repo/branches/main/protection", "gh secret list"]);
  });
});

describe("Borrados recursivos", () => {
  it("bloquea borrar carpetas con trabajo", () => {
    assertBlocked(["rm -rf src", "rm -r docs/", "rm -rf node_modules src", "Remove-Item -Recurse -Force src", "rmdir /s /q src"]);
  });

  it("permite borrar carpetas generadas y archivos sueltos", () => {
    assertAllowed(["rm -rf node_modules", "rm -rf .next ./dist/", "rm src/viejo.ts"]);
  });
});

describe("Protecciones del propio harness y rutas protegidas del proyecto", () => {
  it("bloquea editar la CI, los hooks, los settings y harness.json", () => {
    const attempts = [
      fileTool("Edit", "/proyecto/.github/workflows/ci.yml"),
      fileTool("Write", "/proyecto/.githooks/pre-push"),
      fileTool("Edit", "/proyecto/.claude/settings.json"),
      fileTool("Write", "/proyecto/.claude/harness.json"),
    ];

    const results = attempts.map((attempt) => isBlocked(attempt));

    assert.deepEqual(results, [true, true, true, true]);
  });

  it("bloquea rutas protegidas del proyecto y también su modificación por terminal", () => {
    const context = buildContext({ protectedPaths: ["supabase/migrations/", "package.json"] });

    const results = [isBlocked(fileTool("Write", "/proyecto/supabase/migrations/066_x.sql"), context), isBlocked(fileTool("Edit", "/proyecto/package.json"), context)];

    assert.deepEqual(results, [true, true]);
    assertBlocked(["echo x > .github/workflows/ci.yml", "sed -i s/a/b/ supabase/migrations/001.sql"], context);
  });

  it("permite leer rutas protegidas y editar el resto del proyecto", () => {
    const attempts = [fileTool("Read", "/proyecto/.github/workflows/ci.yml"), fileTool("Edit", "/proyecto/src/app/page.tsx")];

    const results = attempts.map((attempt) => isBlocked(attempt));

    assert.deepEqual(results, [false, false]);
    assertAllowed(["cat .github/workflows/ci.yml 2>&1", "git add .github/workflows/ci.yml"]);
  });

  it("en mantenimiento (HARNESS_MAINTENANCE=1) se pueden editar, pero .env sigue bloqueado", () => {
    const context = buildContext({ maintenance: true });

    const results = [isBlocked(fileTool("Edit", "/proyecto/.github/workflows/ci.yml"), context), isBlocked(fileTool("Read", "/proyecto/.env"), context)];

    assert.deepEqual(results, [false, true]);
  });
});

describe("Worktrees: las rutas protegidas cuentan desde la copia del repositorio donde está el archivo", () => {
  const protectsClaudeMd = { protectedPaths: ["CLAUDE.md", "supabase/migrations/"] };

  it("bloquea editar rutas protegidas en un worktree de la app dentro del proyecto, aunque git no responda", () => {
    const context = buildContext(protectsClaudeMd);
    const attempts = [
      fileTool("Edit", "/proyecto/.claude/worktrees/sesion-1/CLAUDE.md"),
      fileTool("Write", "/proyecto/.claude/worktrees/sesion-1/supabase/migrations/066_x.sql"),
      // Como la escribe cada sistema: en Windows, con unidad y `\`.
      fileTool("Edit", path.resolve("/proyecto/.claude/worktrees/sesion-1/.claude/harness.json")),
    ];

    const results = attempts.map((attempt) => isBlocked(attempt, context));

    assert.deepEqual(results, [true, true, true]);
  });

  it("bloquea editar rutas protegidas en un worktree del mismo repositorio que está fuera del proyecto", () => {
    const context = buildContext({ ...protectsClaudeMd, worktreeRoot: "/worktrees/proyecto-sesion-2" });

    const result = isBlocked(fileTool("Edit", "/worktrees/proyecto-sesion-2/CLAUDE.md"), context);

    assert.equal(result, true);
  });

  it("permite editar el resto del worktree y archivos de otros repositorios", () => {
    const attempts = [
      [fileTool("Edit", "/proyecto/.claude/worktrees/sesion-1/src/app/page.tsx"), buildContext(protectsClaudeMd)],
      [fileTool("Edit", "/worktrees/proyecto-sesion-2/src/app/page.tsx"), buildContext({ ...protectsClaudeMd, worktreeRoot: "/worktrees/proyecto-sesion-2" })],
      [fileTool("Edit", "/otro-repo/CLAUDE.md"), buildContext(protectsClaudeMd)],
    ];

    const results = attempts.map(([attempt, context]) => isBlocked(attempt, context));

    assert.deepEqual(results, [false, false, false]);
  });

  it("en mantenimiento se pueden editar también en el worktree", () => {
    const context = buildContext({ ...protectsClaudeMd, maintenance: true });

    const result = isBlocked(fileTool("Edit", "/proyecto/.claude/worktrees/sesion-1/CLAUDE.md"), context);

    assert.equal(result, false);
  });
});

describe("Modo mantenimiento: el agente no lo deja activado", () => {
  it("bloquea fijar HARNESS_MAINTENANCE en el sistema o en un perfil de la terminal, también en mantenimiento", () => {
    assertBlocked(
      [
        "setx HARNESS_MAINTENANCE 1",
        '[Environment]::SetEnvironmentVariable("HARNESS_MAINTENANCE", "1", "User")',
        "reg add HKCU\\Environment /v HARNESS_MAINTENANCE /d 1",
        "echo 'export HARNESS_MAINTENANCE=1' >> ~/.bashrc",
        "Add-Content $PROFILE '$env:HARNESS_MAINTENANCE = \"1\"'",
      ],
      buildContext({ maintenance: true }),
    );
  });

  it("bloquea escribir HARNESS_MAINTENANCE en un archivo fuera del proyecto", () => {
    const attempts = [
      { tool_name: "Write", tool_input: { file_path: "/home/persona/.bashrc", content: "export HARNESS_MAINTENANCE=1\n" } },
      { tool_name: "Edit", tool_input: { file_path: "/home/persona/.profile", old_string: "#", new_string: "HARNESS_MAINTENANCE=1" } },
    ];

    const results = attempts.map((attempt) => isBlocked(attempt, buildContext({ maintenance: true })));

    assert.deepEqual(results, [true, true]);
  });

  it("permite leer la variable, usarla en una sola orden y mencionarla dentro del proyecto", () => {
    assertAllowed([
      'node -e "console.log(process.env.HARNESS_MAINTENANCE)"',
      "echo $env:HARNESS_MAINTENANCE",
      "HARNESS_MAINTENANCE=1 npm test",
      "grep -rn HARNESS_MAINTENANCE README.md",
    ]);
    const result = isBlocked({ tool_name: "Edit", tool_input: { file_path: "/proyecto/README.md", old_string: "x", new_string: "HARNESS_MAINTENANCE=1 claude" } });
    assert.equal(result, false);
  });
});

describe("Reglas propias del proyecto (.claude/harness.json)", () => {
  it("blockedTools bloquea por nombre exacto o por prefijo con *", () => {
    const context = buildContext({ blockedTools: ["mcp__supabase__apply_migration", "mcp__vercel__*"] });
    const attempts = [{ tool_name: "mcp__supabase__apply_migration" }, { tool_name: "mcp__vercel__deploy" }, { tool_name: "mcp__supabase__list_tables" }];

    const results = attempts.map((attempt) => isBlocked(attempt, context));

    assert.deepEqual(results, [true, true, false]);
  });

  it("blockedTools bloquea por expresión regular, también conectores con prefijo desconocido", () => {
    const context = buildContext({ blockedTools: ["/__(apply_migration|execute_sql)$/"] });
    const attempts = [{ tool_name: "mcp__supabase__execute_sql" }, { tool_name: "mcp__1a59c906-04da__apply_migration" }, { tool_name: "mcp__supabase__list_tables" }];

    const results = attempts.map((attempt) => isBlocked(attempt, context));

    assert.deepEqual(results, [true, true, false]);
  });

  it("blockedCommands bloquea con el motivo configurado", () => {
    const context = buildContext({ blockedCommands: [{ pattern: "supabase\\s+db\\s+push", reason: "las migraciones las aplica el comisionado" }] });

    const result = evaluateToolUse(bash("npx supabase db push"), context);

    assert.deepEqual(result, { blocked: true, reason: "las migraciones las aplica el comisionado" });
  });
});
