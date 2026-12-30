#!/usr/bin/env node
/**
 * tools/council-room.mjs — Живой «Зал Совета трёх» (Gemini + Claude + Codex)
 *
 * Локальный веб-сервер (без зависимостей) с реальным стримингом ответов трёх ИИ:
 *   - Gemini  → agy -p ... --output-format stream-json --disable-slash-commands
 *   - Claude  → claude -p ... --output-format stream-json --verbose --include-partial-messages --tools Read,Grep,Glob
 *   - Codex   → codex exec --sandbox read-only --json ...
 *
 * Запуск: node tools/council-room.mjs [--port 3847]
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOME = os.homedir();
const PORT = Number(process.argv.find((a, i, arr) => arr[i - 1] === '--port') || process.env.PORT || 3847);

function findBin(name) {
  const candidates = [
    path.join(HOME, '.local', 'bin', name),
    path.join(HOME, '.local', 'share', 'sovereign-tools', 'node-v22.23.3-darwin-arm64', 'bin', name),
    `/opt/homebrew/bin/${name}`,
    `/usr/local/bin/${name}`,
  ];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  return name;
}

const AGENTS = {
  gemini: {
    id: 'gemini',
    name: 'Gemini',
    role: 'Гейм-директор · UI и 3D',
    color: '#60a5fa',
    bg: 'rgba(96,165,250,0.12)',
    border: 'rgba(96,165,250,0.35)',
    bin: findBin('agy'),
  },
  claude: {
    id: 'claude',
    name: 'Claude',
    role: 'Драматургия · UX и ритм',
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.12)',
    border: 'rgba(245,158,11,0.35)',
    bin: findBin('claude'),
  },
  codex: {
    id: 'codex',
    name: 'Codex / GPT',
    role: 'Архитектура · движок и экономика',
    color: '#34d399',
    bg: 'rgba(52,211,153,0.12)',
    border: 'rgba(52,211,153,0.35)',
    bin: findBin('codex'),
  },
};

// In-memory room state
let room = {
  id: Date.now(),
  topic: '',
  mode: 'council', // 'council' (parallel R1 -> R2) | 'roundtable' (sequential live dialogue)
  concise: true,
  busy: false,
  messages: [], // { id, sender: 'user'|'gemini'|'claude'|'codex'|'system', name, role, round, text, status, activity, ts }
};
let activeProcs = new Set();
let aborted = false;
const clients = new Set();

function broadcast(event, data) {
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try { res.write(payload); } catch { clients.delete(res); }
  }
}

function addMessage(msg) {
  const full = {
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ts: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    text: '',
    status: 'done',
    activity: '',
    round: 0,
    ...msg,
  };
  room.messages.push(full);
  broadcast('message', full);
  return full;
}

function updateMessage(msg, patch) {
  Object.assign(msg, patch);
  broadcast('patch', { id: msg.id, ...patch });
}

function appendDelta(msg, delta) {
  if (!delta) return;
  msg.text += delta;
  broadcast('delta', { id: msg.id, delta });
}

function killAll() {
  aborted = true;
  for (const proc of activeProcs) {
    try { proc.kill('SIGTERM'); } catch {}
  }
  activeProcs.clear();
  room.busy = false;
  broadcast('status', { busy: false });
}

function buildHistoryText(maxChars = 7000) {
  const lines = room.messages
    .filter(m => m.text && m.text.trim() && m.sender !== 'system')
    .map(m => `[${m.name}${m.round ? ` · Раунд ${m.round}` : ''}]:\n${m.text.trim()}`);
  let joined = lines.join('\n\n');
  if (joined.length > maxChars) joined = '...(начало сокращено)...\n\n' + joined.slice(-maxChars);
  return joined;
}

function buildPrompt(agentId, kind, extra = '') {
  const a = AGENTS[agentId];
  const history = buildHistoryText();
  const limit = room.concise
    ? (kind === 'critique' ? 'строго 4–6 коротких строк' : 'строго 6–9 коротких строк')
    : 'до 14 строк, по делу';

  const base = [
    `Ты — ${a.name} (${a.role}) в живом «Зале Совета трёх» проекта ISLEBORN («Сто зим»).`,
    `В комнате прямо сейчас: автор игры Кирилл (гейм-директор) и трое ИИ — Gemini, Claude и Codex/GPT.`,
    `ПРАВИЛА:`,
    `- ТОЛЬКО чтение кода! Ничего не редактируй, не создавай файлы/артефакты/планы.`,
    `- Говори по-русски, живо, как сильный коллега в рабочем споре: без вступлений, без любезностей и без воды.`,
    `- Объём: ${limit}. Обращайся к коллегам по имени (Gemini, Claude, Codex) и к автору (Кирилл).`,
  ];

  if (kind === 'r1') {
    base.push(
      '',
      `Тема обсуждения: ${room.topic}`,
      history ? `\nКонтекст разговора:\n${history}` : '',
      extra ? `\nУточнение:\n${extra}` : '',
      '',
      `Дай свою независимую позицию по теме: 1) что именно предлагаешь (с опорой на реальный проект), 2) почему это сработает, 3) главный риск/цена.`
    );
  } else if (kind === 'critique') {
    base.push(
      '',
      `Тема обсуждения: ${room.topic}`,
      `\nЧто уже сказали участники:\n${history}`,
      '',
      `Раунд спора: прокомментируй ответы коллег по имени — где они правы, где сгладили углы или ошиблись, и какой 1 главный риск ты видишь. Без повторения своей прошлой реплики.`
    );
  } else {
    base.push(
      '',
      room.topic ? `Тема комнаты: ${room.topic}` : '',
      history ? `\nЖивой диалог в комнате:\n${history}` : '',
      extra ? `\n${extra}` : '',
      '',
      `Ответь прямо в общий разговор, реагируя на последние реплики Кирилла и коллег.`
    );
  }
  return base.filter(Boolean).join('\n');
}

function streamAgent(agentId, prompt, round) {
  const a = AGENTS[agentId];
  const msg = addMessage({
    sender: agentId,
    name: a.name,
    role: a.role,
    round,
    text: '',
    status: 'thinking',
    activity: 'подключается…',
  });

  return new Promise(resolve => {
    if (aborted) {
      updateMessage(msg, { status: 'stopped', activity: 'остановлено' });
      return resolve(msg);
    }

    let bin = a.bin;
    let args = [];
    if (agentId === 'gemini') {
      args = ['-p', prompt, '--output-format', 'stream-json', '--disable-slash-commands', '--effort', 'medium'];
    } else if (agentId === 'claude') {
      args = ['-p', prompt, '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--tools', 'Read,Grep,Glob', '--permission-mode', 'plan'];
    } else {
      args = ['exec', '--sandbox', 'read-only', '--json', prompt];
    }

    const proc = spawn(bin, args, { cwd: ROOT, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    activeProcs.add(proc);

    let buf = '';
    let stderr = '';
    let gotAnyDelta = false;
    let fallbackText = '';

    const handleLine = line => {
      const s = line.trim();
      if (!s || s[0] !== '{') return;
      let j;
      try { j = JSON.parse(s); } catch { return; }

      if (agentId === 'gemini') {
        const su = j.step_update;
        if (su) {
          if (su.step_type === 'tool' && su.state === 'ACTIVE') {
            const p = su.tool_info?.parameters?.Path || su.tool_info?.parameters?.Query || '';
            const shortP = p ? path.basename(String(p)) : '';
            updateMessage(msg, { status: 'thinking', activity: `читает ${shortP || su.tool_name}…` });
          } else if (su.step_type === 'agent_response') {
            if (su.text_delta) {
              if (!gotAnyDelta) { gotAnyDelta = true; updateMessage(msg, { status: 'streaming', activity: 'печатает…' }); }
              appendDelta(msg, su.text_delta);
            } else if (su.text && !gotAnyDelta) {
              fallbackText = su.text;
            }
          }
        } else if (j.event === 'result' && j.result?.response && !gotAnyDelta) {
          fallbackText = j.result.response;
        }
      } else if (agentId === 'claude') {
        if (j.type === 'stream_event' && j.event) {
          const ev = j.event;
          if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && ev.delta.text) {
            if (!gotAnyDelta) { gotAnyDelta = true; updateMessage(msg, { status: 'streaming', activity: 'печатает…' }); }
            appendDelta(msg, ev.delta.text);
          } else if (ev.type === 'content_block_start' && ev.content_block?.type === 'tool_use') {
            updateMessage(msg, { status: 'thinking', activity: `читает (${ev.content_block.name})…` });
          }
        } else if (j.type === 'assistant' && !gotAnyDelta && Array.isArray(j.message?.content)) {
          const txt = j.message.content.filter(c => c.type === 'text').map(c => c.text).join('');
          if (txt) fallbackText = txt;
        } else if (j.type === 'result' && j.result && !gotAnyDelta) {
          fallbackText = j.result;
        }
      } else if (agentId === 'codex') {
        if (j.type === 'turn.started') {
          updateMessage(msg, { status: 'thinking', activity: 'думает и читает код…' });
        } else if (j.type === 'item.started' && j.item) {
          if (j.item.type === 'command_execution') {
            updateMessage(msg, { status: 'thinking', activity: 'проверяет файлы проекта…' });
          } else if (j.item.type === 'reasoning') {
            updateMessage(msg, { status: 'thinking', activity: 'размышляет…' });
          }
        } else if (j.type === 'item.completed' && j.item) {
          if (j.item.type === 'agent_message' && j.item.text) {
            gotAnyDelta = true;
            updateMessage(msg, { status: 'streaming', activity: 'печатает…' });
            appendDelta(msg, (msg.text ? '\n' : '') + j.item.text);
          }
        }
      }
    };

    proc.stdout.on('data', chunk => {
      buf += chunk.toString('utf8');
      let idx;
      while ((idx = buf.indexOf('\n')) !== -1) {
        const line = buf.slice(0, idx);
        buf = buf.slice(idx + 1);
        handleLine(line);
      }
    });
    proc.stderr.on('data', d => { stderr += d.toString('utf8'); });

    proc.on('close', code => {
      activeProcs.delete(proc);
      if (buf.trim()) handleLine(buf);
      if (!gotAnyDelta && fallbackText) appendDelta(msg, fallbackText);
      if (aborted) {
        updateMessage(msg, { status: 'stopped', activity: 'остановлено' });
      } else if (!msg.text.trim()) {
        const errTxt = (stderr || `exit ${code}`).trim().slice(0, 300);
        appendDelta(msg, `⚠️ Не удалось получить ответ (${errTxt})`);
        updateMessage(msg, { status: 'error', activity: 'ошибка' });
      } else {
        updateMessage(msg, { status: 'done', activity: '' });
      }
      resolve(msg);
    });

    proc.on('error', err => {
      activeProcs.delete(proc);
      appendDelta(msg, `⚠️ Ошибка запуска ${bin}: ${err.message}`);
      updateMessage(msg, { status: 'error', activity: 'ошибка' });
      resolve(msg);
    });
  });
}

async function runOrchestration({ action, text, participants, mode, concise }) {
  if (room.busy) return;
  aborted = false;
  room.busy = true;
  if (typeof concise === 'boolean') room.concise = concise;
  if (mode) room.mode = mode;
  const order = (participants && participants.length ? participants : ['gemini', 'claude', 'codex']).filter(id => AGENTS[id]);
  broadcast('status', { busy: true, mode: room.mode, concise: room.concise, topic: room.topic });

  try {
    if (action === 'start') {
      room.topic = text.trim();
      addMessage({ sender: 'user', name: 'Кирилл', role: 'Гейм-директор', text: room.topic });

      if (room.mode === 'council') {
        addMessage({ sender: 'system', name: 'Система', text: 'Раунд 1 — независимые позиции (все одновременно)' });
        await Promise.all(order.map(id => streamAgent(id, buildPrompt(id, 'r1'), 1)));
        if (!aborted && order.length >= 2) {
          addMessage({ sender: 'system', name: 'Система', text: 'Раунд 2 — живая критика и поиск рисков' });
          await Promise.all(order.map(id => streamAgent(id, buildPrompt(id, 'critique'), 2)));
        }
      } else {
        addMessage({ sender: 'system', name: 'Система', text: 'Живой круг — отвечают по очереди, реагируя друг на друга' });
        for (const id of order) {
          if (aborted) break;
          await streamAgent(id, buildPrompt(id, 'reply'), 1);
        }
      }
    } else if (action === 'reply') {
      if (text && text.trim()) {
        if (!room.topic) room.topic = text.trim();
        addMessage({ sender: 'user', name: 'Кирилл', role: 'Гейм-директор', text: text.trim() });
      }
      // Detect @mentions if user addressed specific agent(s)
      const mentioned = order.filter(id => {
        const t = (text || '').toLowerCase();
        if (id === 'gemini') return /@?gemini|джемини|гемини/.test(t);
        if (id === 'claude') return /@?claude|клод/.test(t);
        if (id === 'codex') return /@?codex|кодекс|гпт|gpt/.test(t);
        return false;
      });
      const targets = mentioned.length ? mentioned : order;
      if (room.mode === 'council') {
        await Promise.all(targets.map(id => streamAgent(id, buildPrompt(id, 'reply'), 0)));
      } else {
        for (const id of targets) {
          if (aborted) break;
          await streamAgent(id, buildPrompt(id, 'reply'), 0);
        }
      }
    } else if (action === 'debate') {
      addMessage({ sender: 'system', name: 'Система', text: 'Дополнительный раунд спора' });
      if (room.mode === 'council') {
        await Promise.all(order.map(id => streamAgent(id, buildPrompt(id, 'critique'), 0)));
      } else {
        for (const id of order) {
          if (aborted) break;
          await streamAgent(id, buildPrompt(id, 'critique'), 0);
        }
      }
    }
  } finally {
    room.busy = false;
    broadcast('status', { busy: false });
  }
}

function saveProtocol() {
  const dir = path.join(ROOT, 'docs', 'council');
  fs.mkdirSync(dir, { recursive: true });
  const existing = fs.readdirSync(dir).filter(f => /^\d{3}-.*\.md$/.test(f)).sort();
  const nextNum = String((existing.length ? Number(existing[existing.length - 1].slice(0, 3)) : 0) + 1).padStart(3, '0');
  const slug = (room.topic || 'session').toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '-').replace(/^-|-$/g, '').slice(0, 36) || 'session';
  const safeSlug = slug.replace(/[а-яё]/gi, ch => {
    const map = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya' };
    return map[ch.toLowerCase()] ?? '';
  }) || 'session';
  const file = path.join(dir, `${nextNum}-${safeSlug}.md`);
  const md = [
    `# Совет #${nextNum} — ${room.topic || 'Обсуждение'}`,
    '',
    `**Дата:** ${new Date().toISOString().slice(0, 10)}`,
    '',
    ...room.messages.map(m => {
      if (m.sender === 'system') return `---\n*${m.text}*\n`;
      return `### ${m.name}${m.role ? ` (${m.role})` : ''} · ${m.ts}\n${m.text.trim()}\n`;
    }),
  ].join('\n');
  fs.writeFileSync(file, md, 'utf8');
  return path.relative(ROOT, file);
}

const HTML = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Зал Совета трёх — ISLEBORN</title>
<style>
  :root {
    --bg: #0f1115; --panel: #161a22; --card: #1c212c; --line: #2a3140;
    --ink: #eef2f7; --muted: #94a3b8; --gold: #e8b86d;
    --gemini: #60a5fa; --claude: #f59e0b; --codex: #34d399; --user: #c084fc;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--ink); font: 15px/1.55 -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif; height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
  header { display: flex; align-items: center; justify-content: space-between; gap: 14px; padding: 12px 20px; background: var(--panel); border-bottom: 1px solid var(--line); flex-wrap: wrap; }
  .brand { display: flex; align-items: center; gap: 12px; }
  .brand h1 { margin: 0; font-size: 16px; font-weight: 700; letter-spacing: 0.01em; }
  .brand span { font-size: 12px; color: var(--muted); }
  .live-dot { width: 9px; height: 9px; border-radius: 50%; background: #34d399; box-shadow: 0 0 10px #34d399; }
  .live-dot.busy { background: #f59e0b; box-shadow: 0 0 12px #f59e0b; animation: pulse 1s infinite; }
  @keyframes pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.45;transform:scale(.85)} }
  .controls { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .pill { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 999px; border: 1px solid var(--line); background: var(--card); color: var(--ink); font-size: 12.5px; cursor: pointer; user-select: none; }
  .pill input { accent-color: var(--gold); margin: 0; }
  .pill.g { border-color: rgba(96,165,250,.4); }
  .pill.c { border-color: rgba(245,158,11,.4); }
  .pill.x { border-color: rgba(52,211,153,.4); }
  .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
  button.btn { padding: 6px 12px; border-radius: 8px; border: 1px solid var(--line); background: var(--card); color: var(--ink); font-size: 12.5px; font-weight: 600; cursor: pointer; transition: .15s; }
  button.btn:hover:not(:disabled) { border-color: var(--gold); background: #232938; }
  button.btn:disabled { opacity: .45; cursor: default; }
  button.btn.primary { background: linear-gradient(135deg, #d99b43, #b97a26); border-color: #e8b86d; color: #111; }
  button.btn.danger { border-color: rgba(248,113,113,.5); color: #fca5a5; }
  .presets { display: flex; align-items: center; gap: 8px; padding: 8px 20px; background: #131720; border-bottom: 1px solid var(--line); overflow-x: auto; }
  .presets-lbl { font-size: 11.5px; color: var(--muted); white-space: nowrap; text-transform: uppercase; letter-spacing: .05em; }
  .preset { white-space: nowrap; padding: 5px 11px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: #cbd5e1; font-size: 12.5px; cursor: pointer; }
  .preset:hover { border-color: var(--gold); color: #fff; background: rgba(232,184,109,.1); }
  main { flex: 1; overflow-y: auto; padding: 18px 20px 24px; display: flex; flex-direction: column; gap: 14px; max-width: 1160px; width: 100%; margin: 0 auto; }
  .empty { margin: auto; text-align: center; max-width: 560px; color: var(--muted); }
  .empty h2 { color: var(--ink); margin: 0 0 8px; font-size: 20px; }
  .sys-sep { display: flex; align-items: center; gap: 12px; color: var(--muted); font-size: 12px; text-transform: uppercase; letter-spacing: .06em; margin: 4px 0; }
  .sys-sep::before, .sys-sep::after { content: ""; flex: 1; height: 1px; background: var(--line); }
  .msg-row { display: flex; flex-direction: column; gap: 6px; padding: 14px 16px; border-radius: 14px; border: 1px solid var(--line); background: var(--card); transition: border-color .2s; }
  .msg-row.gemini { border-left: 4px solid var(--gemini); background: linear-gradient(180deg, rgba(96,165,250,.07), var(--card) 55%); }
  .msg-row.claude { border-left: 4px solid var(--claude); background: linear-gradient(180deg, rgba(245,158,11,.07), var(--card) 55%); }
  .msg-row.codex  { border-left: 4px solid var(--codex);  background: linear-gradient(180deg, rgba(52,211,153,.07), var(--card) 55%); }
  .msg-row.user   { border-left: 4px solid var(--user);   background: rgba(192,132,252,.10); align-self: flex-end; max-width: 82%; }
  .msg-hd { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .msg-name { font-weight: 700; font-size: 14px; }
  .msg-row.gemini .msg-name { color: var(--gemini); }
  .msg-row.claude .msg-name { color: var(--claude); }
  .msg-row.codex  .msg-name { color: var(--codex); }
  .msg-row.user   .msg-name { color: var(--user); }
  .msg-role { font-size: 12px; color: var(--muted); }
  .msg-badge { font-size: 11px; padding: 2px 7px; border-radius: 999px; background: rgba(255,255,255,.06); color: #cbd5e1; }
  .msg-act { font-size: 12px; color: var(--gold); margin-left: auto; display: inline-flex; align-items: center; gap: 6px; }
  .msg-ts { font-size: 11px; color: #64748b; }
  .msg-body { white-space: pre-wrap; word-wrap: break-word; font-size: 14.5px; line-height: 1.58; color: #e2e8f0; }
  .cursor { display: inline-block; width: 7px; height: 15px; background: var(--gold); vertical-align: -2px; margin-left: 2px; animation: blink .8s infinite; }
  @keyframes blink { 0%,49%{opacity:1} 50%,100%{opacity:0} }
  footer { background: var(--panel); border-top: 1px solid var(--line); padding: 12px 20px; }
  .composer { max-width: 1160px; margin: 0 auto; display: flex; gap: 10px; align-items: flex-end; }
  textarea { flex: 1; resize: none; min-height: 44px; max-height: 130px; padding: 10px 14px; border-radius: 10px; border: 1px solid var(--line); background: var(--bg); color: var(--ink); font: inherit; outline: none; }
  textarea:focus { border-color: var(--gold); }
  .mode-sel { padding: 6px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--card); color: var(--ink); font-size: 12.5px; }
  .toast { position: fixed; top: 64px; right: 20px; padding: 9px 14px; border-radius: 10px; background: #1e293b; border: 1px solid var(--gold); color: #fff; font-size: 13px; display: none; z-index: 99; }
</style>
</head>
<body>
<header>
  <div class="brand">
    <div id="liveDot" class="live-dot"></div>
    <div>
      <h1>Зал Совета трёх · ISLEBORN</h1>
      <span>Живой диалог в реальном времени · только чтение кода</span>
    </div>
  </div>
  <div class="controls">
    <label class="pill g"><input type="checkbox" id="pGemini" checked><i class="dot" style="background:var(--gemini)"></i>Gemini</label>
    <label class="pill c"><input type="checkbox" id="pClaude" checked><i class="dot" style="background:var(--claude)"></i>Claude</label>
    <label class="pill x"><input type="checkbox" id="pCodex" checked><i class="dot" style="background:var(--codex)"></i>Codex</label>
    <select id="modeSel" class="mode-sel" title="Режим разговора">
      <option value="council">Совет (2 раунда · параллельно)</option>
      <option value="roundtable">Живой круг (по очереди)</option>
    </select>
    <label class="pill" title="Анти-оверсинкинг: короткие реплики"><input type="checkbox" id="conciseChk" checked>Коротко</label>
    <button id="debateBtn" class="btn">Ещё раунд спора</button>
    <button id="stopBtn" class="btn danger" disabled>Стоп</button>
    <button id="saveBtn" class="btn">Сохранить в docs/council</button>
    <button id="clearBtn" class="btn">Очистить</button>
  </div>
</header>

<div class="presets">
  <span class="presets-lbl">Готовые темы:</span>
  <button class="preset" data-p="Тест комнаты: представьтесь в 2 строчки и поспорьте, с какой одной боли Кирилла нам начать прямо сегодня — со спешки/непонятности (Q1–Q2) или с графики (Q3)?">⚡ Быстрый тест (с чего начать)</button>
  <button class="preset" data-p="Q1 + Q2 («Не успеваю кликать + не понимаю что к чему»): как радикально упростить контроль времени и сократить кашу из На уме, Вестей, Моего дела, Слов и 6 видов пинов до 3 ясных сущностей?">🎯 Совет #1 · Q1+Q2 Понятность и время</button>
  <button class="preset" data-p="Q3 («Графика всё равно техно-демо»): какой реалистичный путь даст самый сильный визуальный скачок до Steam-качества — стилизованный процедурный 3D, переход на .glb-модели зданий/деревьев или гибрид?">🎨 Совет #2 · Q3 Визуальный скачок 3D</button>
  <button class="preset" data-p="Q4 (Мидгейм 4–20 лет): как уйти от цикла «жму До следующей сцены» к непрерывной хозяйственной игре на карте без поломки души «Ста зим»?">🌾 Совет #3 · Q4 Мидгейм</button>
</div>

<main id="feed">
  <div class="empty" id="emptyState">
    <h2>Комната готова к живому обсуждению</h2>
    <p>Нажми любую готовую тему сверху или напиши свой вопрос внизу — Gemini, Claude и Codex начнут спорить в реальном времени прямо здесь, читая реальный код «Ста зим».<br><br>В любой момент можно вклиниться в разговор, обратиться к одному из них (@Claude, @Codex, @Gemini) или нажать «Стоп».</p>
  </div>
</main>

<footer>
  <div class="composer">
    <textarea id="input" rows="2" placeholder="Задай тему Совета или вклинься в разговор… (Enter — отправить, Shift+Enter — перенос)"></textarea>
    <button id="sendBtn" class="btn primary">Запустить / Ответить</button>
  </div>
</footer>
<div id="toast" class="toast"></div>

<script>
const feed = document.getElementById('feed');
const emptyState = document.getElementById('emptyState');
const input = document.getElementById('input');
const sendBtn = document.getElementById('sendBtn');
const stopBtn = document.getElementById('stopBtn');
const debateBtn = document.getElementById('debateBtn');
const saveBtn = document.getElementById('saveBtn');
const clearBtn = document.getElementById('clearBtn');
const modeSel = document.getElementById('modeSel');
const conciseChk = document.getElementById('conciseChk');
const liveDot = document.getElementById('liveDot');
const toast = document.getElementById('toast');

let messages = new Map();
let hasStarted = false;
let isBusy = false;

function showToast(t) {
  toast.textContent = t; toast.style.display = 'block';
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.style.display = 'none', 3200);
}

function getParticipants() {
  const out = [];
  if (document.getElementById('pGemini').checked) out.push('gemini');
  if (document.getElementById('pClaude').checked) out.push('claude');
  if (document.getElementById('pCodex').checked) out.push('codex');
  return out;
}

function setBusy(b) {
  isBusy = b;
  liveDot.classList.toggle('busy', b);
  stopBtn.disabled = !b;
  sendBtn.disabled = b;
  debateBtn.disabled = b || !hasStarted;
}

function scrollBottom() {
  const near = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 140;
  if (near) feed.scrollTop = feed.scrollHeight;
}

function renderMessage(m) {
  if (emptyState) emptyState.style.display = 'none';
  hasStarted = true;
  if (m.sender === 'system') {
    const div = document.createElement('div');
    div.className = 'sys-sep';
    div.id = m.id;
    div.textContent = m.text;
    feed.appendChild(div);
    messages.set(m.id, { m, el: div });
    scrollBottom();
    return;
  }
  const el = document.createElement('div');
  el.className = 'msg-row ' + m.sender;
  el.id = m.id;
  el.innerHTML =
    '<div class="msg-hd">' +
      '<span class="msg-name"></span>' +
      '<span class="msg-role"></span>' +
      (m.round ? '<span class="msg-badge">Раунд ' + m.round + '</span>' : '') +
      '<span class="msg-act"></span>' +
      '<span class="msg-ts"></span>' +
    '</div>' +
    '<div class="msg-body"></div>';
  el.querySelector('.msg-name').textContent = m.name;
  el.querySelector('.msg-role').textContent = m.role || '';
  el.querySelector('.msg-ts').textContent = m.ts || '';
  feed.appendChild(el);
  messages.set(m.id, { m, el });
  paintMessage(m.id);
  scrollBottom();
}

function paintMessage(id) {
  const entry = messages.get(id);
  if (!entry || entry.m.sender === 'system') return;
  const { m, el } = entry;
  const body = el.querySelector('.msg-body');
  const act = el.querySelector('.msg-act');
  act.textContent = m.activity || '';
  body.textContent = m.text || (m.status === 'thinking' ? '' : '');
  if (m.status === 'streaming' || m.status === 'thinking') {
    const cur = document.createElement('span');
    cur.className = 'cursor';
    body.appendChild(cur);
  }
  scrollBottom();
}

// Connect SSE
const es = new EventSource('/events');
es.addEventListener('init', e => {
  const st = JSON.parse(e.data);
  feed.innerHTML = '';
  messages.clear();
  if (!st.messages.length) {
    feed.appendChild(emptyState);
    emptyState.style.display = 'block';
    hasStarted = false;
  } else {
    st.messages.forEach(renderMessage);
  }
  modeSel.value = st.mode || 'council';
  conciseChk.checked = st.concise !== false;
  setBusy(!!st.busy);
});
es.addEventListener('message', e => renderMessage(JSON.parse(e.data)));
es.addEventListener('delta', e => {
  const { id, delta } = JSON.parse(e.data);
  const entry = messages.get(id);
  if (!entry) return;
  entry.m.text += delta;
  paintMessage(id);
});
es.addEventListener('patch', e => {
  const p = JSON.parse(e.data);
  const entry = messages.get(p.id);
  if (!entry) return;
  Object.assign(entry.m, p);
  paintMessage(p.id);
});
es.addEventListener('status', e => setBusy(!!JSON.parse(e.data).busy));

async function post(url, body = {}) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}

async function sendText(customText) {
  const text = (customText ?? input.value).trim();
  if (!text || isBusy) return;
  const participants = getParticipants();
  if (!participants.length) { showToast('Выбери хотя бы одну модель'); return; }
  if (customText == null) input.value = '';
  const action = hasStarted ? 'reply' : 'start';
  await post('/api/run', { action, text, participants, mode: modeSel.value, concise: conciseChk.checked });
}

sendBtn.onclick = () => sendText();
input.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendText(); }
});
document.querySelectorAll('.preset').forEach(b => b.onclick = () => {
  if (isBusy) return;
  sendText(b.dataset.p);
});
debateBtn.onclick = () => post('/api/run', { action: 'debate', participants: getParticipants(), mode: modeSel.value, concise: conciseChk.checked });
stopBtn.onclick = () => post('/api/stop');
clearBtn.onclick = async () => { await post('/api/clear'); showToast('Комната очищена'); };
saveBtn.onclick = async () => {
  const r = await post('/api/save');
  showToast(r.file ? 'Сохранено: ' + r.file : 'Нечего сохранять');
};
</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
  if (req.method === 'GET' && url.pathname === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(HTML);
  }
  if (req.method === 'GET' && url.pathname === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    clients.add(res);
    res.write(`event: init\ndata: ${JSON.stringify(room)}\n\n`);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.method === 'POST') {
    let body = '';
    req.on('data', d => { body += d; });
    req.on('end', () => {
      let data = {};
      try { data = body ? JSON.parse(body) : {}; } catch {}
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      if (url.pathname === '/api/run') {
        runOrchestration(data);
        return res.end(JSON.stringify({ ok: true }));
      }
      if (url.pathname === '/api/stop') {
        killAll();
        return res.end(JSON.stringify({ ok: true }));
      }
      if (url.pathname === '/api/clear') {
        killAll();
        room = { id: Date.now(), topic: '', mode: room.mode, concise: room.concise, busy: false, messages: [] };
        broadcast('init', room);
        return res.end(JSON.stringify({ ok: true }));
      }
      if (url.pathname === '/api/save') {
        if (!room.messages.length) return res.end(JSON.stringify({ ok: false }));
        const file = saveProtocol();
        return res.end(JSON.stringify({ ok: true, file }));
      }
      res.end(JSON.stringify({ ok: false }));
    });
    return;
  }
  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Зал Совета трёх запущен: http://127.0.0.1:${PORT}`);
  console.log(`  Gemini : ${AGENTS.gemini.bin}`);
  console.log(`  Claude : ${AGENTS.claude.bin}`);
  console.log(`  Codex  : ${AGENTS.codex.bin}`);
});
