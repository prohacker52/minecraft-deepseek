import {io} from 'socket.io-client';
import fs from 'node:fs';
const s=io('http://localhost:8080');const observations=[];let previous='';
s.on('connect',()=>s.emit('listen-to-agents'));
s.on('state-update',states=>{const x=states.QwenBot;if(!x)return;const row={at:new Date().toISOString(),position:x.gameplay.position,health:x.gameplay.health,food:x.gameplay.hunger,action:x.action.current,inventory:x.inventory.counts};const key=JSON.stringify({action:row.action,inventory:row.inventory,health:row.health});if(key!==previous){observations.push(row);console.log(JSON.stringify(row));previous=key;}});
setTimeout(()=>{fs.writeFileSync('D:/Mindcraft/autonomy-observations.json',JSON.stringify(observations,null,2));s.close();process.exit(0)},55000);
