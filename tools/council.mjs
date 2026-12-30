#!/usr/bin/env node
/**
 * tools/council.mjs — «Совет трёх» (Gemini / Antigravity + Claude + Codex)
 *
 * Строго read-only, строго 2 коротких раунда (без оверсинкинга мелочей):
 *   Раунд 1 (r1): Claude и Codex параллельно читают реальный код проекта и дают независимую позицию (≤ 12 строк).
 *   Раунд 2 (r2): каждый видит позиции двух других (включая Gemini) и называет 1 главный риск (≤ 5 строк).
 *
 * Примеры:
 *   node tools/council.mjs r1 --id 001 --slug time-clarity --topic "Как убрать спешку и кашу HUD?" --context "Боли Q1, Q2..."
 *   node tools/council.mjs r2 --state docs/council/001-time-clarity.json --gemini-r1-file /tmp/g1.txt --gemini-r2-file /tmp/g2.txt
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOME = os.homedir();

function findBin(name) {
  const candidates = [
    path.join(HOME, '.local', 'bin', name),
    path.join(HOME, '.local', 'share', 'sovereign-tools', 'node-v22.23.3-darwin-arm64', 'bin', name),
    `/opt/homebrew/bin/${name}`,
    `/usr/local/bin/${name}`,
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return name;
}

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq !== -1) out[a.slice(2, eq)] = a.slice(eq + 1);
      else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) out[a.slice(2)] = argv[++i];
      else out[a.slice(2)] = true;
    } else out._.push(a);
  }
  return out;
}

function runProc(bin, args, { cwd = ROOT, timeoutMs = 180000 } = {}) {
  return new Promise(resolve => {
    const child = spawn(bin, args, { cwd, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGTERM'); }, timeoutMs);
    child.stdout.on('data', d => { stdout += d.toString('utf8'); });
    child.stderr.on('data', d => { stderr += d.toString('utf8'); });
    child.on('close', code => {
      clearTimeout(timer);
      resolve({ code, stdout: stdout.trim(), stderr: stderr.trim(), timedOut });
    });
    child.on('error', err => {
      clearTimeout(timer);
      resolve({ code: -1, stdout: '', stderr: String(err), timedOut: false });
    });
  });
}

async function askClaude(prompt, model) {
  const bin = findBin('claude');
  const args = ['-p', prompt, '--output-format', 'text', '--tools', 'Read,Grep,Glob', '--permission-mode', 'plan'];
  if (model) args.push('--model', model);
  const res = await runProc(bin, args);
  if (res.code !== 0 || /Not logged in|Please run \/login/i.test(res.stdout + res.stderr)) {
    return { ok: false, error: (res.stdout || res.stderr || `exit ${res.code}`).slice(0, 400), text: '' };
  }
  return { ok: true, text: res.stdout };
}

async function askCodex(prompt, model) {
  const bin = findBin('codex');
  const outFile = path.join(os.tmpdir(), `council-codex-${Date.now()}-${Math.random().toString(36).slice(2)}.txt`);
  const args = ['exec', '--sandbox', 'read-only', '-o', outFile];
  if (model) args.push('-m', model);
  args.push(prompt);
  const res = await runProc(bin, args);
  let text = '';
  if (fs.existsSync(outFile)) {
    text = fs.readFileSync(outFile, 'utf8').trim();
    try { fs.unlinkSync(outFile); } catch {}
  }
  if (!text && res.stdout) text = res.stdout;
  if (res.code !== 0 && !text) {
    return { ok: false, error: (res.stderr || res.stdout || `exit ${res.code}`).slice(0, 400), text: '' };
  }
  return { ok: true, text };
}

function readOptText(args, key) {
  if (args[`${key}-file`]) return fs.readFileSync(args[`${key}-file`], 'utf8').trim();
  return args[key] || '';
}

function renderMarkdown(st) {
  const fmt = (name, r) => r ? (r.ok ? r.text : `> ⚠️ Ошибка вызова ${name}: ${r.error}`) : '_ещё не получено_';
  return [
    `# Совет #${st.id} — ${st.topic}`,
    '',
    `**Дата:** ${st.date}  `,
    `**Статус:** ${st.decision ? 'РЕШЕНО' : 'ОЖИДАЕТ РЕШЕНИЯ АВТОРА'}`,
    '',
    st.context ? `## Контекст\n${st.context}\n` : '',
    '## Раунд 1 — Независимые позиции (≤ 12 строк)',
    '',
    '### Gemini (Гейм-директор / UI и 3D)',
    st.r1.gemini || '_ждёт сводки_',
    '',
    '### Claude (Драматургия / UX / системы героя)',
    fmt('Claude', st.r1.claude),
    '',
    '### Codex / GPT (Архитектура / движок / экономика)',
    fmt('Codex', st.r1.codex),
    '',
    '## Раунд 2 — Критика (1 главный риск чужих вариантов, ≤ 5 строк)',
    '',
    '### Gemini',
    st.r2.gemini || '_ждёт Раунда 2_',
    '',
    '### Claude',
    fmt('Claude', st.r2.claude),
    '',
    '### Codex / GPT',
    fmt('Codex', st.r2.codex),
    '',
    '## Решение автора',
    st.decision || '_Пока не выбрано._',
    '',
  ].join('\n');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0];

  if (cmd === 'check') {
    const [c, g] = await Promise.all([
      askClaude('Ответь одним словом: ГОТОВ', args.claudeModel),
      askCodex('Ответь одним словом: ГОТОВ', args.codexModel),
    ]);
    console.log(JSON.stringify({ claude: c, codex: g }, null, 2));
    process.exit(c.ok && g.ok ? 0 : 1);
  }

  if (cmd === 'r1') {
    const id = String(args.id || '001').padStart(3, '0');
    const slug = String(args.slug || 'topic').replace(/[^a-z0-9-]+/gi, '-').toLowerCase();
    const topic = args.topic || '';
    const context = readOptText(args, 'context');
    if (!topic) { console.error('Need --topic "..."'); process.exit(2); }

    const dir = path.join(ROOT, 'docs', 'council');
    fs.mkdirSync(dir, { recursive: true });
    const base = path.join(dir, `${id}-${slug}`);

    const r1Prompt = (role) => [
      `Ты участвуешь в «Совете трёх» проекта ISLEBORN («Сто зим»). Твоя роль: ${role}.`,
      `Ты можешь быстро прочитать нужные файлы проекта (только чтение, ничего не меняй!).`,
      `Тема развилки: ${topic}`,
      context ? `Контекст:\n${context}` : '',
      '',
      'ЖЁСТКИЕ ПРАВИЛА ПРОТИВ ОВЕРСИНКИНГА:',
      '- Отвечай по-русски, максимум 12 коротких строк (никакой воды и вступлений).',
      '- Формат ответа ровно 3 пункта:',
      '  1) Предложение: что именно делаем (конкретно, с опорой на реальный код проекта).',
      '  2) Почему это даст максимальный эффект игроку (а не косметику).',
      '  3) Главная цена / ограничение этого варианта.',
    ].filter(Boolean).join('\n');

    console.error(`[council] Round 1 running in parallel: Claude + Codex...`);
    const [claude, codex] = await Promise.all([
      askClaude(r1Prompt('Драматургия, UX игрока, сценарии и темп'), args.claudeModel),
      askCodex(r1Prompt('Архитектура движка, экономика, техническая реализуемость'), args.codexModel),
    ]);

    const state = {
      id, slug, topic, context,
      date: new Date().toISOString().slice(0, 10),
      r1: { gemini: readOptText(args, 'gemini-r1'), claude, codex },
      r2: { gemini: '', claude: null, codex: null },
      decision: '',
    };
    fs.writeFileSync(`${base}.json`, JSON.stringify(state, null, 2));
    fs.writeFileSync(`${base}.md`, renderMarkdown(state));
    console.log(JSON.stringify({ stateFile: `${base}.json`, mdFile: `${base}.md`, claudeOk: claude.ok, codexOk: codex.ok }, null, 2));
    return;
  }

  if (cmd === 'r2') {
    const stateFile = path.resolve(ROOT, args.state || '');
    if (!fs.existsSync(stateFile)) { console.error('State file not found:', stateFile); process.exit(2); }
    const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    const g1 = readOptText(args, 'gemini-r1');
    if (g1) state.r1.gemini = g1;
    const g2 = readOptText(args, 'gemini-r2');
    if (g2) state.r2.gemini = g2;

    const summary = [
      `Тема: ${state.topic}`,
      `\n[Позиция Gemini]:\n${state.r1.gemini || '(нет)'}`,
      `\n[Позиция Claude]:\n${state.r1.claude?.text || '(нет)'}`,
      `\n[Позиция Codex]:\n${state.r1.codex?.text || '(нет)'}`,
    ].join('\n');

    const r2Prompt = (me, others) => [
      `Раунд 2 «Совета трёх» проекта ISLEBORN. Ты — ${me}.`,
      'Ниже независимые позиции всех трёх участников из Раунда 1:',
      summary,
      '',
      `ЖЁСТКИЕ ПРАВИЛА (максимум 5 коротких строк, по-русски, без любезностей):`,
      `- Назови ОДИН главный практический риск или слепое пятно в предложениях ${others}.`,
      `- Скажи, с какой частью чужой идеи стоит объединиться, чтобы получить лучший итог.`,
    ].join('\n');

    console.error(`[council] Round 2 running in parallel: Claude + Codex...`);
    const [claude, codex] = await Promise.all([
      askClaude(r2Prompt('Claude', 'Gemini и Codex'), args.claudeModel),
      askCodex(r2Prompt('Codex', 'Gemini и Claude'), args.codexModel),
    ]);
    state.r2.claude = claude;
    state.r2.codex = codex;

    const mdFile = stateFile.replace(/\.json$/, '.md');
    fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
    fs.writeFileSync(mdFile, renderMarkdown(state));
    console.log(JSON.stringify({ mdFile, claudeOk: claude.ok, codexOk: codex.ok }, null, 2));
    return;
  }

  console.error('Usage: node tools/council.mjs <check|r1|r2> [options]');
  process.exit(2);
}

main().catch(err => { console.error(err); process.exit(1); });
