import { executeCommand } from './commands/index.js';
import { rememberExperience } from './companion.js';

export function survivalChoices(bot) {
    const inventory = {};
    for (const item of bot.inventory.items()) inventory[item.name] = (inventory[item.name] || 0) + item.count;
    const count = name => inventory[name] || 0;
    const sum = suffix => Object.entries(inventory).filter(([name]) => name.endsWith(suffix)).reduce((n, [, c]) => n + c, 0);
    const logs = sum('_log');
    const planks = sum('_planks');
    const nearby = name => bot.findBlock({ matching: bot.registry.blocksByName[name]?.id ?? -1, maxDistance: 16 });
    const table = count('crafting_table') > 0 || !!nearby('crafting_table');
    const furnace = count('furnace') > 0 || !!nearby('furnace');
    const choices = [];
    const add = (id, command, reason) => choices.push({ id, command, reason });
    const craft = (item, desired, reason) => {
        if (count(item) >= desired) return;
        const data = bot.registry.itemsByName[item];
        if (!data) return;
        const recipes = bot.recipesFor(data.id, null, 1, table);
        if (recipes.length) add(`craft_${item}`, `!craftRecipe("${item}", 1)`, reason);
    };
    for (const name of Object.keys(inventory).filter(name => name.endsWith('_log'))) {
        if (planks < 16) craft(name.replace(/_log$/, '_planks'), 16, 'Convert existing logs into planks needed for tools and crafting table.');
    }
    craft('crafting_table', table ? 0 : 1, 'Make a crafting table for tools.');
    craft('stick', 8, 'Make sticks for tools and torches.');
    const picks = ['wooden_pickaxe', 'stone_pickaxe', 'iron_pickaxe', 'diamond_pickaxe', 'netherite_pickaxe'];
    const hasPick = picks.some(name => count(name));
    const stonePick = picks.slice(1).some(name => count(name));
    if (!hasPick) craft('wooden_pickaxe', 1, 'Make the first pickaxe before mining stone.');
    if (!stonePick) craft('stone_pickaxe', 1, 'Upgrade to stone pickaxe.');
    craft('stone_axe', 1, 'Make an axe for gathering wood.');
    craft('stone_sword', 1, 'Make a weapon for defense.');
    craft('furnace', furnace ? 0 : 1, 'Make a furnace for food and metal.');
    craft('torch', 16, 'Make lighting.');
    if (!count('iron_pickaxe') && !count('diamond_pickaxe')) craft('iron_pickaxe', 1, 'Upgrade to an iron pickaxe.');
    for (const item of ['iron_helmet', 'iron_chestplate', 'iron_leggings', 'iron_boots']) craft(item, 1, 'Improve armor.');
    const findResource = (names, id, amount, reason) => {
        const ids = names.map(name => bot.registry.blocksByName[name]?.id).filter(Number.isInteger);
        if (!ids.length) return;
        const block = bot.findBlock({ matching: ids, maxDistance: 32 });
        if (block) add(id, `!collectBlocks("${block.name}", ${amount})`, reason);
    };
    if (logs < 6 && planks < 24) {
        findResource(Object.keys(bot.registry.blocksByName).filter(name => name.endsWith('_log')), 'gather_wood', 3, 'Gather a small wood reserve.');
    }
    if (hasPick && count('cobblestone') < 20) findResource(['stone', 'cobblestone'], 'gather_stone', 4, 'Mine stone with the available pickaxe.');
    if (hasPick && count('coal') < 8) findResource(['coal_ore', 'deepslate_coal_ore'], 'gather_coal', 2, 'Gather fuel and torch material.');
    if (stonePick && count('raw_iron') < 8) findResource(['iron_ore', 'deepslate_iron_ore'], 'gather_iron', 2, 'Gather iron with a suitable pickaxe.');
    if (furnace && (count('coal') || count('charcoal') || planks || logs)) {
        for (const name of ['raw_iron', 'beef', 'porkchop', 'mutton', 'chicken', 'rabbit', 'cod', 'salmon', 'potato']) {
            if (count(name)) add(`smelt_${name}`, `!smeltItem("${name}", ${Math.min(count(name), 3)})`, 'Cook food or smelt metal with existing furnace and fuel.');
        }
    }
    if (bot.food < 16) {
        const food = ['cooked_beef', 'cooked_porkchop', 'bread', 'cooked_mutton', 'baked_potato', 'sweet_berries', 'apple'].find(name => count(name));
        if (food) add('eat', `!consume("${food}")`, 'Restore hunger with food already carried.');
    }
    if (!choices.length && bot.health > 12 && bot.food > 10) {
        add('explore', '!moveAway(12)', 'Look for new nearby resources because no useful crafting or gathering step is currently available.');
    }
    return { inventory, choices };
}

