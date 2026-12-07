#!/usr/bin/env python3
"""port-routes.py — authoritative route inventory for the NestJS port (Phase B).

Source of truth: `php artisan route:list --json` (run inside the dev app
container; scripts and route-file greps are NOT authoritative — this JSON
carries the resolved name/uri/action/middleware after Laravel's own
registration). Parser strategy is therefore "trust the framework".

Classification (multi-tenancy.md §3.1 grammar):
  name = api.{module}.{audience}.{rest}, audience ∈
  {admin, user, public, webhook, machine, onboarding}
  Declared exceptions, classified as public: api.notification.webpush.*,
  api.notification.telegram.*. Declared platform-level routes
  (api.platform.*) are tenant-neutral. Anything else → UNCLASSIFIED
  (fail-closed in the app; listed here as an error to fix).

Usage: python3 scripts/port-routes.py ROUTES_JSON [> routes.md]
"""
import json
import sys
from collections import defaultdict

AUDIENCES = {"admin", "user", "public", "webhook", "machine", "onboarding"}
PUBLIC_EXCEPTIONS = {"webpush", "telegram"}  # api.notification.{webpush,telegram}.*
NOISE_MIDDLEWARE = {"api", "web"}  # ubiquitous group markers — drop from display


def classify(name):
    """Return (module, audience, kind) where kind ∈ ok|public-exception|platform|framework|unclassified|unnamed."""
    if not name:
        return (None, None, "unnamed")
    if name == "api.notification.":
        # Laravel's own /broadcasting/auth (Echo channel auth) mounted under the
        # api prefix — framework route, replaced by the Nest gateway in Phase AG.
        return ("notification", "framework", "framework")
    parts = name.split(".")
    if parts[0] != "api" or len(parts) < 3:
        return (None, None, "unclassified")
    module, third = parts[1], parts[2]
    if module == "platform":
        return (module, "platform-level", "platform")
    if third in AUDIENCES:
        return (module, third, "ok")
    if module == "notification" and third in PUBLIC_EXCEPTIONS:
        return (module, "public", "public-exception")
    return (module, third, "unclassified")


def main():
    data = json.load(open(sys.argv[1]))
    grouped = defaultdict(lambda: defaultdict(list))
    unclassified, unnamed = [], []
    total = 0
    for r in data:
        name = r.get("name")
        uri = r.get("uri", "")
        if not (uri.startswith("api/") or (name or "").startswith("api.")):
            continue  # non-API routes are out of scope for the port inventory
        module, audience, kind = classify(name)
        if kind == "unnamed":
            unnamed.append(f'{r.get("method")} /{uri}')
            continue
        if kind in ("unclassified",):
            unclassified.append(f'{r.get("method")} /{uri} → {name}')
            continue
        total += 1
        mw = [m for m in (r.get("middleware") or []) if m not in NOISE_MIDDLEWARE]
        action = r.get("action", "")
        action = action.rsplit("\\", 1)[-1].replace("Controller", "")
        method = r.get("method", "").replace("|HEAD", "")
        grouped[module][audience].append((method, uri, name, action, ", ".join(mw)))

    print("# Port inventory — route inventory (six-audience grammar)")
    print()
    print(f"API routes classified: **{total}** (unclassified: {len(unclassified)}, unnamed: {len(unnamed)})")
    print()
    for module in sorted(grouped):
        mcount = sum(len(v) for v in grouped[module].values())
        print(f"## {module.capitalize()} — {mcount} route(s)")
        for audience in sorted(grouped[module]):
            print(f"\n### audience: {audience}\n")
            print("| Method | URI | Name | Action | Middleware |")
            print("|---|---|---|---|---|")
            for method, uri, name, action, mw in sorted(grouped[module][audience], key=lambda x: x[2] or ""):
                print(f"| {method} | /{uri} | `{name}` | {action} | {mw} |")
        print()
    if unclassified:
        print("## ⚠ UNCLASSIFIED route names (must be zero — fail-closed in the app)")
        for u in unclassified:
            print(f"- {u}")
    if unnamed:
        print("## ⚠ UNNAMED api routes (must be zero on the api surface)")
        for u in unnamed:
            print(f"- {u}")


if __name__ == "__main__":
    main()
