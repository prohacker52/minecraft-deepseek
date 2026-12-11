import {io} from 'socket.io-client';
const s=io('http://localhost:8080');let count=0;let start;let last;let sent=false;
s.on('connect',()=>s.emit('listen-to-agents'));
s.on('state-update',states=>{
 const state=states.QwenBot;if(!state)return;
 const pos=state.gameplay.position;last=pos;
 if(!sent){start=pos;sent=true;s.emit('send-message','QwenBot',{from:'copik4',message:'подойди сюда'});console.log('START',JSON.stringify({pos,players:state.nearby.humanPlayers}));}
 if(++count%3===0) console.log('STATE',JSON.stringify({pos,action:state.action.current}));
 if(count>=15){console.log('END',JSON.stringify({start,last}));s.close();process.exit(0);}
});
setTimeout(()=>{console.log('TIMEOUT');s.close();process.exit(2)},25000);
