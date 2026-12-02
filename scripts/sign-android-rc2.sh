#!/usr/bin/env bash
set -euo pipefail
umask 077

if [ "$#" -ne 6 ]; then
  echo "Usage: $0 BUILD_TOOLS UNSIGNED_APK KEYSTORE ALIAS EXPECTED_CERT_SHA256 OUTPUT_APK" >&2
  exit 2
fi

tools=$1
input=$2
keystore=$3
alias=$4
expected=$5
output=$6
legacy=45cf85f6c206d02114c56b17a63e13c825c928a9eb223c72016ee952ae2c4cf1

if [[ ! "$expected" =~ ^[0-9a-f]{64}$ || -e "$output" ]]; then
  echo 'Expected a lowercase SHA-256 fingerprint and a new output path.' >&2
  exit 2
fi

badging=$("$tools/aapt" dump badging "$input")
grep -Fq "package: name='com.fep.editorpro' versionCode='1151' versionName='0.9.11-premium-rc2'" <<< "$badging"
if "$tools/apksigner" verify "$input" >/dev/null 2>&1; then
  echo 'Provide the unsigned RC2 build from the compilation step.' >&2
  exit 1
fi

staging=$(mktemp -d "$(dirname "$output")/.rc2-sign.XXXXXX")
trap 'rm -rf "$staging"' EXIT
"$tools/zipalign" -P 16 -f 4 "$input" "$staging/aligned.apk"
password_options=()
if [ -n "${FEP_RC2_STORE_PASSWORD_FILE:-}" ]; then
  password_options=(--ks-pass "file:$FEP_RC2_STORE_PASSWORD_FILE")
fi
"$tools/apksigner" sign --ks "$keystore" --ks-key-alias "$alias" "${password_options[@]}" \
  --out "$staging/signed.apk" "$staging/aligned.apk"
"$tools/zipalign" -c -P 16 4 "$staging/signed.apk"
"$tools/apksigner" verify --verbose --print-certs "$staging/signed.apk" > "$staging/certificate.txt"
actual=$(sed -nE '/^[[:space:]]*(V[0-9.]+[[:space:]]+)?Signer/I s/.*certificate[[:space:]]+SHA-?256[^:]*:[[:space:]]*([[:xdigit:]:]+)[[:space:]]*$/\1/Ip' "$staging/certificate.txt" |
  tr -d ':' | tr '[:upper:]' '[:lower:]' | grep -Ex '[0-9a-f]{64}' | sort -u)
if [ "$actual" != "$expected" ]; then
  echo "Unexpected APK signing certificate: $actual" >&2
  exit 1
fi
mv -n "$staging/signed.apk" "$output"
test ! -e "$staging/signed.apk"
if [ "$actual" = "$legacy" ]; then
  echo 'Certificate matches the reference Premium APK. Verify adb install -r on a test device.'
else
  echo 'Different certificate from Premium 0.9.10. Clean installation only.'
fi
printf 'Certificate SHA-256: %s\n' "$actual"
sha256sum "$output"
