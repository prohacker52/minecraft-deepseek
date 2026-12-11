import {io} from 'socket.io-client';
const s=io('http://localhost:8080');setTimeout(()=>process.exit(2),6000);
s.on('connect',()=>{s.emit('send-message','QwenBot',{from:'copik4',message:'!endGoal'});setTimeout(()=>s.emit('send-message','QwenBot',{from:'copik4',message:'!stop'}),800);setTimeout(()=>{s.close();process.exit(0)},1600)});
