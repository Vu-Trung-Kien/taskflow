# Source from Bash. Keep all generated credentials outside version control.
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
src="$root/03-source"
if [[ ! -d "$src/backend" ]]; then src="$(dirname "$root")"; fi
if [[ ! -f "$root/.env" ]]; then
  (umask 077; set -C
    admin=$(openssl rand -hex 20)
    demo=$(openssl rand -hex 12)
    if [[ -f "$root/access.private" ]]; then
      admin=$(sed -n 's/^POSTGRES_PASSWORD=//p' "$root/access.private")
      demo=$(sed -n 's/^DEMO_PASSWORD=//p' "$root/access.private")
      [[ "$admin" =~ ^[a-f0-9]{40}$ && "$demo" =~ ^[a-f0-9]{24}$ ]] || exit 1
    fi
    {
      echo "POSTGRES_PASSWORD=$admin"
      echo "DEMO_PASSWORD=$demo"
      echo "JWT_ACCESS_SECRET=$(openssl rand -hex 32)"
      echo "S3_ACCESS_KEY=$(openssl rand -hex 8)"
      echo "S3_SECRET_KEY=$(openssl rand -hex 20)"
    } > "$root/.env")
fi
# Read only the values produced above, never execute a supplied .env.
while IFS= read -r entry; do
  [[ "$entry" =~ ^(POSTGRES_PASSWORD|DEMO_PASSWORD|JWT_ACCESS_SECRET|S3_ACCESS_KEY|S3_SECRET_KEY)=[a-f0-9]+$ ]] || return 1
  export "$entry"
done < "$root/.env"
export DATABASE_URL="postgresql://taskflow:${POSTGRES_PASSWORD}@127.0.0.1:55432/taskflow_demo"
export S3_ENDPOINT=http://127.0.0.1:58333 S3_REGION=us-east-1 S3_FORCE_PATH_STYLE=true S3_BUCKET=taskflow-demo
export S3_PUBLIC_ENDPOINT="$S3_ENDPOINT" PORT=3000 NODE_ENV=development
compose() { docker compose --env-file "$root/.env" -f "$root/compose.yaml" "$@"; }
db() { compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U taskflow -d taskflow_demo "$@"; }
