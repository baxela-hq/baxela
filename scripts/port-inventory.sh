#!/bin/sh
# port-inventory.sh — per-module Laravel measurement for the NestJS port (Phase B).
#
# Parser strategy (documented per docs/port/plan/phases/B-inventory.md step 1):
#   - LOC   : find + cat | wc -l over app/ (prod) and tests/ (test) PHP files.
#   - Counts: file counts under the conventional directories (Controllers/Actions/
#             Models/migrations/Requests/Transformers).
#   - Routes: grep of Route:: verbs in routes/api/*.php (register count, not
#             resolved routes — use scripts/port-routes.py + `artisan route:list
#             --json` for the authoritative route inventory).
#   - Imports: `use Modules\X` statements in app/ (static import graph edges).
#   No PHP execution, no deps. Output: markdown table on stdout.
#
# Usage: sh scripts/port-inventory.sh [REPO_ROOT]
#   REPO_ROOT defaults to this script's repository root. Pass another checkout
#   (e.g. the live dev tree) to measure that state; record the measured commit
#   in the output header.
set -eu

SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
ROOT=${1:-$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)}
BACKEND="$ROOT/apps/backend"

if [ ! -d "$BACKEND/Modules" ]; then
    echo "error: $BACKEND/Modules not found (is REPO_ROOT correct?)" >&2
    exit 1
fi

cd "$BACKEND"
MEASURED_COMMIT=$(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || echo "unknown")
DIRTY=$(git -C "$ROOT" status --porcelain -- apps/backend 2>/dev/null | wc -l | awk '{print ($1>0)?"(+uncommitted changes)":""}')
DATE=$(date +%F)

printf '# Port inventory — per-module stats (%s)\n\n' "$DATE"
printf 'Measured tree: `%s` at commit `%s` %s\n\n' "$ROOT" "$MEASURED_COMMIT" "$DIRTY"
printf '| Module | Prod LOC | Test LOC | Ctrl | Actions | Models | Migrations | Requests | Transformers | Routes (files) | Imports (→) |\n'
printf '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|\n'

total_prod=0; total_test=0; total_routes=0
for m in Modules/*/; do
    m=${m%/}; name=${m#Modules/}
    prod=$(find "$m/app" -name '*.php' 2>/dev/null | xargs cat 2>/dev/null | wc -l | awk '{print $1+0}')
    test=$(find "$m/tests" -name '*.php' 2>/dev/null | xargs cat 2>/dev/null | wc -l | awk '{print $1+0}')
    ctlr=$(find "$m/app/Http/Controllers" -name '*.php' 2>/dev/null | wc -l | awk '{print $1+0}')
    # v1.2 (#14): abstract base classes are not concrete actions — exclude them.
    act=$(find "$m/app/Actions" -name '*.php' ! -name 'Abstract*.php' 2>/dev/null | wc -l | awk '{print $1+0}')
    modl=$(find "$m/app/Models" -name '*.php' 2>/dev/null | wc -l | awk '{print $1+0}')
    migr=$(find "$m/database/migrations" -name '*.php' 2>/dev/null | wc -l | awk '{print $1+0}')
    req=$(find "$m/app/Http/Requests" -name '*.php' 2>/dev/null | wc -l | awk '{print $1+0}')
    trx=$(find "$m/app/Transformers" -name '*.php' 2>/dev/null | wc -l | awk '{print $1+0}')
    routes=$(cat "$m"/routes/*.php "$m"/routes/api/*.php 2>/dev/null | grep -cE 'Route::(get|post|put|patch|delete)|->match\(|apiResource' | awk '{print $1+0}')
    deps=$(grep -rhoE 'use Modules\\[A-Za-z]+' "$m/app" 2>/dev/null | sed 's/.*Modules.//' | sort -u | grep -vx "$name" | tr '\n' ',' | sed 's/,$//')
    total_prod=$((total_prod+prod)); total_test=$((total_test+test)); total_routes=$((total_routes+routes))
    printf '| %s | %s | %s | %s | %s | %s | %s | %s | %s | %s | %s |\n' \
        "$name" "$prod" "$test" "$ctlr" "$act" "$modl" "$migr" "$req" "$trx" "$routes" "${deps:-—}"
done
printf '| **Total** | **%s** | **%s** | | | | | | | **%s** | |\n' "$total_prod" "$total_test" "$total_routes"
printf '\nRe-run at every phase pre-flight; diff against the phase file’s recorded numbers and log drift.\n'
