import fs from 'node:fs';
import {io} from 'socket.io-client';
const s=io('http://localhost:8080');setTimeout(()=>process.exit(2),7000);
s.on('connect',()=>s.emit('get-settings','QwenBot',reply=>{if(reply.error){console.log(reply.error);process.exit(1)}const config=reply.settings;config.profile=JSON.parse(fs.readFileSync('andy.json','utf8'));config.chat_ingame=true;config.narrate_behavior=false;config.show_command_syntax='none';s.emit('set-agent-settings','QwenBot',config);setTimeout(()=>{s.close();console.log('Normal Qwen chat enabled');process.exit(0)},700)}));
