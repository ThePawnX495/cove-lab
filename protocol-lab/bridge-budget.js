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
 if(!env.BUDGET)return json({error:"budget unavailable"},503);
 return env.BUDGET.get(env.BUDGET.idFromName("cove-pilot")).fetch("https://budget.internal/run",{method:"POST",body:JSON.stringify(body)});

}};

export class Budget {
 constructor(ctx,env){this.ctx=ctx;this.env=env;}
 async fetch(req){
 const json=(v,status)=>Response.json(v,{status,headers:{"Cache-Control":"no-store"}});
 if(!(Date.now()<Date.parse(this.env.LAB_EXPIRES)))return json({error:"expired"},403);
 const body=await req.json();
 const allowed=await this.ctx.storage.transaction(async tx=>{
 const used=(await tx.get("used"))||0;
 if(used>=3)return false;
 await tx.put("used",used+1);return true;
 });
 if(!allowed)return json({error:"pilot budget exhausted"},429);
 try{
 const upstream=await fetch("https://api.prod.adaptionlabs.ai/api/v1/chat/completions",{method:"POST",headers:{"Authorization":"Bearer "+this.env.ADAPTION_KEY,"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(90000)});
 const type=upstream.headers.get("Content-Type")||"application/json";
 return new Response(upstream.body,{status:upstream.status,headers:{"Content-Type":type,"Cache-Control":"no-store"}});
 }catch{return json({error:"upstream unavailable"},502);}
 }
}
