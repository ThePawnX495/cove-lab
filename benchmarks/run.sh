#!/usr/bin/env bash
set -euo pipefail
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
curl --proto '=https' --proto-redir '=https' -fLsS --max-time 180 --max-filesize 100000000 https://covecode.site/api/download/cli/linux/x64 -o "$d/cove.tar.gz"
echo "aa419206e5c7cb7ccc3e1dbb69023773b6e6ef644416855b03e89313a23b02d9  $d/cove.tar.gz" | sha256sum -c -
file "$d/cove.tar.gz"
python3 - "$d/cove.tar.gz" <<'PY'
import tarfile,sys
with tarfile.open(sys.argv[1]) as t:
 members=t.getmembers()
 print("Archive entries:",len(members))
 print("Uncompressed bytes:",sum(m.size for m in members))
 for m in members[:100]:
  print(repr(m.name),m.size,oct(m.mode),repr(m.type))
PY
echo 'Integrity and archive inspection complete; no executable launched.'