export async function autonomousSurvivalStep(agent) {
    if (!agent.isIdle() || agent.human_requests > 0) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        return true;
    }
    const state = survivalChoices(agent.bot);
    const inventory = state.inventory;
    agent.survivalBlocked ||= new Map();
    const choices = state.choices.filter(choice => (agent.survivalBlocked.get(choice.command) || 0) <= Date.now());
    if (!choices.length) {
        console.log('[Survival] No feasible development action nearby; waiting for environment changes.');
        await new Promise(resolve => setTimeout(resolve, 10000));
        return true;
    }
    const answer = await agent.prompter.chat_model.sendRequest(
        [{ role: 'user', content: JSON.stringify({ health: agent.bot.health, hunger: agent.bot.food, inventory, choices }) }],
        'You are an autonomous Minecraft survival player. Choose the most useful next feasible development step. Priority: eat if hungry; turn existing wood into planks, crafting table, sticks and pickaxe; then stone tools, furnace, cooked food, torches and iron. Do not hoard wood instead of crafting missing basic tools. Return only JSON {"action":"one choice id"}.',
        { format: { type: 'object', properties: { action: { type: 'string', enum: choices.map(choice => choice.id) } }, required: ['action'], additionalProperties: false }, options: { ...agent.prompter.chat_model.params?.options, num_predict: 40 } });
    if (agent.self_prompter.shouldInterrupt(true) || !agent.isIdle() || agent.human_requests > 0) return false;
    let chosen;
    try { chosen = choices.find(choice => choice.id === JSON.parse(answer).action); } catch {}
    if (!chosen) {
        console.warn('[Survival] Planner returned no valid choice.');
        return false;
    }
    console.log('[Survival] Selected:', chosen.command, chosen.reason);
    const result = await executeCommand(agent, chosen.command);
    const after = survivalChoices(agent.bot).inventory;
    const changed = [...new Set([...Object.keys(inventory), ...Object.keys(after)])].some(name => (inventory[name] || 0) !== (after[name] || 0));
    if (!changed && chosen.id !== 'explore') agent.survivalBlocked.set(chosen.command, Date.now() + 60000);
    console.log('[Survival] Result:', JSON.stringify({ command: chosen.command, changed, inventory: after, output: result }));
    rememberExperience(agent.name, changed ? 'development' : 'attempt', `${chosen.command}: ${String(result || '').slice(0, 180)}; inventory changed=${changed}`);
    const milestones = { crafting_table: 'Сделал верстак.', wooden_pickaxe: 'Сделал деревянную кирку — теперь могу добывать камень.', stone_pickaxe: 'Каменная кирка готова!', furnace: 'Сделал печку.', iron_pickaxe: 'Сделал железную кирку!' };
    for (const [item, message] of Object.entries(milestones)) {
        if (!(inventory[item] || 0) && (after[item] || 0) > 0) agent.openChat(message);
    }
    await agent.history.add('system', `Autonomous action ${chosen.command}. Result: ${result}. Inventory now: ${JSON.stringify(after)}`);
    await agent.history.save();
    return true;
}
