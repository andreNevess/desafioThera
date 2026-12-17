#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
dotnet restore CrDigital.slnx --locked-mode
dotnet test CrDigital.slnx -c Release --no-restore
npm --prefix web ci
npm --prefix web run format:check
npm --prefix web run lint
npm --prefix web test
npm --prefix web run build
if [[ "${1:-}" == "--e2e" ]]; then
  npm --prefix tests/e2e ci
  (cd tests/e2e && npx playwright install chromium && npm test)
fi
