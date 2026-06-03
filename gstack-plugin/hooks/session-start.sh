#!/usr/bin/env bash
# SessionStart hook for the gstack plugin.
# stdout is injected into the session as context, so keep it to a tight,
# high-signal pointer at the flagship workflow. No secrets, no noise.
set -euo pipefail

cat <<'EOF'
[gstack plugin loaded] Flagship workflow: /gstack:perfect-loop — builds, then
runs gates (build · tests · code review · QA · design · security) and auto-fixes
until all-green before handing back. Other entry points: /gstack:spec (plan),
/gstack:review (PR review), /gstack:qa-only, /gstack:design-review, /gstack:cso
(security), /gstack:investigate (debug), /gstack:ship (land). When a request maps
to one of these, prefer the skill.
EOF
