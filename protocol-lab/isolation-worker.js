// Separate Worker. Secrets: LAB_KEY, ADAPTION_KEY. Text: LAB_EXPIRES.
// No arbitrary prompts, no caller-supplied upstream URL, no retries.
export default {async fetch(req,env){
 const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store"}});
 if(!env.LAB_KEY||!env.ADAPTION_KEY||!(Date.now()<Date.parse(env.LAB_EXPIRES)))return json({error:"disabled"},403);
 if(req.headers.get("Authorization")!=="Bearer "+env.LAB_KEY)return json({error:"unauthorized"},401);
 const path=new URL(req.url).pathname;
 if(req.method!=="POST"||!["/D3","/D4","/D5"].includes(path))return json({error:"not found"},404);
 const n=path==="/D3"?1:18;
 const stream=path==="/D5";
 const body={model:"glm-5.2",messages:[{role:"user",content:"Reply exactly COVE_ADAPTION_OK. Do not call tools."}],max_tokens:512,stream,tools:Array.from({length:n},(_,i)=>({type:"function",function:{name:"synthetic_"+i,description:"Synthetic test only",parameters:{type:"object",properties:{value:{type:"string"}},required:["value"]}}})),tool_choice:"auto"};
 if(stream)body.stream_options={include_usage:true};
 try{
 const r=await fetch("https://api.prod.adaptionlabs.ai/api/v1/chat/completions",{method:"POST",headers:{"Authorization":"Bearer "+env.ADAPTION_KEY,"Content-Type":"application/json"},body:JSON.stringify(body),redirect:"error",signal:AbortSignal.timeout(60000)});
 const raw=await r.text();
 let parsed;try{parsed=JSON.parse(raw)}catch{}
 const e=parsed?.error;
 return json({test:path,status:r.status,ok:r.ok,stream,tool_count:n,token_cap:512,expected_reply:raw.includes("COVE_ADAPTION_OK"),usage:parsed?.usage??null,error_type:typeof e?.type==="string"?e.type.slice(0,80):null,error_param:typeof e?.param==="string"?e.param.slice(0,80):null});
 }catch{return json({test:path,error:"upstream request failed"},502)}
}};
