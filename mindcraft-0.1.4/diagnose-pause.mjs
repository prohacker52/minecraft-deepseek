import {io} from 'socket.io-client';
const s=io('http://localhost:8080');setTimeout(()=>process.exit(2),5000);
s.on('connect',()=>{s.emit('stop-agent','QwenBot');setTimeout(()=>{s.close();process.exit(0)},700)});
