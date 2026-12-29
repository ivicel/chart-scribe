# ChartScribe · 图表手记

用 Tauri + React + Canvas 2D 写的本地图表截图标注工具，面向价格行为（price action）学习：把 TradingView 截图拖进来，画结构、标序号、量目标，导出 PNG。

![ChartScribe · 图表手记 界面（演示标注）](docs/screenshot.png)

## 功能

- **图片输入**：文件对话框、拖放、`Ctrl+V` 粘贴剪贴板截图；超过 40MP 自动等比缩小
- **线段**：默认线宽 1.0；点击起点 → 移动鼠标 → 点击终点（也可以按住拖拽）；水平价格线、双向延长线、射线、箭头、Shift 吸附 0°/45°/90°（画线时、以及选中后拖动端点/通道基线/MM 端点时都生效）
- **背景区域**：矩形震荡区间（8 个手柄）、三点平行通道（起点/方向终点/宽度，第二点后先显示默认宽度背景）；默认边框宽度 0，纯填充，选中后可加边框
- **序号标注**：点击自动递增编号，数字直接用颜色文字显示（无圆圈、无背景、无描边），可加备注文字；选中某个序号后可在右侧面板直接改它的序号（允许重复）；「重置序号为 1」把选中的序号设为 1，其他已有编号不变，并从 2 重新开始计数之后新点的序号（和原有编号无关）；手动改号后，新点的序号从当前最大号 +1 继续
- **文字备注**：工具栏「文字备注」（`T`）在画布任意位置点击即可直接输入，支持多行（`Shift+Enter` 换行）；`Enter` 确认，`Esc` 结束编辑并回到选择工具（已输入的文字保留，不会丢失），确认后工具保持激活可继续添加；选择工具下双击已有文字可重新编辑，右侧面板可改文字、字号、颜色和背景不透明度。默认红色常规字重（400）、背景透明（输入时也不显示底色）；背景不透明度有独立默认值，不影响区间/通道的填充
- **涂抹遮挡**：按住拖拽（或点击两个对角）画一个矩形遮住截图上的文字/水印；颜色、不透明度可调，8 个手柄可调矩形大小，Shift 保持正方形；遮挡层始终位于标注下方，建议把颜色调成图表背景色
- **MM / 斐波那契**：从起点拖到终点，0% 在起点、100% 在终点；默认 `0% / 50% / 100%`，百分比标签在线段右侧外、纯文字无背景，不画斜线标尺；可添加 200% 等延伸
- **颜色与透明**：支持 ARGB（`#AARRGGBB`）输入、系统取色器和 0–100% 不透明度；每种工具独立记住上次选择的颜色（线/水平线/区间/通道/序号/MM/涂抹互不共用）
- **编辑能力**：选择、多选、框选、拖动、手柄调形、层级、复制、删除、撤销/重做、样式（颜色/线宽/虚线/填充/大小）；所有标注类型都支持 `Ctrl+C` 复制、`Ctrl+V` 粘贴（连续粘贴会依次偏移）；单条线段选中时只显示端点手柄，不显示矩形边框；右键或 `Esc` 退出当前工具回到选择
- **连续绘制**：画完一个图形（线段、水平线、区间、通道、序号、MM、涂抹、文字）后工具保持激活，可以接着画下一个；只有手动点击其他工具、按 `Esc` 或右键才会回到选择工具
- **画布**：滚轮缩放、空格或中键平移、适配窗口、1:1
- **导出**：PNG 1x / 2x，导出前提示未保存修改
- **覆盖原图**：桌面端打开本地 PNG 后点「覆盖原图」（`Ctrl+S`）可把当前标注按原始 1x 尺寸直接写回源文件；写入走临时文件再替换，失败不会破坏原图。浏览器端在支持文件系统访问 API 的浏览器（Chromium）里同样可用；粘贴、拖入或非 PNG 图片请使用「导出 PNG」
- **纯本地**：图片与标注不离开本机，无网络请求

## 快捷键

