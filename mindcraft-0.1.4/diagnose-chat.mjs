import {io} from 'socket.io-client';
const s=io('http://localhost:8080');
setTimeout(()=>process.exit(2),7000);
s.on('connect',()=>{
 s.emit('send-message','QwenBot',{from:'copik4',message:'!endGoal'});
 setTimeout(()=>s.emit('send-message','QwenBot',{from:'copik4',message:'Привет! Ты готов выживать со мной? Ответь коротко по-русски.'}),1200);
 setTimeout(()=>{s.close();process.exit(0)},2000);
});
