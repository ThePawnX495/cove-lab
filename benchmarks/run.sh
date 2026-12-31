#!/usr/bin/env bash
set -euo pipefail
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
curl -fLsS --max-time 60 https://covecode.site/install.sh -o "$d/install.sh"
curl -fLsS --max-time 60 https://covecode.site/download -o "$d/download.html"
echo '=== INSTALLER (inspection only) ==='
head -c 30000 "$d/install.sh"
echo
echo '=== PACKAGE METADATA CONTEXT ==='
python3 - "$d/download.html" <<'PY'
import re,sys,html
s=html.unescape(open(sys.argv[1]).read()).replace(r'\"','"')
for m in list(re.finditer(r'(?i)(linux.{0,60}(?:cli|x64)|(?:cli|x64).{0,60}linux|[a-f0-9]{64})',s))[:80]:
 print(s[max(0,m.start()-180):m.end()+180])
PY
echo 'Inspection complete. No installer or binary executed.'
