#!/usr/bin/env bash
# Builds both contracts and puts them on the Stellar test network.
# The account that pays is a throwaway one. It is made on first use and funded with free test money.
set -euo pipefail
cd "$(dirname "$0")"
payer=${PAYER:-pocket-deployer}
network=(--network testnet)

stellar keys address "$payer" >/dev/null 2>&1 || stellar keys generate "$payer" "${network[@]}" --fund
stellar contract build --locked
out=target/wasm32v1-none/release
hello=$(stellar contract deploy --wasm "$out/hello.wasm" --source "$payer" "${network[@]}")
# Each person gets their own copy of the account contract, so only its code is uploaded here.
account=$(stellar contract upload --wasm "$out/passkey_account.wasm" --source "$payer" "${network[@]}")

cat > testnet.json <<JSON
{
  "network": "testnet",
  "hello": "$hello",
  "passkeyAccountWasm": "$account"
}
JSON
cat testnet.json
