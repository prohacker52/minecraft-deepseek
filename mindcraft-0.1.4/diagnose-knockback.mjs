import mineflayer from 'mineflayer';
const bot=mineflayer.createBot({host:'copik4.aternos.me',port:53475,username:'QwenDiag',auth:'offline',version:'1.21.6'});
let testStarted=false;
const timeout=setTimeout(()=>{bot.end();process.exit(2)},30000);
bot.once('spawn',()=>{
 testStarted=true;
 bot._client.emit('entity_velocity',{entityId:bot.entity.id,velocity:{x:400,y:800,z:0}});
 const v=bot.entity.velocity;
 console.log('KNOCKBACK_FINITE', ['x','y','z'].every(k=>Number.isFinite(v[k])),v);
 setTimeout(()=>{console.log('POSITION_FINITE', ['x','y','z'].every(k=>Number.isFinite(bot.entity.position[k])));clearTimeout(timeout);bot.quit();setTimeout(()=>process.exit(0),500)},6000);
});
bot.on('kicked',r=>{console.error('KICKED',JSON.stringify(r));clearTimeout(timeout);process.exit(1)});
bot.on('error',e=>{console.error(e);process.exit(1)});
