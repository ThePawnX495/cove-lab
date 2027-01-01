"""Loopback-only mock; never forwards requests or records headers."""
import json
from http.server import BaseHTTPRequestHandler, HTTPServer
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def send_json(self,obj):
        b=json.dumps(obj).encode()
        self.send_response(200)
        self.send_header("Content-Type","application/json")
        self.send_header("Content-Length",str(len(b)))
        self.end_headers()
        self.wfile.write(b)
    def do_GET(self):
        if self.path.split("?")[0]=="/v1/models":
            self.send_json({"object":"list","data":[{"id":"cove-lab","object":"model","created":0,"owned_by":"lab"}]})
        else: self.send_error(404)
    def do_POST(self):
        if self.path!="/v1/chat/completions": self.send_error(404); return
        n=int(self.headers.get("Content-Length","0"))
        if not 0<n<=1000000: self.send_error(400); return
        try: d=json.loads(self.rfile.read(n))
        except ValueError: self.send_error(400); return
        print(json.dumps({"path":self.path,"fields":{k:type(v).__name__ for k,v in d.items()},"message_roles":[m.get("role") for m in d.get("messages",[]) if isinstance(m,dict)]}),flush=True)
        base={"id":"chatcmpl-lab","created":0,"model":"cove-lab"}
        if d.get("stream"):
            self.send_response(200)
            self.send_header("Content-Type","text/event-stream")
            self.end_headers()
            for delta,finish in [({"role":"assistant","content":"COVE_MOCK_OK"},None),({},"stop")]:
                chunk={**base,"object":"chat.completion.chunk","choices":[{"index":0,"delta":delta,"finish_reason":finish}]}
                self.wfile.write(("data: "+json.dumps(chunk)+"\n\n").encode())
            self.wfile.write(b"data: [DONE]\n\n")
        else:
            self.send_json({**base,"object":"chat.completion","choices":[{"index":0,"message":{"role":"assistant","content":"COVE_MOCK_OK"},"finish_reason":"stop"}],"usage":{"prompt_tokens":0,"completion_tokens":0,"total_tokens":0}})
if __name__=="__main__":
    HTTPServer(("127.0.0.1",8765),Handler).serve_forever()
