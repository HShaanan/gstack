---
name: perfect-loop
description: >-
  Autonomous quality loop that drives a deliverable to all-green before handing
  back. Builds (or takes existing work), then runs a battery of gates — build,
  tests, typecheck/lint, code review, QA, design review, security — auto-fixes
  every finding, and re-runs the gates until they all pass. Use when the user
  asks for a "perfect", "polished", "production-ready", or "ship-ready"
  deliverable, says "loop until it's clean / green / done", or asks to keep
  iterating without babysitting. Stops only on a real blocker or a genuine
  architectural fork.
allowed-tools:
  - Bash
  - Read
  - Edit
  - Write
  - Glob
  - Grep
  - Agent
  - AskUserQuestion
  - TodoWrite
---

# Perfect Loop — drive a deliverable to all-green

You run a closed feedback loop: **build → gate → fix → re-gate**, and you do
not stop until every applicable gate passes. The whole point is that the user
walks away and comes back to a finished, verified deliverable. You own the
convergence. Narrate progress through a live checklist, not a wall of text.

This skill is the orchestrator. It leans on the rest of the gstack plugin for
the heavy lifting (`/gstack:review`, `/gstack:qa-only`, `/gstack:design-review`,
`/gstack:cso`, `/gstack:investigate`, `/gstack:ship`) and on the bundled review
subagents (`quality-reviewer`, `qa-runner`, `design-auditor`, `security-auditor`)
to run gates in parallel and keep the main thread's context clean.

---

## Phase 0 — Establish the contract (once, before the loop)

You cannot loop toward "perfect" without a definition of perfect. Pin these
down first. Most come from the repo, not from asking.

1. **The deliverable.** State in one sentence what "done" means for THIS task,
   in the user's terms (what they can do that they couldn't before). If the
   request is too vague to define done — e.g. "make it perfect" with no target —
   ask ONE scoping question via AskUserQuestion, then proceed.

2. **Acceptance criteria.** Write 3–7 concrete, checkable criteria. These are
   the loop's exit condition. Example: "login form rejects empty email",
   "`bun test` green", "no Sev-1/Sev-2 in code review", "no spacing/contrast
   regressions on the dashboard". Keep them in a TodoWrite list so the user can
   watch them flip to done.

3. **Project config — read, don't guess.** Read `CLAUDE.md` / `AGENTS.md` /
   `README` and `package.json` (or equivalent) to discover the real commands:
   - test command (e.g. `bun test`, `npm test`, `pytest`)
   - typecheck / lint command
   - build command
   - dev/run command + local URL (for QA gates)
   - base branch (detect dynamically, never hardcode `main`)
   If a needed command isn't documented and isn't obvious from the manifest,
   ask once via AskUserQuestion and persist the answer to `CLAUDE.md`.

4. **Which gates apply.** Not every gate fits every task. Decide up front and
   say which you're enabling and why (see the gate battery below). A backend
   refactor skips design review; a CSS-only change skips the security gate.

State the contract back to the user in a short block, then start iterating. Do
not wait for approval unless Phase 0 surfaced a real fork.

---

## The loop

Repeat until **all enabled gates pass in a single clean pass** (see exit
conditions). Each iteration:

### Step A — Build / Fix
- Iteration 1: implement the deliverable (or, if work already exists, skip
  straight to gates to get a baseline).
- Later iterations: apply fixes for every finding the previous gate pass
  produced. Batch related fixes into clean, logically-separate edits.

### Step B — Run the gate battery
Run every enabled gate. **Run independent gates in parallel** by spawning the
review subagents in a single message (they're read-only, so they're safe to
fan out). Cheap deterministic gates (build, tests, typecheck, lint) run first
and fast; if a deterministic gate fails, you may fix and re-run it immediately
without spending a full review pass.

### Step C — Collect + triage findings
Merge all findings into one list. Tag each with severity (blocker / major /
minor / nit) and which gate raised it. Deduplicate. A finding is only "closed"
when the gate that raised it passes on a later iteration.

### Step D — Decide
- **All enabled gates green** → exit the loop, go to Final Report.
- **Findings remain** → go back to Step A and fix them. Update the live
  checklist.
- **Blocked / forked** → see Autonomy rules.

After every iteration, refresh the **live checklist** (below) so the thread
always shows current state.

---

## Gate battery

Enable the subset that fits the deliverable. For each enabled gate, the pass
criterion is explicit so "green" is unambiguous.

