# gstack plugin

The full gstack skill suite packaged as one installable [Claude Code plugin](https://code.claude.com/docs/en/plugins) — planning, QA, code/design/security review, deploy, plus a flagship **autonomous quality loop** that drives a deliverable to all-green before it hands back.

## What's inside

| Component | Count | Notes |
|-----------|-------|-------|
| **Skills** | 53 | Every gstack skill (`ship`, `review`, `qa`, `spec`, `investigate`, `cso`, `design-review`, …) plus the new `perfect-loop` |
| **Agents** | 4 | `quality-reviewer`, `qa-runner`, `design-auditor`, `security-auditor` — read-only review subagents the loop fans out in parallel |
| **Hooks** | 1 | `SessionStart` banner pointing at the flagship workflow |

Always-on context cost is ~1.6K tokens; each skill/agent only pays its full cost when it actually fires.

## The flagship: `/gstack:perfect-loop`

A closed feedback loop — **build → gate → fix → re-gate** — that does not stop until every applicable gate passes:

1. **Phase 0** pins the contract: the deliverable, 3–7 checkable acceptance criteria, and the project's real commands (read from `CLAUDE.md` / `package.json`, never guessed).
2. **The loop** builds, then runs the gate battery (build · tests · typecheck/lint · code review · QA · design review · security · slop-scan), auto-fixes every finding, and re-runs until **all enabled gates pass in one clean pass**.
3. **Autonomy:** it keeps going without babysitting. It stops only on a genuine architectural fork (asks one focused question), a hard external blocker, or convergence failure (oscillation guard + 6-iteration soft cap).
4. **Receipts:** the final report shows the gate table with real numbers and every finding fixed along the way — "done" means actually verified, not just produced.

Independent gates run as parallel read-only subagents, keeping the main thread's context clean.

## Install

From this repo (it ships a marketplace manifest at `.claude-plugin/marketplace.json`):

```bash
claude plugin marketplace add /path/to/gstack    # or owner/repo once published
claude plugin install gstack@gstack-marketplace
```

Or load it directly for development without installing:

```bash
claude --plugin-dir ./gstack-plugin
```

Verify it loaded:

```bash
claude plugin list
claude plugin details gstack@gstack-marketplace
```

## Usage

Once installed, skills are namespaced under the plugin:

```
/gstack:perfect-loop   drive the current task to all-green
/gstack:spec           turn vague intent into an executable spec
/gstack:review         pre-landing PR review
/gstack:qa-only        report-only behavioral QA
/gstack:design-review  designer's-eye visual audit
/gstack:cso            OWASP + STRIDE security audit
/gstack:investigate    systematic root-cause debugging
/gstack:ship           land it
```

Claude can also invoke any of these automatically when a request matches.

## Maintenance — the skills are generated

`gstack-plugin/skills/` is **generated** from the repo's top-level skill dirs by `scripts/gen-plugin.ts`, so the plugin never drifts from the source `SKILL.md` files. To update after editing any skill:

```bash
bun run gen:plugin
```

Hand-authored sources that the generator does NOT overwrite:

- `.claude-plugin/plugin.json` — the manifest
- `agents/*.md` — the review subagents
- `hooks/` — the SessionStart hook
- `_skill-src/perfect-loop/` — the flagship loop's source (copied into `skills/` on generation)

## Notes & limits

- Skills that depend on gstack's compiled binaries (`browse`, `design`) or `bin/` CLI utilities carry their **methodology** here, but those binaries are built per-platform by the repo's `./setup` and are not bundled. The `perfect-loop` gates degrade gracefully: a gate that genuinely can't run is marked `BLOCKED`, never silently passed.
- `${CLAUDE_PLUGIN_ROOT}` is used for the hook path so the plugin works from any install location.
