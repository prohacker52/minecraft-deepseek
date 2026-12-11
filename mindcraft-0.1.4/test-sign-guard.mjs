import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {SignMessenger} from './src/agent/sign_messenger.js';
let chats=0;const packets=[];const bot=new EventEmitter();bot.chat=()=>chats++;bot.whisper=()=>chats++;bot._client={write:(name)=>packets.push(name)};
const messenger=new SignMessenger({name:'SignGuardTest',bot});
bot.chat('hello');bot.whisper('copik4','hello');for(const name of ['chat','chat_message','chat_command','chat_command_signed'])bot._client.write(name,{});bot._client.write('update_sign',{});
assert.equal(chats,0);assert.deepEqual(packets,['update_sign']);bot.emit('end');console.log('PASS: chat and whispers blocked; sign packets allowed');
