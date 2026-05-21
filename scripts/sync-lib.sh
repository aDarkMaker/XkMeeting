#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LIB="$ROOT/client/public/lib"

mkdir -p "$LIB"

cp "$ROOT/node_modules/socket.io/client-dist/socket.io.min.js" "$LIB/"
cp "$ROOT/node_modules/socket.io/client-dist/socket.io.min.js.map" "$LIB/" 2>/dev/null || true

build_out=$(bun build "$ROOT/node_modules/mediasoup-client/lib/index.js" \
  --outfile="$LIB/mediasoup-client.min.js" \
  --target=browser \
  --format=iife \
  --global-name=mediasoupClient \
  --minify 2>&1) || { echo "$build_out"; exit 1; }

echo "$build_out" | grep -E '^(Bundled|  mediasoup-client\.min\.js)' || true

echo "Synced client libs to $LIB"
