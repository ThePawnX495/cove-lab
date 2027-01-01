// Configure LAB_KEY as a random temporary secret, LAB_EXPIRES as ISO timestamp.
export default {async fetch(req,env) {
 const json=(x,status=200)=>Response.json(x,{status,headers:{"Cache-Control":"no-store"}});
 if(!env.LAB_KEY || !env.LAB_EXPIRES || !(Date.now()<Date.parse(env.LAB_EXPIRES))) return json({error:"lab disabled"},403);
 if(req.headers.get("Authorization")!=="Bearer "+env.LAB_KEY) return json({error:"unauthorized"},401);
 const path=new URL(req.url).pathname;
 if(req.method==="GET" && path==="/v1/models") return json({object:"list",data:[{id:"cove-lab",object:"model",created:0,owned_by:"lab"}]});
 if(req.method!=="POST" || path!=="/v1/chat/completions") return json({error:"not found"},404);
 const reader=req.body?.getReader(); if(!reader)return json({error:"missing body"},400);
 let size=0; const chunks=[];
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return json({error:"too large"},413)}chunks.push(value)}
 let d;try{d=JSON.parse(await new Blob(chunks).text())}catch{return json({error:"invalid JSON"},400)}
 if(!d || typeof d!=="object" || Array.isArray(d) || d.model!=="cove-lab")return json({error:"synthetic model only"},400);
 const fields=Object.fromEntries(Object.entries(d).map(([k,v])=>[k,Array.isArray(v)?"array":v===null?"null":typeof v]));
 const issues=[], keywords=new Set(), types=new Set();let nodes=0;
 const walk=(s,depth=0)=>{if(depth>24||++nodes>10000)return;if(!s||typeof s!=="object"||Array.isArray(s)){issues.push("non-object schema");return;}for(const k of ["type","properties","required","items","additionalProperties","enum","anyOf","oneOf","allOf","$ref","$defs","default","nullable","format","pattern","minimum","maximum","minItems","maxItems"])if(Object.hasOwn(s,k))keywords.add(k);
 if(typeof s.type==="string")types.add(["object","array","string","number","integer","boolean","null"].includes(s.type)?s.type:"other");else if(Array.isArray(s.type))types.add("union");
 if(s.required!==undefined&&(!Array.isArray(s.required)||s.required.some(k=>typeof k!=="string"||!Object.hasOwn(s.properties||{},k))))issues.push("required/property mismatch");
 if(s.type==="array"&&!s.items)issues.push("array without items");
 for(const k of ["properties","$defs"])if(s[k]&&typeof s[k]==="object")for(const v of Object.values(s[k]))walk(v,depth+1);
 for(const k of ["items","additionalProperties"])if(s[k]&&typeof s[k]==="object")walk(s[k],depth+1);
 for(const k of ["anyOf","oneOf","allOf"])if(Array.isArray(s[k]))for(const v of s[k])walk(v,depth+1);
 };
 const tools=Array.isArray(d.tools)?d.tools:[];
 const names=tools.map(t=>t?.function?.name);
 for(const t of tools)walk(t?.function?.parameters);
 const content="COVE_SCHEMA_OK "+JSON.stringify({tool_count:tools.length,duplicate_names:names.length-new Set(names).size,nodes,keywords:[...keywords],types:[...types],issues:[...new Set(issues)],issue_count:issues.length,scan_truncated:nodes>10000,stream:d.stream===true,max_tokens:d.max_tokens});
 const base={id:"chatcmpl-lab",created:0,model:"cove-lab"};
 if(d.stream===true){const chunk=(delta,finish_reason)=>"data: "+JSON.stringify({...base,object:"chat.completion.chunk",choices:[{index:0,delta,finish_reason}]})+"\n\n";return new Response(chunk({role:"assistant",content},null)+chunk({},"stop")+"data: [DONE]\n\n",{headers:{"Content-Type":"text/event-stream","Cache-Control":"no-store"}})}
 return json({...base,object:"chat.completion",choices:[{index:0,message:{role:"assistant",content},finish_reason:"stop"}],usage:{prompt_tokens:0,completion_tokens:0,total_tokens:0}});
}};
