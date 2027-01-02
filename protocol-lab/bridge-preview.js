// Prototype only. Do not deploy until durable request budget and tests exist.
export default {async fetch(req,env){
 const json=(v,status=200)=>Response.json(v,{status,headers:{"Cache-Control":"no-store"}});
 if(!env.LAB_KEY||!env.ADAPTION_KEY||!(Date.now()<Date.parse(env.LAB_EXPIRES)))return json({error:"disabled"},403);
 if(req.headers.get("Authorization")!=="Bearer "+env.LAB_KEY)return json({error:"unauthorized"},401);
 const path=new URL(req.url).pathname;
 if(req.method==="GET"&&path==="/v1/models")return json({object:"list",data:[{id:"glm-5.2",object:"model",created:0,owned_by:"adaption"}]});
 if(req.method!=="POST"||path!=="/v1/chat/completions")return json({error:"not found"},404);
 const reader=req.body?.getReader();if(!reader)return json({error:"missing body"},400);
 let size=0;const chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return json({error:"too large"},413)}chunks.push(value)}
 let body;try{body=JSON.parse(await new Blob(chunks).text())}catch{return json({error:"invalid JSON"},400)}
 if(!body||body.model!=="glm-5.2"||!Array.isArray(body.messages)||!Number.isInteger(body.max_tokens)||body.max_tokens<1||body.max_tokens>16384)return json({error:"unsupported test request"},400);
 // Fail closed: no upstream calls until an atomic budget binding is implemented.
 return json({error:"preview only; live forwarding disabled"},503);
}};
