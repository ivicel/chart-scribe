import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Windows 的完整性级别（MIC）会让从 Low 标签目录构建的 exe 也以 Low 运行，
// 此时 WebView2 无法写入 Medium 级别的 %LOCALAPPDATA%，启动会报
// 0x8000FFFF / 0x800700AA / 拒绝访问。这里在 tauri dev/build 前做一次检查。
if (process.platform !== 'win32') process.exit(0);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const candidates = [root, path.join(root, 'src-tauri', 'target', 'debug', 'chart-scribe.exe')];

function isLowIntegrity(target) {
  try {
    const output = execFileSync('icacls', [target], { encoding: 'utf8', windowsHide: true });
    return /Mandatory Label\\Low Mandatory Level/i.test(output);
  } catch {
    return false;
  }
}

if (candidates.some(isLowIntegrity)) {
  console.error('');
  console.error('[integrity] 项目目录或 exe 带有 Low 完整性标签，WebView2 会以低完整性运行，');
  console.error('            启动时通常报 0x8000FFFF / 0x800700AA / 拒绝访问 (os error 5)。');
  console.error('请用管理员 PowerShell 执行：');
  console.error(`  icacls "${root}" /setintegritylevel Medium /T /C /Q`);
  console.error('然后重新运行 npm run tauri dev。');
  console.error('');
  process.exit(1);
}
