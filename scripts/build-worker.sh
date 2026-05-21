#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MS="$ROOT/node_modules/mediasoup"
WORKER="$MS/worker/out/Release/mediasoup-worker"

if [[ -x "$WORKER" ]]; then
  echo "mediasoup-worker ready: $WORKER"
  exit 0
fi

if [[ ! -d "$MS" ]]; then
  echo "mediasoup not installed. Run: bun install"
  exit 1
fi

echo "Building mediasoup-worker (download prebuild or compile, may take several minutes)..."
cd "$MS"
node npm-scripts.mjs postinstall

if [[ -x "$WORKER" ]]; then
  echo "mediasoup-worker ready: $WORKER"
else
  echo "mediasoup-worker build failed"
  exit 1
fi
