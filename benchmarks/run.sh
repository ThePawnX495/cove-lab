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
chmod 700 "$d/home"
for cmd in models doctor; do
 timeout 30 docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges --memory 1g --cpus 1 --pids-limit 128 --user "$(id -u):$(id -g)" --tmpfs /tmp:rw,nosuid,nodev,size=128m --env HOME=/home/lab --mount "type=bind,source=$d/home,target=/home/lab" --mount "type=bind,source=$d/cove,target=/usr/local/bin/cove,readonly" ubuntu:24.04 /usr/local/bin/cove "$cmd"
done
python3 - "$d/home" <<'PY'
import pathlib,sys
p=pathlib.Path(sys.argv[1])
for f in sorted(p.rglob('*')):
 if f.is_file() and not f.is_symlink() and any(x in f.name.lower() for x in ('settings','provider','model','config')):
  print(str(f.relative_to(p)),f.stat().st_size)
  if f.suffix in ('.json','.toml','.yaml','.yml') and f.stat().st_size<20000:
   print(f.read_text(errors='replace')[:20000])
PY
echo 'Configuration discovery complete; synthetic home only.'
