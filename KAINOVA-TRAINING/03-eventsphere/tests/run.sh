#!/usr/bin/env bash
set -eu
node tests/db.mjs > /dev/null & pid=$!
trap 'kill "$pid" || true' EXIT
for x in {1..100}; do
  kill -0 "$pid" || exit 1
  if curl -fs http://127.0.0.1:3000/ >/dev/null; then break; fi
  sleep .2
done
node --test tests/*.test.js
if [ "${BROWSER_TEST:-0}" = 1 ]; then python tests/browser.py; fi
