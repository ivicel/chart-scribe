import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 发布前同步版本号：package.json / package-lock.json / tauri.conf.json /
// Cargo.toml / Cargo.lock。
//
// 用法：
//   npm run version:set 0.2.0      # 本地手动
//   node scripts/set-version.mjs   # CI：从 GITHUB_REF_NAME 读取 tag 名
//
// 注意：Windows 上 git 检出可能是 CRLF，所有匹配都按 CRLF/LF 兼容处理，
// 写回时保留原文件的换行风格。

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const argVersion = (process.argv[2] ?? '').trim();
const envVersion = (process.env.GITHUB_REF_NAME ?? '').trim();
const source = argVersion ? '命令行参数' : 'GITHUB_REF_NAME';
const input = argVersion || envVersion;
const version = input.replace(/^v/i, '');

if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.]+)*$/.test(version)) {
  console.error(`[version] 版本号无效：${JSON.stringify(input)}（来源：${source}）`);
  console.error('[version] 用法：node scripts/set-version.mjs 0.2.0');
  process.exit(1);
}

const plan = [];

function planFile(relativePath, transform) {
  const file = path.join(root, relativePath);
  const original = readFileSync(file, 'utf8');
  const next = transform(original);
  if (next !== original) plan.push({ relativePath, file, content: next });
}

function withEol(text, originalText) {
  const body = text.replace(/\r?\n/g, '\n');
  return originalText.includes('\r\n') ? body.replace(/\n/g, '\r\n') : body;
}

function patchJson(text) {
  const data = JSON.parse(text);
  data.version = version;
  return withEol(`${JSON.stringify(data, null, 2)}\n`, text);
}

planFile('package.json', patchJson);

planFile('package-lock.json', (text) => {
  const data = JSON.parse(text);
  data.version = version;
  if (data.packages?.['']) data.packages[''].version = version;
  return withEol(`${JSON.stringify(data, null, 2)}\n`, text);
});

planFile('src-tauri/tauri.conf.json', patchJson);

// Cargo.toml 里第一个 version 必须属于 [package]
planFile('src-tauri/Cargo.toml', (text) => {
  const pattern = /(^\[package\][\s\S]*?^version\s*=\s*")([^"]*)(")/m;
  if (!pattern.test(text)) {
    throw new Error('[version] 在 src-tauri/Cargo.toml 里没找到 [package] 的 version');
  }
  return text.replace(pattern, `$1${version}$3`);
});

// Cargo.lock 的 [[package]] 段：CRLF 检出时行尾是 \r\n
planFile('src-tauri/Cargo.lock', (text) => {
  const pattern = /(\[\[package\]\]\r?\nname = "chart-scribe"\r?\nversion = ")([^"]*)(")/;
  if (!pattern.test(text)) {
    throw new Error('[version] 在 src-tauri/Cargo.lock 里没找到 chart-scribe 的版本');
  }
  return text.replace(pattern, `$1${version}$3`);
});

if (plan.length === 0) {
  console.log(`[version] 所有文件已经是 ${version}，无需修改`);
  process.exit(0);
}

for (const item of plan) {
  writeFileSync(item.file, item.content);
}

console.log(`[version] 已更新 ${plan.length} 个文件为 ${version}（来源：${source}）`);
console.log(`[version] ${plan.map((item) => item.relativePath).join(', ')}`);
