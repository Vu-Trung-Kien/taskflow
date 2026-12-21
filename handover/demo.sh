#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/tools/env.sh"
cd "$src/backend"
verify() {
  local rows
  rows=$(db -A -F, -t < "$root/verify.sql")
  printf '%s\n' "$rows"
  [[ $(grep -c ",t$" <<< "$rows") == 11 ]]
}
case "${1:-help}" in
  install)
    unset NODE_ENV
    npm ci --no-audit --no-fund
    # Client generation uses Prisma's bundled WASM, even without binaries.prisma.sh.
    PRISMA_SCHEMA_ENGINE_BINARY="$PWD/node_modules/prisma/build/schema_engine_bg.wasm" npm run db:generate -- --config prisma7.config.ts
    npm run build
    (cd "$src/frontend" && npm ci --no-audit --no-fund)
    ;;
  up) compose up -d --wait ;;
  restore)
    compose up -d --wait
    [[ "$(db -Atc "SELECT count(*) FROM pg_tables WHERE schemaname='public'")" == 0 ]] ||
      { echo 'Chỉ khôi phục trên CSDL trống.' >&2; exit 1; }
    gzip -dc "$root/01-database/taskflow.sql.gz" | db -q --single-transaction
    npm run db:seed -- --restore
    verify ;;
  seed)
    compose up -d --wait
    if [[ "$(db -Atc "SELECT to_regclass('public.users') IS NULL")" == t ]]; then
      gzip -dc "$root/01-database/schema.sql.gz" | db -q --single-transaction
    fi
    npm run db:seed
    verify ;;
  verify) verify ;;
  check) node "$root/tools/check.mjs" "$root/results" ;;
  api) exec npm run start:prod ;;
  ui) cd "$src/frontend"; exec npm run dev -- --host 127.0.0.1 --strictPort ;;
  stop) compose stop ;;
  *) echo 'bash demo.sh install|restore|up|seed|verify|check|api|ui|stop'; exit 2 ;;
esac
