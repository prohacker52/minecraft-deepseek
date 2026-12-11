import assert from 'node:assert/strict';
import {survivalChoices} from './src/agent/survival_planner.js';
const blocks={spruce_log:{id:1},stone:{id:2},coal_ore:{id:3},iron_ore:{id:4},crafting_table:{id:5},furnace:{id:6}};
function bot(items){return {health:20,food:20,inventory:{items:()=>items},registry:{blocksByName:blocks,itemsByName:{spruce_planks:{id:10}}},recipesFor:(id)=>items.some(i=>i.name==='spruce_log')&&id===10?[{}]:[],findBlock:({matching})=>Array.isArray(matching)&&matching.length?{name:Object.keys(blocks).find(k=>blocks[k].id===matching[0])}:null};}
let choices=survivalChoices(bot([{name:'spruce_log',count:5}])).choices;
assert.ok(choices.some(c=>c.id==='craft_spruce_planks'));assert.ok(!choices.some(c=>c.id==='gather_stone'||c.id==='gather_iron'));
choices=survivalChoices(bot([{name:'wooden_pickaxe',count:1}])).choices;
assert.ok(choices.some(c=>c.id==='gather_stone'));assert.ok(!choices.some(c=>c.id==='gather_iron'));
choices=survivalChoices(bot([{name:'stone_pickaxe',count:1}])).choices;
assert.ok(choices.some(c=>c.id==='gather_iron'));
console.log('PASS: wood recipes, stone prerequisite, iron prerequisite');
