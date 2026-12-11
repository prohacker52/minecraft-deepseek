import {io} from 'socket.io-client';
const s=io('http://localhost:8080');const t=setTimeout(()=>process.exit(2),6000);
s.on('connect',()=>s.emit('listen-to-agents'));s.on('state-update',states=>{const x=states.QwenBot;if(!x)return;console.log(JSON.stringify({position:x.gameplay.position,inventory:x.inventory.counts,action:x.action,nearby:x.nearby}));clearTimeout(t);s.close();process.exit(0)});