| 键 | 功能 | 键 | 功能 |
| --- | --- | --- | --- |
| `V` | 选择 | `Ctrl+Z` / `Ctrl+Shift+Z` | 撤销 / 重做 |
| `L` | 线段 | `Ctrl+C` | 复制选中标注 |
| `H` | 水平线 | `Ctrl+V` | 粘贴标注（没有标注剪贴板时粘贴截图） |
| `R` | 区间 | `Ctrl+D` | 原地复制一份 |
| `C` | 通道 | `Ctrl+A` | 全选 |
| `N` | 序号 | `Delete` / `Backspace` | 删除 |
| `T` | 文字备注 | `Ctrl+S` | 覆盖原图（仅本地 PNG） |
| `M` | MM / Fib | `Ctrl+]` / `Ctrl+[` | 上移 / 下移一层 |
| `B` | 涂抹 | `Ctrl+O` | 打开图片 |
| `Space` + 拖拽 | 平移 | `Ctrl+E` | 导出 PNG |
| `0` / `1` | 适配 / 实际大小 | `Esc` / 右键 | 取消 / 回到选择工具 |
| `+` / `-` | 缩放 | `Enter` | 结束当前创建 |
| 方向键 | 微移 1px（`Shift` 10px） | | |

## MM / 斐波那契工具

1. 按住从起点拖到终点（也可以点击起点 → 移动鼠标 → 点击终点）
2. `0%` 在起点，`100%` 在终点

百分比位置 = `起点.y + 百分比 × (终点.y - 起点.y)`：`0%` 在起点，`50%` 在中间，`100%` 在终点；添加 `200%` 时它是终点之外的一倍延伸（翻倍）。上涨腿从下往上画即可，方向会自动跟随两个端点。

工具不画背景、左右边框和斜线标尺，水平位只覆盖起点到终点的横向宽度；所有百分比标签在线段右侧外侧以纯文字显示（无文字背景）。默认 `0% / 50% / 100%`，右侧面板可以点掉不需要的百分比，或输入 `61.8` 这样的自定义百分比。MM 的水平位跟随样式面板的“线型”（实线/虚线/点线）和线宽。

参考 TradingView 的动态配置：选中 MM 后，每个可配置百分比在右侧边缘有一个拖动圆点，上下拖动即可改该档百分比；面板里的百分比也可以直接点击改值（回车确认，Esc 取消）。

## 开发

前置：Node.js ≥ 20.19、Rust ≥ 1.77、Windows WebView2 Runtime（Win10/11 自带）。

```bash
npm install
npm run dev          # 浏览器内开发（文件对话框退化为 <input type=file>）
npm run tauri dev    # 桌面应用开发
npm test             # 单元测试（几何 / Fib / 视口 / 历史 / 命中）
npm run build        # 类型检查 + 前端构建
npm run tauri build  # 打包当前系统的安装包（Windows：NSIS + MSI）
npm run version:set 0.2.0  # 手动同步各处的版本号
```

所有标注数据只存在于内存中，按需求 **不做工程保存**：关闭或换图前若未导出会提示，导出成功后状态栏的未导出圆点熄灭。

## 打包与发布

推一个形如 `v0.1.0` 的 tag 就会触发 [.github/workflows/release.yml](.github/workflows/release.yml)，在 GitHub Actions 上编译三平台安装包并发布到 Releases：

```bash
git tag v0.1.0
git push origin v0.1.0
```

| 平台 | Runner | 产物 |
| --- | --- | --- |
| Windows x64 | `windows-latest` | `*-setup.exe`（NSIS）、`*.msi` |
| macOS Intel | `macos-26-intel` | `*.dmg`（x86_64，macOS 12 及以上） |
| Linux x64 | `ubuntu-22.04` | `*.AppImage`、`*.deb` |

- **版本号**：打包前会把 tag 里的版本（`v0.2.0` → `0.2.0`）写进 `package.json`、`package-lock.json`、`tauri.conf.json`、`Cargo.toml`、`Cargo.lock`，保证 tag 和安装包内的版本一致。本地发布前也可以自己跑 `npm run version:set 0.2.0` 再提交。
- **测试门禁**：每次构建前先跑 `npm test`，测试失败不会产出安装包。
- **手动验证**：Actions → Release → Run workflow。手动运行只构建、不发布，产物在该次运行的 Artifacts 里。
- **未签名**：Windows 会触发 SmartScreen 提示；macOS 使用 ad-hoc 签名（[src-tauri/tauri.macos.conf.json](src-tauri/tauri.macos.conf.json) 的 `signingIdentity: "-"`），首次打开需右键 → 打开，或执行 `xattr -dr com.apple.quarantine /Applications/ChartScribe.app`。要正式分发再补 `APPLE_CERTIFICATE` / `APPLE_CERTIFICATE_PASSWORD` 等 secrets 和 Windows 代码签名证书（见 Tauri 的签名文档）。
- **本地打包**：`npm run tauri build` 只出当前系统的包，也可以用 `-- --bundles nsis` 之类只出其中一种。

## 疑难排解

