import {io} from 'socket.io-client';
import fs from 'node:fs';
const s=io('http://localhost:8080');const t=setTimeout(()=>process.exit(2),7000);
s.on('connect',()=>s.emit('get-settings','QwenBot',reply=>{
 if(reply.error){console.log(reply.error);process.exit(1)}
 const settings=reply.settings;settings.profile=JSON.parse(fs.readFileSync('andy.json','utf8'));settings.narrate_behavior=false;
 s.emit('set-agent-settings','QwenBot',settings);
 setTimeout(()=>{clearTimeout(t);s.close();console.log('Qwen signs profile applied');process.exit(0)},700);
}));
