"""Run locally with ADAPTION_API_KEY in environment. Exactly three requests; no retries."""
import os,json,urllib.request,urllib.error
def run():
 key=os.environ["ADAPTION_API_KEY"]
 for label,n,stream in [("D3",1,False),("D4",18,False),("D5",18,True)]:
  body={"model":"glm-5.2","messages":[{"role":"user","content":"Reply exactly COVE_ADAPTION_OK. Do not call tools."}],"max_tokens":512,"stream":stream,"tool_choice":"auto","tools":[{"type":"function","function":{"name":f"synthetic_{i}","description":"Synthetic test only","parameters":{"type":"object","properties":{"value":{"type":"string"}},"required":["value"]}}} for i in range(n)]}
  if stream:body["stream_options"]={"include_usage":True}
  req=urllib.request.Request("https://api.prod.adaptionlabs.ai/api/v1/chat/completions",data=json.dumps(body).encode(),headers={"Authorization":"Bearer "+key,"Content-Type":"application/json"})
  class NoRedirect(urllib.request.HTTPRedirectHandler):
   def redirect_request(self,*args,**kwargs):return None
  try:
   with urllib.request.build_opener(NoRedirect()).open(req,timeout=60) as r:
    raw=r.read(1048577); status=r.status
  except urllib.error.HTTPError as e:raw=e.read(1048577);status=e.code
  except OSError:print(json.dumps({"test":label,"error":"network failure"}));continue
  if len(raw)>1048576:print(json.dumps({"test":label,"error":"response too large"}));continue
  try: obj=json.loads(raw)
  except ValueError:obj={}
  usage=obj.get("usage")
  answer=""
  if stream and status==200:
   for line in raw.decode(errors="replace").splitlines():
    if not line.startswith("data: ") or line=="data: [DONE]":continue
    try: chunk=json.loads(line[6:])
    except ValueError:continue
    usage=chunk.get("usage") or usage
    for c in chunk.get("choices",[]):answer+=c.get("delta",{}).get("content") or ""
  elif status==200:
   answer=(obj.get("choices") or [{}])[0].get("message",{}).get("content") or ""
  print(json.dumps({"test":label,"status":status,"exact_reply":answer.strip()=="COVE_ADAPTION_OK","usage":usage}))
if __name__=="__main__":run()
