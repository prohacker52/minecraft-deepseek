import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import Vec3 from 'vec3';
import * as skills from './library/skills.js';

export function signPages(message, width = 15) {
    const plain = String(message).split(/!\w+/)[0].replace(/\*[^*]*used[^*]*\*/gi, '').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim();
    if (!plain) return [];
    const lines = [];
    let line = '';
    for (const word of plain.split(' ')) {
        if (line && [...line + ' ' + word].length <= width) line += ' ' + word;
        else {
            if (line) lines.push(line);
            const chars = [...word];
            while (chars.length > width) lines.push(chars.splice(0, width).join(''));
            line = chars.join('');
        }
    }
    if (line) lines.push(line);
    const pages = [];
    for (let i = 0; i < Math.min(lines.length, 12); i += 4) pages.push(lines.slice(i, i + 4).join('\n'));
    return pages;
}

export class SignMessenger {
    constructor(agent) {
        this.agent = agent;
        this.queue = [];
        this.owned = [];
        this.file = `./bots/${agent.name}/sign-messages.json`;
        try { const state = JSON.parse(readFileSync(this.file, 'utf8')); this.queue = state.queue || []; this.owned = state.owned || []; } catch {}
        // Block all ordinary chat and whispers, including narration and plugin messages.
        agent.bot.chat = () => {};
        agent.bot.whisper = () => {};
        const write = agent.bot._client.write.bind(agent.bot._client);
        const chatPackets = new Set(['chat', 'chat_message', 'chat_command', 'chat_command_signed']);
        agent.bot._client.write = (name, ...args) => {
            if (!chatPackets.has(name)) return write(name, ...args);
        };
        this.timer = setInterval(() => void this.tick(), 700);
        this.timer.unref();
        agent.bot.once('end', () => clearInterval(this.timer));
    }
    save() {
        mkdirSync(`./bots/${this.agent.name}`, { recursive: true });
        writeFileSync(this.file, JSON.stringify({ queue: this.queue.slice(-6), owned: this.owned.slice(-12) }, null, 2));
    }
    enqueue(message) {
        const pages = signPages(message);
        if (!pages.length) return;
        const batch = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
        this.queue.push(...pages.map(text => ({ text, batch })));
        this.queue = this.queue.slice(-6);
        this.save();
    }
    async ensureSign(allowGather = true) {
        const bot = this.agent.bot;
        let item = bot.inventory.items().find(i => i.name.endsWith('_sign') && !i.name.includes('hanging'));
        if (item) return item;
        const counts = {};
        for (const i of bot.inventory.items()) counts[i.name] = (counts[i.name] || 0) + i.count;
        const woods = Object.keys(counts).filter(n => n.endsWith('_planks') || n.endsWith('_log')).map(n => n.replace(/_(planks|log)$/, ''));
        const wood = [...new Set(woods)].sort((a, b) => ((counts[b + '_planks'] || 0) + (counts[b + '_log'] || 0) * 4) - ((counts[a + '_planks'] || 0) + (counts[a + '_log'] || 0) * 4))[0];
        if (!wood) {
            if (!allowGather || Date.now() < (this.logGatherAt || 0)) return null;
            const ids = Object.values(bot.registry.blocksByName).filter(b => b.name.endsWith('_log')).map(b => b.id);
            const log = bot.findBlock({ matching: ids, maxDistance: 24 });
            if (!log) return null;
            this.logGatherAt = Date.now() + 60000;
            console.log('[Signs] Gathering wood for sign materials:', log.name);
            await skills.collectBlock(bot, log.name, 3);
            return this.ensureSign(false);
        }
        const table = (counts.crafting_table || 0) > 0 || !!bot.findBlock({ matching: bot.registry.blocksByName.crafting_table.id, maxDistance: 16 });
        const needed = 6 + (counts.stick ? 0 : 2) + (table ? 0 : 4);
        const missing = Math.max(0, needed - (counts[wood + '_planks'] || 0));
        if (missing) {
            if ((counts[wood + '_log'] || 0) * 4 < missing) return null;
            if (!await skills.craftRecipe(bot, wood + '_planks', Math.ceil(missing / 4))) return null;
        }
        if (!table && !await skills.craftRecipe(bot, 'crafting_table', 1)) return null;
        if (!counts.stick && !await skills.craftRecipe(bot, 'stick', 1)) return null;
        if (!await skills.craftRecipe(bot, wood + '_sign', 1)) return null;
        return bot.inventory.items().find(i => i.name === wood + '_sign') || null;
    }
    async writeEditor(position, text, open) {
        const bot = this.agent.bot;
        let resolve;
        const edited = new Promise(r => { resolve = r; });
        const onOpen = packet => {
            const p = packet.location;
            if (p.x !== position.x || p.y !== position.y || p.z !== position.z) return;
            bot.updateSign({ position }, text, packet.isFrontText === false);
            resolve(true);
        };
        bot._client.on('open_sign_entity', onOpen);
        let timeout;
        try {
            await open();
            await Promise.race([edited, new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Sign editor did not open')), 5000); })]);
            await new Promise(r => setTimeout(r, 500));
            const block = bot.blockAt(position);
            const sides = block?.getSignText?.() || [];
            if (!sides.some(side => String(side || '').replace(/\n/g, ' ').trim() === text.replace(/\n/g, ' ').trim())) throw new Error('Sign text was not confirmed by server');
            console.log('[Signs] Written:', JSON.stringify({ position, text }));
        } finally { clearTimeout(timeout); bot._client.removeListener('open_sign_entity', onOpen); }
    }
    async deliver(text, batch) {
        const bot = this.agent.bot;
        for (const record of [...this.owned].reverse()) {
            const pos = new Vec3(record.x, record.y, record.z);
            const block = bot.blockAt(pos);
            if (record.batch === batch || record.dimension !== bot.game.dimension || !block?.name.endsWith('_sign') || pos.distanceTo(bot.entity.position) > 3.5) continue;
            await bot.lookAt(pos.offset(0.5, 0.5, 0.5));
            await this.writeEditor(pos, text, () => bot.activateBlock(block));
            record.batch = batch;
            return true;
        }
        const sign = await this.ensureSign();
        if (!sign) return false;
        const origin = bot.entity.position.floored();
        for (const dy of [0, -1, 1]) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2]]) {
            const pos = origin.offset(dx, dy, dz);
            const air = bot.blockAt(pos);
            const floor = bot.blockAt(pos.offset(0, -1, 0));
            if (!air || !['air', 'cave_air'].includes(air.name) || floor?.boundingBox !== 'block') continue;
            if (/chest|barrel|furnace|crafting_table|anvil|door/.test(floor.name)) continue;
            if (Object.values(bot.entities).some(e => e.type === 'player' && e.position?.distanceTo(pos.offset(0.5, 0, 0.5)) < 1)) continue;
            await bot.equip(sign, 'hand');
            await bot.lookAt(floor.position.offset(0.5, 1, 0.5));
            await this.writeEditor(pos, text, () => bot.placeBlock(floor, new Vec3(0, 1, 0)));
            this.owned.push({ x: pos.x, y: pos.y, z: pos.z, dimension: bot.game.dimension, batch });
            this.save();
            return true;
        }
        return false;
    }
    async tick() {
        const agent = this.agent;
        if (this.busy || !this.queue.length || Date.now() < (this.retryAt || 0) || !agent.bot.entity || !agent.isIdle() || agent.bot.health <= 0) return;
        this.busy = true;
        const entry = this.queue[0];
        const text = typeof entry === 'string' ? entry : entry.text;
        let delivered = false;
        try {
            await agent.actions.runAction('communication:sign', async () => { delivered = await this.deliver(text, entry.batch || 'legacy'); }, { timeout: 1 });
            if (delivered) { this.queue.shift(); this.save(); }
            else this.retryAt = Date.now() + 15000;
        } catch (error) { console.warn('[Signs]', error.message); this.retryAt = Date.now() + 15000; }
        finally { this.busy = false; }
    }
}
