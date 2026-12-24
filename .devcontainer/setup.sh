#!/usr/bin/env bash
# Installs what the contracts need: the WebAssembly target and the Stellar CLI.
set -euo pipefail
version=30.1.0
sha=3b63e324c205273d06bced9a629b8b797b39bd160c75badfc261cebf0fcba67b

rustup target add wasm32v1-none
sudo apt-get update -qq
sudo apt-get install -y -qq libdbus-1-3 libudev1 >/dev/null
file=$(mktemp)
curl -fsSL -o "$file" "https://github.com/stellar/stellar-cli/releases/download/v$version/stellar-cli-$version-x86_64-unknown-linux-gnu.tar.gz"
echo "$sha  $file" | sha256sum -c -
sudo tar -xzf "$file" -C /usr/local/bin stellar
rm "$file"
stellar --version
