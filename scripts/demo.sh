#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/demo-env.sh"
case "${1:-help}" in
  install|seed|restore|api) cd "$root/backend" ;;
  ui) cd "$root/frontend" ;;
esac
verify() {
  local rows
  rows=$(db -A -F, -t < "$root/database/verify.sql")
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
    (cd "$root/frontend" && npm ci --no-audit --no-fund)
    ;;
  up) compose up -d --wait ;;
  restore)
    compose up -d --wait
    [[ "$(db -Atc "SELECT count(*) FROM pg_tables WHERE schemaname='public'")" == 0 ]] ||
      { echo 'Chỉ khôi phục trên CSDL trống.' >&2; exit 1; }
    db -q --single-transaction < "$root/database/taskflow.sql"
    npm run db:seed -- --restore
    verify ;;
  seed)
    compose up -d --wait
    if [[ "$(db -Atc "SELECT to_regclass('public.users') IS NULL")" == t ]]; then
      # Keep DDL and Prisma's migration history. The seed creates all application rows.
      schema=$(awk '
        /^COPY / { skip = ($2 != "public._prisma_migrations"); if (skip) blocks++ }
        !skip { print }
        /^\\\.$/ { skip = 0 }
        END { if (skip || blocks != 9) exit 1 }
      ' "$root/database/taskflow.sql") || {
        echo 'Cần bản pg_dump dạng COPY của 9 bảng nghiệp vụ.' >&2
        exit 1
      }
      db -q --single-transaction <<< "$schema"
    fi
    npm run db:seed
    verify ;;
  verify) verify ;;
  check) node "$root/scripts/check.mjs" "$root/results" ;;
  api) exec npm run start:prod ;;
  ui) exec npm run dev -- --host 127.0.0.1 --strictPort ;;
  stop) compose stop ;;
  *) echo 'bash scripts/demo.sh install|restore|up|seed|verify|check|api|ui|stop'; exit 2 ;;
esac
