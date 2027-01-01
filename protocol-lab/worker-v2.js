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
 const shape=x=>x&&typeof x==="object"&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).map(([k,v])=>[k,Array.isArray(v)?"array":v===null?"null":typeof v])):{type:typeof x};
 const allowed=(v,a)=>a.includes(v)?v:"other";
 const diag={fields,stream:d.stream===true,max_tokens:typeof d.max_tokens==="number"?d.max_tokens:null,stream_options:shape(d.stream_options),include_usage:typeof d.stream_options?.include_usage==="boolean"?d.stream_options.include_usage:null,tool_choice:allowed(d.tool_choice,["auto","none","required"]),tool_count:Array.isArray(d.tools)?d.tools.length:null,tools:Array.isArray(d.tools)?d.tools.slice(0,50).map(t=>({type:allowed(t?.type,["function"]),fields:shape(t),function_fields:shape(t?.function),name_valid:typeof t?.function?.name==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(t.function.name),parameters_shape:shape(t?.function?.parameters)})):[],messages:Array.isArray(d.messages)?d.messages.slice(0,50).map(m=>({role:allowed(m?.role,["system","developer","user","assistant","tool"]),fields:shape(m),parts:Array.isArray(m?.content)?m.content.slice(0,20).map(p=>({type:allowed(p?.type,["text","image_url","file"]),fields:shape(p)})):null})):[]};
 const content="COVE_MOCK_OK "+JSON.stringify(diag);
 const base={id:"chatcmpl-lab",created:0,model:"cove-lab"};
 if(d.stream===true){const chunk=(delta,finish_reason)=>"data: "+JSON.stringify({...base,object:"chat.completion.chunk",choices:[{index:0,delta,finish_reason}]})+"\n\n";return new Response(chunk({role:"assistant",content},null)+chunk({},"stop")+"data: [DONE]\n\n",{headers:{"Content-Type":"text/event-stream","Cache-Control":"no-store"}})}
 return json({...base,object:"chat.completion",choices:[{index:0,message:{role:"assistant",content},finish_reason:"stop"}],usage:{prompt_tokens:0,completion_tokens:0,total_tokens:0}});
}};
