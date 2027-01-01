#!/usr/bin/env bash
set -euo pipefail
python3 protocol-lab/mock.py &
pid=$!
trap 'kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true' EXIT
python3 - <<'PY'
import urllib.request,json,time
base='http://127.0.0.1:8765/v1'
for i in range(30):
 try:
  with urllib.request.urlopen(base+'/models',timeout=2) as r: models=json.load(r)
  break
 except OSError: time.sleep(.2)
else: raise RuntimeError('mock startup failed')
assert models['data'][0]['id']=='cove-lab'
print('PASS model discovery')
for stream in (False,True):
 req=urllib.request.Request(base+'/chat/completions',data=json.dumps({'model':'cove-lab','messages':[{'role':'user','content':'synthetic'}],'stream':stream}).encode(),headers={'Content-Type':'application/json','Authorization':'Bearer dummy-only'})
 with urllib.request.urlopen(req,timeout=5) as r: body=r.read().decode()
 if stream:
  assert 'COVE_MOCK_OK' in body and 'data: [DONE]' in body
 else: assert json.loads(body)['choices'][0]['message']['content']=='COVE_MOCK_OK'
 print('PASS streaming' if stream else 'PASS JSON completion')
PY
