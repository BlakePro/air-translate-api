#!/usr/bin/env bash
set -euo pipefail

# Generates local development certificates with mkcert
# Outputs:
#   certs/local.key  (private key)
#   certs/local.crt  (certificate)

if ! command -v mkcert >/dev/null 2>&1; then
  echo "mkcert is not installed."
  echo "Install on macOS: brew install mkcert && mkcert -install"
  echo "Other OS: https://github.com/FiloSottile/mkcert#installation"
  exit 1
fi

mkdir -p certs

# Ensure mkcert local root is installed (no-op if already done)
mkcert -install

# Generate certs for common local hosts and write to fixed paths
mkcert \
  -key-file certs/local.key \
  -cert-file certs/local.crt \
  localhost 127.0.0.1 ::1

echo "\nCertificates generated:\n  certs/local.key\n  certs/local.crt\n"
echo "To run over HTTPS:"
echo "  SSL_KEY_PATH=certs/local.key SSL_CERT_PATH=certs/local.crt pnpm dev"

