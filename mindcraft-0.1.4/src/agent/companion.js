import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { SURVIVAL_GOAL } from './survival_goal.js';

export function rememberExperience(name, kind, text) {
    const dir = `./bots/${name}`;
    mkdirSync(dir, { recursive: true });
    let entries = [];
    try { entries = JSON.parse(readFileSync(`${dir}/experience.json`, 'utf8')); } catch {}
    text = String(text).slice(0, 350);
    entries = entries.filter(item => !(item.kind === kind && item.text === text));
    entries.push({ kind, text, at: new Date().toISOString() });
    writeFileSync(`${dir}/experience.json`, JSON.stringify(entries.slice(-24), null, 2));
}

export function experienceSummary(name) {
    try {
        return JSON.parse(readFileSync(`./bots/${name}/experience.json`, 'utf8'))
            .slice(-6).map(item => `${item.kind}: ${item.text}`).join('\n');
    } catch { return ''; }
}

export function companionIntent(message, source) {
    if (source !== 'copik4' || message.includes('!')) return null;
    const text = message.toLowerCase().replace(/ё/g, 'е').trim();
    if (/(?:развивайся сам|играй сам|выживай сам|занимайся своими делами|давай (?:вместе )?выживать|выживай со мной)/.test(text))
        return { kind: 'command', command: `!goal(${JSON.stringify(SURVIVAL_GOAL)})`, reply: 'Займусь своим выживанием: проверю ресурсы и начну с того, чего не хватает.' };
    if (/^(?:qwenbot[,! ]*)?запомни[: ,]+/i.test(text))
        return { kind: 'remember', text: message.replace(/^(?:qwenbot[,! ]*)?запомни[: ,]+/i, '') };
    if (/^(?:qwenbot[, ]*)?(?:стой|стоп|остановись|не бей меня|хватит)(?:[.! ]|$)/i.test(text))
        return { kind: 'stop' };
    if (/(?:не подходи|не следуй|не иди за мной)/.test(text)) return { kind: 'stop' };
    if (/(?:ударь меня|стукни меня|дай мне пощечину)/.test(text) && !/(?:не\s+(?:ударь|стукни|бей|дай)|не надо)/.test(text))
        return { kind: 'spar' };
    if (/(?:следуй за мной|иди за мной|ходи за мной|пойдем со мной)/.test(text))
        return { kind: 'command', command: `!followPlayer("${source}", 2)`, reply: 'Иду за тобой!' };
    if (/(?:подойди|подходи|иди ко мне|иди сюда|вернись ко мне)/.test(text))
        return { kind: 'command', command: `!goToPlayer("${source}", 2)`, reply: 'Иду к тебе!' };
    return null;
}

export function normalizeCompanionCommand(message, player = 'copik4') {
    if (!/^[A-Za-z0-9_]{3,16}$/.test(player)) return message;
    return message.replace(/!(goToPlayer|followPlayer)(?!\w)(?!\s*\([^)]*\S[^)]*\))(?:\(\))?(?:\s+copik4)?/g,
        (_, name) => `!${name}("${player}", 2)`);
}

export async function handleCompanionRequest(agent, source, message, executeCommand) {
    const intent = companionIntent(message, source);
    if (!intent) return null;
    agent.prompter.chat_model.chatController?.abort();
    agent.prompter.most_recent_msg_time = Date.now();
    if (intent.kind === 'remember') {
        rememberExperience(agent.name, 'player_preference', intent.text);
        await agent.routeResponse(source, 'Запомнил, учту в следующих играх.');
        return true;
    }
    const requestId = agent.companionRequestId = (agent.companionRequestId || 0) + 1;
    const resumeGoal = agent.self_prompter.isActive() ? agent.self_prompter.prompt : null;
    await agent.self_prompter.stop();
    await executeCommand(agent, '!stop');
    if (intent.kind === 'stop') {
        await agent.routeResponse(source, 'Окей, остановился.');
    } else if (intent.kind === 'spar') {
        const player = agent.bot.players[source]?.entity;
        if (!player || agent.bot.entity.position.distanceTo(player.position) > 3) {
            await agent.routeResponse(source, 'Подойди поближе — могу слегка стукнуть один раз.');
        } else {
            await agent.bot.unequip('hand');
            await agent.bot.lookAt(player.position.offset(0, 1.4, 0));
            agent.bot.attack(player);
            await agent.routeResponse(source, 'Лови дружеский тычок 😄');
            rememberExperience(agent.name, 'spar', 'One requested bare-hand hit on copik4; never attack players unprompted.');
        }
    } else {
        await agent.routeResponse(source, intent.reply);
        const result = await executeCommand(agent, intent.command);
        rememberExperience(agent.name, 'action_result', `${intent.command}: ${result || 'Action finished; inspect world before claiming success.'}`);
        if (result && /not find|not found|not reach|failed|exception|PathStopped|NoPath/i.test(result))
            await agent.routeResponse(source, 'Не смог пройти. Подойди в зону видимости или освободи проход.');
    }
    if (resumeGoal && requestId === agent.companionRequestId && intent.kind !== 'stop' && !intent.command?.startsWith('!goal')) {
        agent.self_prompter.start(resumeGoal);
    }
    await agent.history.save();
    return true;
}
