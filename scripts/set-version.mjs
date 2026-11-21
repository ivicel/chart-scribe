import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 发布前同步版本号：package.json / package-lock.json / tauri.conf.json /
// Cargo.toml / Cargo.lock。CI 里由 push tag 触发时自动调用，
// 本地也可以手动跑：npm run version:set 0.2.0

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const input = (process.argv[2] ?? '').trim();
const version = input.replace(/^v/i, '');

if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.]+)*$/.test(version)) {
  console.error(`[version] 版本号无效：${JSON.stringify(input)}`);
  console.error('[version] 用法：node scripts/set-version.mjs 0.2.0');
  process.exit(1);
}

const changed = [];

function patchJson(relativePath, mutate) {
  const file = path.join(root, relativePath);
  const data = JSON.parse(readFileSync(file, 'utf8'));
  mutate(data);
  writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
  changed.push(relativePath);
}

function patchText(relativePath, pattern, label) {
  const file = path.join(root, relativePath);
  const text = readFileSync(file, 'utf8');
  if (!pattern.test(text)) {
    throw new Error(`[version] 在 ${relativePath} 里没找到可替换的 ${label}`);
  }
  writeFileSync(file, text.replace(pattern, `$1${version}$3`));
  changed.push(relativePath);
}

patchJson('package.json', (pkg) => {
  pkg.version = version;
});

patchJson('package-lock.json', (lock) => {
  lock.version = version;
  if (lock.packages?.['']) lock.packages[''].version = version;
});

patchJson('src-tauri/tauri.conf.json', (conf) => {
  conf.version = version;
});

// Cargo.toml 里第一个 version 必须属于 [package]
patchText(
  'src-tauri/Cargo.toml',
  /(^\[package\][\s\S]*?^version\s*=\s*")([^"]*)(")/m,
  'package.version',
);

patchText(
  'src-tauri/Cargo.lock',
  /(\[\[package\]\]\nname = "chart-scribe"\nversion = ")([^"]*)(")/,
  'chart-scribe 版本',
);

console.log(`[version] 已更新 ${changed.length} 个文件为 ${version}`);
console.log(`[version] ${changed.join(', ')}`);
