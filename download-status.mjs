const controller=new AbortController();
setTimeout(()=>controller.abort(),4000);
try {
 const r=await fetch('http://127.0.0.1:11434/api/pull',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:'qwen3.5:4b',stream:true}),signal:controller.signal});
 let pending='';let last=null;
 try {for await(const chunk of r.body){pending+=new TextDecoder().decode(chunk);const lines=pending.split('\n');pending=lines.pop();for(const line of lines){if(line.trim())last=JSON.parse(line);}}} catch(e){if(e.name!=='AbortError')throw e;}
 console.log(JSON.stringify(last));
}catch(e){console.log(e.message)}
