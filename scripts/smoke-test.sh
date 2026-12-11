#!/bin/sh
# Smoke test against a running production container (CI job "image").
#
#   scripts/smoke-test.sh http://127.0.0.1:3000
#
# Checks what only the assembled image can show: migrations ran, the curated
# import published content and pictures, the web app is served on the same
# origin, and API paths still answer as API. Exits non-zero on the first
# failure.
set -eu
BASE="${1:-http://127.0.0.1:3000}"

fail() {
  echo "SMOKE FAIL: $*" >&2
  exit 1
}

echo "Waiting for $BASE/health/ready"
i=0
until [ "$(curl -s -o /dev/null -w '%{http_code}' "$BASE/health/ready")" = "200" ]; do
  i=$((i + 1))
  [ "$i" -gt 90 ] && fail "not ready after 180s"
  sleep 2
done

# The web app, at the root and on a deep link.
for path in / /de /de/miracles /en/privacy; do
  body=$(curl -s -w '\n%{http_code}' "$BASE$path")
  [ "$(echo "$body" | tail -n1)" = "200" ] || fail "$path did not answer 200"
  echo "$body" | grep -q '<div id="root">' || fail "$path did not return the web app"
done

# Curated content is imported and published.
count=$(curl -s "$BASE/v1/miracles?limit=100" | node -e '
  let s = ""; process.stdin.on("data", (c) => (s += c)).on("end", () => {
    try { console.log(JSON.parse(s).items.length); } catch { console.log(0); }
  });')
[ "$count" -gt 0 ] || fail "/v1/miracles returned no items — curated import did not run"
echo "Miracles published: $count"

# Pictures are imported and served.
image=$(curl -s "$BASE/v1/images?limit=1" | node -e '
  let s = ""; process.stdin.on("data", (c) => (s += c)).on("end", () => {
    try { console.log(JSON.parse(s).items[0].id); } catch { console.log(""); }
  });')
[ -n "$image" ] || fail "/v1/images returned no items — image import did not run"
type=$(curl -s -o /dev/null -w '%{http_code} %{content_type}' "$BASE/v1/images/$image/thumb")
case "$type" in
  "200 image/"*) ;;
  *) fail "image $image/thumb answered: $type" ;;
esac

# An unknown API path is the API's 404, not the web app's index.html.
type=$(curl -s -o /dev/null -w '%{http_code} %{content_type}' "$BASE/v1/does-not-exist")
case "$type" in
  "404 application/json"*) ;;
  *) fail "/v1/does-not-exist answered: $type" ;;
esac

# Security headers are present on the web app.
headers=$(curl -s -D - -o /dev/null "$BASE/de")
echo "$headers" | grep -qi '^content-security-policy:' || fail "no Content-Security-Policy header"
echo "$headers" | grep -qi '^x-content-type-options: nosniff' || fail "no X-Content-Type-Options header"

echo "Smoke test passed."