- 首次 `npm run tauri dev` 会编译 Rust 依赖，需要可访问 crates.io 的网络与 MSVC 工具链。
- **启动即报 WebView2 `0x8000FFFF` / `0x800700AA` / “拒绝访问”**：先检查项目目录的完整性标签：
  ```powershell
  icacls "<项目路径>" | Select-String Mandatory
  ```
  如果显示 `Low Mandatory Level`，说明目录或 exe 被标记为低完整性（常见于从沙箱、低完整性位置复制项目），WebView2 无法写入 `%LOCALAPPDATA%`。用**管理员 PowerShell** 执行：
  ```powershell
  icacls "<项目路径>" /setintegritylevel Medium /T /C /Q
  ```
  然后重新运行。`npm run tauri dev` / `tauri build` 启动前会自动检查并给出提示。
- 在远程桌面或受限环境下，若 WebView2 白屏，可尝试禁用 GPU：
  `set WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--disable-gpu --no-sandbox`
- 图片超过 40MP 会自动等比缩小；2x 导出单边超过 16384px 时会提示改用 1x。
- **macOS 打开 PNG 报“无法解码图片”**：macOS 的 WebView 是系统内置的 WKWebView，Safari 16.4 之前的版本不认识 `createImageBitmap` 的 `imageOrientation: 'from-image'` 参数（规范后来把 `none` 改名成了它），会直接抛 `TypeError`，于是正常 PNG 也被判成解码失败。现在解码会依次尝试「带方向参数的 `createImageBitmap` → `<img>` + canvas → 不带参数的 `createImageBitmap`」，不再受这个差异影响；装的是旧版安装包时请重新打包（`npm run tauri build`）。
- **macOS 导出报错 / “生成 PNG 失败”**：macOS 的 WKWebView 有两处与 Windows WebView2 不同的行为：`canvas.toBlob` 可能返回 `null` 或永不回调，且把几 MB 的 PNG 以 base64 字符串塞进 `invoke` 的 JSON 参数里容易触发 IPC 失败。现在导出优先走 `toBlob`，超时/为空会自动回退到同步的 `canvas.toDataURL('image/png')`；传给 Rust 的改为 `Uint8Array` 原始字节（`write_file_bytes`，路径放在请求头里），不再经过 base64。另外 `ctx.roundRect` 在旧版 WebKit（macOS 12 / Safari 15）里不存在，带标签的图形渲染会抛错，现在已换成等价的手动画圆角矩形路径。
- 如果仍然报错，看提示括号里的真实格式：程序用文件头（magic bytes）判断类型，不受扩展名影响。提示“检测到 HEIC / TIFF / SVG”等就说明文件只是被改名为 `.png`，用「预览」导出成 PNG 再打开；提示里同时会带上底层错误原因，便于排查。

## 目录

```
src/core        纯 TypeScript：类型、几何、视口、形状绘制/命中、草稿、导出
src/editor      zustand store（文档、选择、历史、样式默认值）
src/stage       CanvasStage：双层画布、指针/滚轮/快捷键交互
src/ui          工具栏、属性面板、状态栏、空状态、提示
src/platform    Tauri / 浏览器 IO 适配（打开、粘贴、保存、拖放、关闭确认）
src/tests       vitest 单元测试
src-tauri       Tauri 2 外壳与 Rust 命令（读文件、写 PNG、读剪贴板位图）
scripts         图标生成、完整性检查、版本同步脚本
.github/workflows  GitHub Actions：push tag 自动打包三平台安装包
```

### Rust 命令

| 命令 | 作用 |
| --- | --- |
| `read_file_bytes(path)` | 读取用户选择的图片，返回原始二进制 |
| `read_clipboard_image()` | 用 arboard 取剪贴板位图并编码为 PNG，无图返回空数组 |
| `write_file_bytes` | 通过原始字节 IPC（`x-chart-scribe-path` 请求头携带百分号编码后的路径）原子写出导出的 PNG 或覆盖原图 |

## 设计说明

- 文档坐标固定为图片像素坐标，缩放/平移只影响视口矩阵；形状始终裁剪到图片边界，屏幕与导出结果一致。
- 尺寸单位 `du = imageWidth / 1000`，线宽/字号/序号半径都以 du 存储，不同分辨率截图观感一致。
- 历史记录基于不可变 shape 数组快照，拖拽手势只在结束时入栈一次；样式连续修改会合并成一条记录。
- 形状渲染、命中测试、手柄、序列化边界都按类型注册在 `src/core/shapes/`，新增标注类型只需加一个模块并在注册表登记。
