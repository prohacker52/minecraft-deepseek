import { Ollama } from './src/models/ollama.js';
const model=new Ollama('qwen3.5:4b',null,{think:false,options:{num_ctx:4096,num_predict:80}});
const start=Date.now();
const response=await model.sendRequest([{role:'user',content:'copik4: Подойди ко мне'}], 'Ты QwenBot, напарник copik4 в Minecraft. Ответь кратко по-русски и выполни действие командой. Доступно: !goToPlayer("player_name", closeness) — подойти к игроку; !followPlayer("player_name", closeness) — следовать за игроком; !stop — остановиться. Игрок copik4 рядом. Используй одну команду с точным именем игрока.');
console.log(JSON.stringify({response,seconds:(Date.now()-start)/1000,valid:response.includes('!goToPlayer("copik4",')}));
