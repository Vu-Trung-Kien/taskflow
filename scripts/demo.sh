#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/demo-env.sh"
# Database diagnostics, start/stop and the HTTP checks also work outside a checkout.
case "${1:-help}" in
  install|seed|restore|api|ui)
    if [[ -n "${TASKFLOW_SRC:-}" ]]; then
      src="$TASKFLOW_SRC"
    elif [[ -f "$root/backend/package.json" ]]; then
      src="$root"
    else
      src="$root/../taskflow"
    fi
    if [[ ! -f "$src/backend/prisma/seed.ts" || ! -f "$src/backend/prisma/schema.prisma" ||
          ! -f "$src/backend/package.json" || ! -f "$src/frontend/package.json" ]]; then
      echo 'Không tìm thấy mã nguồn TaskFlow. Đặt thư mục taskflow cạnh phần 03 hoặc đặt TASKFLOW_SRC trỏ đến gốc dự án. Xem docs/database/Sinh-du-lieu.md.' >&2
      exit 1
    fi
    src=$(cd "$src" && pwd)
    cd "$src/backend"
    ;;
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
    (cd "$src/frontend" && npm ci --no-audit --no-fund)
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
  ui) cd "$src/frontend"; exec npm run dev -- --host 127.0.0.1 --strictPort ;;
  stop) compose stop ;;
  *) echo 'bash scripts/demo.sh install|restore|up|seed|verify|check|api|ui|stop'; exit 2 ;;
esac
