# diypunks

A monorepo from hull: pnpm, Turborepo,
TypeScript, Vite+. Packages: `apps/*`, `packages/*`, `crates/*`.

## Commands

```bash
pnpm install        # install
pnpm check          # lint, format:check, typecheck, test
pnpm run ci         # the CI task list on changed packages (--affected)
pnpm format         # vp fmt
pnpm agents:index   # docs/agents/index.md
node scripts/licenses.mjs # THIRD_PARTY_LICENSES.md
```

Packages call `vp build/test/lint/fmt/pack` (Turbo caches); never `vp run`.
`scripts/ci-extra.sh` (seed): repo checks, run last in CI; keep fast.

## Rules

- Test first, then implement; verify with real output before saying done. Tests: `*.test.ts` beside source, from `vite-plus/test`; one package: `pnpm --filter <name> test`.
- One task per change; no drive-by refactors; docs-only PRs need no changelog/progress fragment.
- Versions: exact pins in the `pnpm-workspace.yaml` catalog; `catalog:` in packages.
- Template-owned files (configs, workflows, `.claude/`) change via `splice update --all`; local changes go
  in seed files, `docs/agents/project.md` or a package's `AGENTS.md`.
- Never print, read or commit secrets (`.env*`, keys). Releases are tag pushes by a human: never publish, push tags or push the default branch; use a PR.
- Guard hook: a rail, not a sandbox; real fix: a server-side branch ruleset. See `docs/agents/guard.md`.
- A hook `ask` is a denial in unattended runs: use the alternative its reason names.
- At most 2-3 parallel agents, disjoint files; note next steps in `docs/agents/project.md`.
- Sibling package: `"@scope/name": "workspace:*"`, then `pnpm install`.

## Ready for a PR

Branch `feat/<topic>`; commits `feat:`/`fix:`/`docs:`. `pnpm run ci`, one push, `gh pr create`, `gh pr merge --auto`.

## Pieces

- `apps/*` (preact-app): Preact apps on Vite+; see `apps/<name>/AGENTS.md`.
- `apps/*` (hono-worker): Hono workers with JSON request logs; see `apps/<name>/AGENTS.md`.

## UI

cascivo (D-030): `@cascivo/react`, `--cascivo-*` tokens; no other UI library or Tailwind without a
decision. Components: https://cascivo.com/llms.txt, MCP `npx cascivo mcp init`, skills
`npx skills add cascivo/cascivo --skill '*' -y`.

## Advice (security, performance)

Before changing code run `bosun advice show <paths>` (no bosun: https://keelstack.dev/advice.md). MUST rules bind; waiver in `.bosun/advice.toml` (reason, expiry), never a silent skip. Security beats performance. REQUIRED in the PR body: `Advice:`, then `- <RULE-ID>: <evidence or n/a, reason>` lines; `bosun advice check --pr-body <file>` names missing ones.

## Where to look

- `docs/agents/project.md`: repo-specific notes; read first.
- `docs/agents/index.md`: generated map: commands, packages, docs.
- `system.toml`: systems and credentials (no values); a new secret adds one.
- `<dir>/AGENTS.md`: one package's notes.
