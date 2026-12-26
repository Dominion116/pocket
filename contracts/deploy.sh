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

deploy() { stellar contract deploy --wasm "$out/$1.wasm" --source "$payer" "${network[@]}" "${@:2}"; }
upload() { stellar contract upload --wasm "$out/$1.wasm" --source "$payer" "${network[@]}"; }
recorded() { sed -n "s/.*\"$1\": \"\(.*\)\".*/\1/p" "$record" 2>/dev/null || true; }

# These contracts keep their addresses, so they are deployed only when there is no record of them.
hello=$(recorded hello)
[ -n "$hello" ] || hello=$(deploy hello)

# Pocket pays with Circle's USDC. This is its issuer on the test network, from Circle's list of USDC addresses.
usdc_issuer=GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5
usdc=$(stellar contract id asset --asset "USDC:$usdc_issuer" "${network[@]}")
# Families that were made before 26 December 2026 still use Pocket's own demo dollar.
old_dollar=$(recorded oldDollar)

# Each person and each family gets their own copy of these contracts, so only the code is uploaded here.
passkey_account=$(upload passkey_account)
pocket_account=$(upload pocket_account)
pocket_family=$(upload pocket_family)

# Stellar archives anything that is not renewed. These are shared by everybody, so they are kept for as long as possible.
keep() { stellar contract extend "$@" --ledgers-to-extend 3110000 --durability persistent --source "$payer" "${network[@]}"; }
for id in "$hello" $old_dollar; do keep --id "$id"; done
for hash in "$passkey_account" "$pocket_account" "$pocket_family"; do keep --wasm-hash "$hash"; done

cat > "$record" <<JSON
{
  "network": "testnet",
  "hello": "$hello",
  "usdc": "$usdc",
  "usdcIssuer": "$usdc_issuer",
  "oldDollar": "$old_dollar",
  "passkeyAccountWasm": "$passkey_account",
  "pocketAccountWasm": "$pocket_account",
  "pocketFamilyWasm": "$pocket_family"
}
JSON
cat "$record"
