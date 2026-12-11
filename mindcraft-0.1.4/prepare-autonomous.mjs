import fs from 'node:fs';
import {SURVIVAL_GOAL} from './src/agent/survival_goal.js';
const path='bots/QwenBot/memory.json';
fs.copyFileSync(path,'D:/Mindcraft/backups/memory-before-autonomous.json');
const memory=JSON.parse(fs.readFileSync(path,'utf8'));
memory.self_prompt=SURVIVAL_GOAL;memory.self_prompting_state=1;
memory.turns=memory.turns.slice(-4);
fs.writeFileSync(path,JSON.stringify(memory,null,2));
console.log('Autonomous goal saved');
