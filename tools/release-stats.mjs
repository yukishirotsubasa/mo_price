#!/usr/bin/env node
/**
 * release-stats.mjs
 * 讀取 releaseJs/ 內的 release 檔，只輸出聚合統計（大小、行長分佈、構造計數、最大頂層區塊的行範圍）。
 * 絕不印出檔案內容；不得擴充成輸出原文、符號名或片段（見 AGENTS.md [RELEASE_JS_ACCESS]）。
 *
 * 用法：node tools/release-stats.mjs [releaseJs/release_YYYY_MMDD.js]
 * 不帶路徑時，用 config/versions.json 內最新版本對應的檔案。
 *
 * 字串／註解／正則的判斷是啟發式，巢狀深度與頂層區塊數只供概略參考。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function latestReleasePath() {
  const versions = JSON.parse(fs.readFileSync(path.join(root, 'config', 'versions.json'), 'utf8'));
  const latest = Object.keys(versions).map(Number).sort((a, b) => b - a)[0];
  return path.join(root, 'releaseJs', `release_${versions[latest]}.js`);
}

const file = process.argv[2] ? path.resolve(process.argv[2]) : latestReleasePath();
const src = fs.readFileSync(file, 'latin1');
const n = src.length;
const lines = src.split('\n');
const lens = lines.map((l) => l.length);
const sorted = [...lens].sort((a, b) => a - b);
const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];

console.log(`file: ${path.relative(root, file)}`);
console.log('== size ==');
console.log({ chars: n, lines: lines.length, crlf: (src.match(/\r\n/g) || []).length, nonAsciiChars: [...src].filter((c) => c.charCodeAt(0) > 127).length });

console.log('== line length ==');
console.log({ min: sorted[0], p50: pct(0.5), p90: pct(0.9), p99: pct(0.99), max: sorted[sorted.length - 1] });
for (const [a, b] of [[0, 80], [80, 200], [200, 500], [500, 2000], [2000, 10000], [10000, 1e9]]) {
  let c = 0;
  let ch = 0;
  for (const l of lens) if (l >= a && l < b) { c++; ch += l; }
  console.log(`len ${a}-${b}: lines=${c} chars=${ch} (${((ch / n) * 100).toFixed(1)}%)`);
}
const longest = lens.map((l, i) => [l, i + 1]).sort((a, b) => b[0] - a[0]).slice(0, 10);
console.log('longest lines (len@line):', longest.map((t) => `${t[0]}@${t[1]}`).join(', '));
const nonBlank = lines.filter((l) => l.trim());
console.log('blank lines:', lines.length - nonBlank.length);
console.log('unique non-blank lines:', new Set(nonBlank).size, '/', nonBlank.length);

console.log('== compression (redundancy proxy) ==');
const gz = zlib.gzipSync(Buffer.from(src, 'latin1'), { level: 9 }).length;
console.log({ gzipBytes: gz, ratio: (n / gz).toFixed(2) });

// 掃描：字串／註解／程式碼字元占比、巢狀深度、頂層區塊
let i = 0;
let depth = 0;
let maxDepth = 0;
let line = 1;
let strChars = 0;
let cmtChars = 0;
let codeChars = 0;
let strCount = 0;
let cmtCount = 0;
let lastSig = '';
const closes = [];
const isRegexPrev = (c) => c === '' || '(,=:[!&|?{};+-*%<>~^'.includes(c);
while (i < n) {
  const c = src[i];
  if (c === '\n') { line++; i++; continue; }
  if (c === '/' && src[i + 1] === '/') {
    const s = i;
    while (i < n && src[i] !== '\n') i++;
    cmtChars += i - s; cmtCount++;
    continue;
  }
  if (c === '/' && src[i + 1] === '*') {
    const s = i;
    i += 2;
    while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; }
    i += 2; cmtChars += i - s; cmtCount++;
    continue;
  }
  if (c === '"' || c === "'" || c === '`') {
    const s = i;
    i++;
    while (i < n && src[i] !== c) { if (src[i] === '\\') i++; if (src[i] === '\n') line++; i++; }
    i++; strChars += i - s; strCount++; lastSig = 's';
    continue;
  }
  if (c === '/' && isRegexPrev(lastSig)) {
    const s = i;
    i++;
    let inCls = false;
    while (i < n && src[i] !== '\n' && (src[i] !== '/' || inCls)) {
      if (src[i] === '\\') i++;
      else if (src[i] === '[') inCls = true;
      else if (src[i] === ']') inCls = false;
      i++;
    }
    i++; codeChars += i - s; lastSig = 'r';
    continue;
  }
  if (c === '{' || c === '(' || c === '[') {
    depth++;
    if (depth > maxDepth) maxDepth = depth;
  } else if (c === '}' || c === ')' || c === ']') {
    depth--;
    if (depth === 0) closes.push({ line, pos: i });
  }
  if (!/\s/.test(c)) lastSig = c;
  codeChars++; i++;
}
console.log('== scanner (heuristic) ==');
console.log({
  stringLiterals: strCount,
  stringChars: strChars,
  strPct: `${((strChars / n) * 100).toFixed(1)}%`,
  comments: cmtCount,
  commentChars: cmtChars,
  cmtPct: `${((cmtChars / n) * 100).toFixed(1)}%`,
  codeChars,
  codePct: `${((codeChars / n) * 100).toFixed(1)}%`,
  maxNestingDepth: maxDepth,
  finalDepth: depth,
});

const spans = [];
let prev = { line: 1, pos: 0 };
for (const t of closes) {
  spans.push({ from: prev.line, to: t.line, chars: t.pos - prev.pos });
  prev = t;
}
spans.sort((a, b) => b.chars - a.chars);
console.log('top-level blocks:', spans.length, ' largest 8 (lines from-to, chars):');
for (const s of spans.slice(0, 8)) console.log(`  L${s.from}-L${s.to}  ${s.chars} chars (${((s.chars / n) * 100).toFixed(1)}%)`);

console.log('== keyword / construct counts ==');
const cnt = (re) => (src.match(re) || []).length;
console.log({
  function: cnt(/\bfunction\b/g),
  arrow: cnt(/=>/g),
  class: cnt(/\bclass\b/g),
  varLetConst: cnt(/\b(var|let|const)\b/g),
  return: cnt(/\breturn\b/g),
  if: cnt(/\bif\s*\(/g),
  for: cnt(/\bfor\s*\(/g),
  while: cnt(/\bwhile\s*\(/g),
  switch: cnt(/\bswitch\s*\(/g),
  try: cnt(/\btry\s*\{/g),
  new: cnt(/\bnew\b/g),
  import: cnt(/\bimport\b/g),
  export: cnt(/\bexport\b/g),
  require: cnt(/\brequire\s*\(/g),
  eval: cnt(/\beval\s*\(/g),
  async: cnt(/\basync\b/g),
  await: cnt(/\bawait\b/g),
});

console.log('== token estimate (regex tokenizer) ==');
const words = cnt(/[A-Za-z_$][A-Za-z0-9_$]*/g);
const nums = cnt(/\d+(\.\d+)?/g);
const punct = cnt(/[^\sA-Za-z0-9_$]/g);
console.log({ identifiers: words, numbers: nums, punctuation: punct, longHexRuns: cnt(/\b[0-9a-fA-F]{16,}\b/g) });
console.log({
  approxTokensLow: Math.round(n / 4),
  approxTokensTokenizer: Math.round(words * 1.4 + nums * 1.5 + punct * 0.7),
  approxTokensHigh: Math.round(n / 2.5),
});
const distinct = new Set();
for (const m of src.matchAll(/[A-Za-z_$][A-Za-z0-9_$]*/g)) distinct.add(m[0]);
console.log('distinct identifiers:', distinct.size);
