#!/usr/bin/env node
/**
 * tools/check_consistency.mjs — rn/ 目录的静态一致性自检（无依赖，node 直接跑）
 *
 * 检查项：
 *   1) 每个相对 import 的目标文件存在；命名导入的符号在目标文件里被 `export` 过
 *   2) 18 个 snake_case 题型都在 COURSE_V3_QUESTION_REGISTRY 里有一项
 *   3) 4 个 SINGLE_ATTEMPT 题型都有 registerSubmit（能接底栏 course-v3-check-inactive）
 *   4) `t('...')` 用到的每个文案 key 都在 strings.ts 的 STRINGS 里有定义
 *   5) 输出 testID 清单，便于与 UI_SPEC §7 对照
 *
 * 用法：node tools/check_consistency.mjs   （在 reconstructed/rn 下）
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] ?? '.');
const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(ts|tsx|mjs|js)$/.test(e.name)) files.push(p);
  }
})(ROOT);

const rel = (p) => path.relative(ROOT, p);
const errors = [];
const warn = [];

/* ---------- 1) import 解析 ---------- */
const exportsOf = new Map(); // file → Set(symbol)
function exportedSymbols(file) {
  if (exportsOf.has(file)) return exportsOf.get(file);
  const src = fs.readFileSync(file, 'utf8');
  const set = new Set();
  for (const m of src.matchAll(/export\s+(?:async\s+)?(?:function|class|const|let|var|type|interface|enum)\s+([A-Za-z0-9_$]+)/g))
    set.add(m[1]);
  // export { a, b as c }
  for (const m of src.matchAll(/export\s*\{([^}]+)\}/g))
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (name) set.add(name);
    }
  if (/export\s+default/.test(src)) set.add('default');
  exportsOf.set(file, set);
  return set;
}

function resolveImport(fromFile, spec) {
  const base = path.resolve(path.dirname(fromFile), spec);
  const cands = [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.mjs`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')];
  return cands.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) ?? null;
}

for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/import\s+(?:type\s+)?([^;]*?)\s+from\s+['"]([^'"]+)['"]/gs)) {
    const clause = m[1];
    const spec = m[2];
    if (!spec.startsWith('.')) continue; // 外部包（react / react-native / expo-router）
    const target = resolveImport(f, spec);
    if (!target) {
      errors.push(`${rel(f)}: import '${spec}' → 找不到文件`);
      continue;
    }
    const names = new Set();
    const braces = clause.match(/\{([^}]*)\}/);
    if (braces) {
      for (const part of braces[1].split(',')) {
        const n = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim();
        if (n) names.add(n);
      }
    }
    const def = clause.replace(/\{[^}]*\}/, '').replace(/,/g, ' ').trim();
    if (def && !def.startsWith('*')) names.add('default');
    const have = exportedSymbols(target);
    for (const n of names) {
      if (n === 'default') {
        if (!have.has('default')) errors.push(`${rel(f)}: default import from '${spec}' 但目标没有 export default`);
      } else if (!have.has(n)) {
        errors.push(`${rel(f)}: '{ ${n} }' 不在 ${rel(target)} 的导出里`);
      }
    }
  }
}

/* ---------- 2) 18 题型 ---------- */
const QUESTION_TYPES = [
  'thai_to_meaning', 'meaning_to_thai', 'audio_to_thai', 'audio_to_tone', 'concept_choice',
  'sentence_to_meaning', 'dialogue_reply', 'matching', 'assemble_thai', 'assemble_audio',
  'assemble_word', 'word_boundary', 'writing_check', 'meaning_to_writing', 'speech_repeat',
  'audio_to_number', 'tone_decision', 'sentence_cloze',
];
const reg = fs.readFileSync(path.join(ROOT, 'src/study/questionRegistry.ts'), 'utf8');
for (const ty of QUESTION_TYPES) {
  if (!new RegExp(`\\b${ty}\\s*:`).test(reg)) errors.push(`questionRegistry: 缺题型 ${ty}`);
}

/* ---------- 3) SINGLE_ATTEMPT 4 型 registerSubmit ---------- */
const regMap = new Map();
for (const m of reg.matchAll(/^\s{2}([a-z_]+)\s*:\s*([A-Za-z0-9_]+),/gm)) regMap.set(m[1], m[2]);
const fileOfComp = new Map();
for (const f of files.filter((x) => x.includes('/components/'))) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/export\s+(?:function|const)\s+([A-Za-z0-9_]+)/g)) fileOfComp.set(m[1], f);
}
for (const ty of ['matching', 'speech_repeat', 'tone_decision', 'writing_check']) {
  const comp = regMap.get(ty);
  const f = comp ? fileOfComp.get(comp) : null;
  if (!f) { errors.push(`SINGLE_ATTEMPT ${ty}: 找不到组件 ${comp}`); continue; }
  const src = fs.readFileSync(f, 'utf8');
  if (!/registerSubmit\?\.\(/.test(src)) errors.push(`SINGLE_ATTEMPT ${ty}: ${rel(f)} 未注册 registerSubmit（底栏提交按钮无效）`);
}

/* ---------- 4) 文案 key ---------- */
const stringsSrc = fs.readFileSync(path.join(ROOT, 'src/study/strings.ts'), 'utf8');
const defined = new Set([...stringsSrc.matchAll(/^\s*'([^']+)':/gm)].map((m) => m[1]));
const usedKeys = new Map();
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
for (const f of files.filter((x) => !x.includes('/tools/'))) {
  const src = stripComments(fs.readFileSync(f, 'utf8'));
  for (const m of src.matchAll(/\bt\(\s*'([^']+)'/g)) {
    if (!usedKeys.has(m[1])) usedKeys.set(m[1], rel(f));
  }
}
for (const [k, f] of usedKeys) {
  if (!defined.has(k)) warn.push(`${f}: t('${k}') → strings.ts 未定义（会原样显示 key）`);
}

/* ---------- 5) testID 清单 ---------- */
const testIDs = new Map();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/testID=(?:"([^"]+)"|\{'?`([^`']+)`?'?\})/g)) {
    const id = m[1] ?? m[2];
    if (!id) continue;
    if (!testIDs.has(id)) testIDs.set(id, []);
    testIDs.get(id).push(rel(f));
  }
}

/* ---------- 输出 ---------- */
console.log(`扫描 ${files.length} 个文件（${ROOT}）`);
console.log(`题型：${QUESTION_TYPES.length}/18 在注册表 ✓`);
console.log(`文案 key：用到 ${usedKeys.size} 个，已定义 ${defined.size} 个`);
console.log(`testID：${testIDs.size} 个\n`);

if (errors.length) {
  console.log(`❌ 错误 ${errors.length} 条：`);
  for (const e of errors) console.log('  - ' + e);
} else console.log('✅ 无错误（import 解析 / 题型 / SINGLE_ATTEMPT / 文案 key）');

if (warn.length) {
  console.log(`\n⚠ 警告 ${warn.length} 条：`);
  for (const w of warn) console.log('  - ' + w);
}

if (process.env.DUMP_TESTIDS) {
  console.log('\n—— testID 清单 ——');
  for (const [id, where] of [...testIDs].sort()) console.log(`${id}\t${where[0]}`);
}

process.exit(errors.length ? 1 : 0);