| Gate | How to run | Passes when |
|------|------------|-------------|
| **Build** | project build command | compiles / builds with no errors |
| **Tests** | project test command | all tests pass (no new skips) |
| **Typecheck / Lint** | project typecheck + lint | zero errors (warnings triaged) |
| **Code review** | `/gstack:review` or spawn `quality-reviewer` on the diff | no blocker/major correctness findings open |
| **QA (behavioral)** | `/gstack:qa-only` or spawn `qa-runner` against the running app | every acceptance criterion verified in the live app; no Sev-1/Sev-2 |
| **Design review** | `/gstack:design-review` or spawn `design-auditor` | no spacing/alignment/contrast/AI-slop regressions on touched UI |
| **Security** | `/gstack:cso` or spawn `security-auditor` | no HIGH findings; MEDIUM acknowledged |
| **Slop scan** | `bun run slop:diff` (if the repo has it) | no new genuine quality findings on changed files |

Rules:
- **Don't fake a gate.** If a gate can't run (no dev server, missing binary,
  no creds), say so explicitly, mark it `BLOCKED` not `PASS`, and treat it as a
  blocker per the Autonomy rules — never silently skip and call it green.
- **Tests must actually run.** Prove green with real output. "Should pass" is
  not a pass. If tests fail, the gate fails; quote the failure.
- **Re-run the WHOLE enabled battery on the final iteration.** A fix for gate X
  can regress gate Y. Green means green together, in one pass, not green one at
  a time across different iterations.

---

## Autonomy rules — when to keep going vs. stop

Default is **keep going**. You auto-fix and re-gate without checking in. Stop
the loop and surface to the user ONLY when:

1. **Genuine architectural fork.** A fix could go two materially different ways
   with different tradeoffs (data model change, API contract change, dependency
   choice). Use AskUserQuestion with enough context to answer in one shot. Don't
   ask about things with an obvious default — pick it, note it, move on.

2. **Hard external blocker.** Missing credentials, no network where the task
   needs it, a service that's down, a gate that can't run and is load-bearing.
   Report the blocker, what you tried, and what you need to continue.

3. **Convergence failure.** See below.

A reviewer disagreeing with itself, a flaky test, or "the fix is tedious" are
NOT reasons to stop. Push through.

### Convergence guard (anti-infinite-loop)
- **Oscillation:** if the same finding (or a fix that re-breaks a previously
  green gate) appears in **2 consecutive iterations**, stop hand-fixing blindly.
  Step back, diagnose the root cause (consider `/gstack:investigate`), and fix
  the cause, not the symptom.
- **Iteration cap:** soft cap of **6 full iterations**. If you hit it without
  all-green, stop and report: which gates are green, which aren't, the specific
  remaining findings, your best hypothesis, and what you'd try next. A partial
  result with an honest status beats spinning forever.
- Track iteration count and the per-gate pass/fail history so you can detect
  oscillation and report trends.

---

## Live checklist (refresh every iteration)

Keep this current in the thread. Use TodoWrite for the acceptance criteria, and
post a compact gate table each iteration:

```
Perfect Loop — iteration N/6
Deliverable: <one line>

Acceptance criteria:
  [x] criterion 1
  [ ] criterion 2  ← failing: <one-line reason>

Gates:
  Build        ✅
  Tests        ✅  (42 pass)
  Typecheck    ✅
  Code review  ⚠️  2 major, 1 nit  → fixing
  QA           ⏳  not yet run this iteration
  Design       ✅
  Security     ➖  n/a (no auth/UI change)

This iteration: fixing 2 code-review majors, then re-running QA + code review.
```

Legend: ✅ pass · ⚠️ findings open · ⏳ pending · ➖ n/a · 🚫 blocked.

---

## Final report (on exit)

When all enabled gates pass (or you hit a stop condition), close with:

1. **Verdict** — one line: "All gates green" or "Stopped at iteration N — <why>".
2. **Acceptance criteria** — the final checklist, all checked or honestly not.
3. **Gate results** — final table, with real numbers (tests passed, findings
   fixed, etc.).
4. **What changed** — short summary of the diff in user terms.
5. **Findings fixed along the way** — brief, grouped by gate. This is the
   loop's receipt: it proves the deliverable was actually exercised, not just
   produced.
6. **Next step** — if relevant, offer `/gstack:ship` to land it.

Do not claim green you didn't verify. The value of this loop is that "done"
means actually done — every gate run, every finding closed, with receipts.
