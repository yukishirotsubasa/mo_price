// 用法：node .claude/skills/ui-translation/lookup.mjs <英文 key 或中文詞>... | --audit
import { existsSync, readFileSync } from 'node:fs';

const dir = new URL('../../../translations/', import.meta.url);
const REMOTE = ['lang_zh-tw.json', 'lang_names_zh-tw.json'];
const LOCAL = ['ui_translations_zh-tw.json', 'ui_translations_zh.json'];
const LIMIT = 12;

const read = (file) => JSON.parse(readFileSync(new URL(file, dir), 'utf8').replace(/^﻿/, ''));
const norm = (s) => s.toLowerCase().replace(/[\s_-]+/g, ' ').trim().replace(/s$/, '');

const missing = REMOTE.filter((file) => !existsSync(new URL(file, dir)));
if (missing.length) {
  console.error(`缺少遠端翻譯快照：${missing.join(', ')}`);
  process.exit(1);
}

// 順序與 runtime 的攤平順序一致，同名 key 後者覆蓋前者
const remote = REMOTE.flatMap((file) =>
  Object.entries(read(file)).flatMap(([group, chunk]) =>
    Object.entries(chunk).map(([key, value]) => ({ key, value, from: `${file}:${group}` })),
  ),
);
const local = LOCAL.flatMap((file) => Object.entries(read(file)).map(([key, value]) => ({ key, value, from: file })));
const all = [...remote, ...local];

const print = (title, hits) => {
  if (!hits.length) return;
  console.log(`  ${title}（${hits.length}）`);
  for (const h of hits.slice(0, LIMIT)) console.log(`    ${JSON.stringify(h.key)} = ${JSON.stringify(h.value)}  [${h.from}]`);
};

function lookup(term) {
  console.log(`\n## ${term}`);
  if (/\p{Script=Han}/u.test(term)) {
    const same = all.filter((e) => e.value === term);
    const partial = all.filter((e) => e.value !== term && String(e.value).includes(term));
    print('譯文相同', same);
    print('譯文包含', partial.sort((a, b) => a.value.length - b.value.length));
    if (!same.length && !partial.length) console.log('  無');
    return;
  }
  const n = norm(term);
  const exact = all.filter((e) => e.key === term);
  const variant = all.filter((e) => e.key !== term && norm(e.key) === n);
  const partial = all.filter((e) => norm(e.key) !== n && norm(e.key).includes(n));
  print('完全相同', exact);
  print('大小寫／單複數／分隔符差異', variant);
  print('key 包含', partial.sort((a, b) => a.key.length - b.key.length));
  if (!exact.length && !variant.length && !partial.length) console.log('  無');
}

function audit() {
  const remoteMap = new Map(remote.map((e) => [e.key, e]));
  const dead = local.filter((e) => remoteMap.has(e.key));
  console.log(`遠端已有、本地永遠不會生效：${dead.length}`);
  for (const e of dead) console.log(`  ${JSON.stringify(e.key)} 本地=${e.value} 遠端=${remoteMap.get(e.key).value}  [${e.from}]`);

  const [tw, cn] = LOCAL.map((file) => new Set(Object.keys(read(file))));
  const onlyTw = [...tw].filter((k) => !cn.has(k));
  const onlyCn = [...cn].filter((k) => !tw.has(k));
  console.log(`只在 zh-tw：${onlyTw.length}`, onlyTw);
  console.log(`只在 zh：${onlyCn.length}`, onlyCn);
}

const args = process.argv.slice(2);
if (args[0] === '--audit') audit();
else if (args.length) args.forEach(lookup);
else console.error('請給要查的詞，或 --audit');
