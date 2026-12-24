#!/usr/bin/env bash
# Builds the contracts and puts them on the Stellar test network.
# The website reads the addresses from web/src/stellar/testnet.json, which this script writes.
# The account that pays is a throwaway one. It is made on first use and funded with free test money.
# The test network is wiped from time to time. Run "FRESH=1 bash deploy.sh" after that happens.
set -euo pipefail
cd "$(dirname "$0")"
payer=${PAYER:-pocket-deployer}
network=(--network testnet)
record=../web/src/stellar/testnet.json
out=target/wasm32v1-none/release

if [ -n "${FRESH:-}" ]; then rm -f "$record"; fi
if ! stellar keys address "$payer" >/dev/null 2>&1; then
  stellar keys generate "$payer" "${network[@]}" --fund
elif [ -n "${FRESH:-}" ]; then
  stellar keys fund "$payer" "${network[@]}"
fi
stellar contract build --locked

# The hello contract keeps its address, so it is deployed only when there is no record of it.
hello=$(sed -n 's/.*"hello": "\(.*\)".*/\1/p' "$record" 2>/dev/null || true)
[ -n "$hello" ] || hello=$(stellar contract deploy --wasm "$out/hello.wasm" --source "$payer" "${network[@]}")
# Each person gets their own copy of an account contract, so only the code is uploaded here.
upload() { stellar contract upload --wasm "$out/$1.wasm" --source "$payer" "${network[@]}"; }
passkey_account=$(upload passkey_account)
pocket_account=$(upload pocket_account)

cat > "$record" <<JSON
{
  "network": "testnet",
  "hello": "$hello",
  "passkeyAccountWasm": "$passkey_account",
  "pocketAccountWasm": "$pocket_account"
}
JSON
cat "$record"
