import { Prompter } from './src/models/prompter.js';
import { Ollama } from './src/models/ollama.js';
const p={profile:{compact_commands:true},agent:{name:'QwenBot'},chat_model:new Ollama('qwen-minecraft',null,{think:false,options:{num_ctx:4096,num_predict:64}}),checkCooldown:async()=>{},_saveLog:async()=>{}};
const start=Date.now();
const text=await Prompter.prototype.promptConvo.call(p,[{role:'user',content:'copik4: привет'}]);
console.log(JSON.stringify({response:text,seconds:(Date.now()-start)/1000}));
