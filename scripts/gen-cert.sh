#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
CERT_DIR="$SCRIPT_DIR/../server/cert"

mkdir -p "$CERT_DIR"

openssl req -x509 \
  -newkey rsa:2048 \
  -keyout "$CERT_DIR/key.pem" \
  -out "$CERT_DIR/cert.pem" \
  -days 365 \
  -nodes \
  -subj "/C=CN/ST=Beijing/L=Beijing/O=XkMeeting/CN=XkMeeting Local" \
  -addext "subjectAltName=DNS:localhost,IP:0.0.0.0,IP:127.0.0.1"

echo "Certificates generated in $CERT_DIR"
echo "  key:  $CERT_DIR/key.pem"
echo "  cert: $CERT_DIR/cert.pem"
