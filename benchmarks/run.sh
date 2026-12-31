#!/usr/bin/env bash
set -euo pipefail
d=$(mktemp -d)
trap 'rm -rf "$d"' EXIT
curl --proto '=https' --proto-redir '=https' -fLsS --max-time 180 --max-filesize 100000000 https://covecode.site/api/download/cli/linux/x64 -o "$d/cove.tar.gz"
echo "aa419206e5c7cb7ccc3e1dbb69023773b6e6ef644416855b03e89313a23b02d9  $d/cove.tar.gz" | sha256sum -c -
python3 - "$d" <<'PY'
import tarfile,sys,pathlib
p=pathlib.Path(sys.argv[1])
with tarfile.open(p/'cove.tar.gz') as t:
 m=t.getmembers()
 assert len(m)==1 and m[0].name=='cove' and m[0].isfile() and m[0].size==158600384
 (p/'cove').write_bytes(t.extractfile(m[0]).read())
PY
chmod 755 "$d/cove"
file "$d/cove"
readelf -h "$d/cove" | head -25
mkdir -p "$d/home" "$d/work"
# No fallback to unrestricted execution if container isolation fails.
docker image inspect ubuntu:24.04 >/dev/null 2>&1 || docker pull ubuntu:24.04
for cmd in models doctor whoami; do
 echo "=== $cmd ==="
 set +e
 timeout 30 docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges --memory 1g --cpus 1 --pids-limit 128 --user 65534:65534 --tmpfs /tmp:rw,nosuid,nodev,size=128m --env HOME=/tmp --mount "type=bind,source=$d/cove,target=/usr/local/bin/cove,readonly" ubuntu:24.04 /usr/local/bin/cove "$cmd"
 rc=$?
 set -e
 echo "EXIT $cmd: $rc"
done
echo '=== headless no-provider negative control ==='
set +e
timeout 30 docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges --memory 1g --cpus 1 --pids-limit 128 --user 65534:65534 --tmpfs /tmp:rw,nosuid,nodev,size=128m --env HOME=/tmp --mount "type=bind,source=$d/cove,target=/usr/local/bin/cove,readonly" ubuntu:24.04 /usr/local/bin/cove -p 'Reply exactly COVE_TEST' --output-format json --mode ask --permission-mode ask --max-turns 1 --timeout 10 --no-workspace
rc=$?
set -e
echo "HEADLESS_EXIT=$rc"
echo 'Discovery complete; no real provider connected.'
