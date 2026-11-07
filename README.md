# Trading Pic

用 Tauri + React + Canvas 2D 写的本地图表截图标注工具，面向价格行为（price action）学习：把 TradingView 截图拖进来，画结构、标序号、量目标，导出 PNG。

![Trading Pic 界面（演示标注）](docs/screenshot.png)

## 功能

- **图片输入**：文件对话框、拖放、`Ctrl+V` 粘贴剪贴板截图；超过 40MP 自动等比缩小
- **线段**：默认线宽 1.5；点击起点 → 移动鼠标 → 点击终点（也可以按住拖拽）；水平价格线、双向延长线、射线、箭头、Shift 吸附 0°/45°/90°
- **背景区域**：矩形震荡区间（8 个手柄）、三点平行通道（基准线 + 垂直宽度 + 半透明填充）；默认边框宽度 0，纯填充，选中后可加边框
- **序号标注**：点击自动递增编号，可加备注文字，支持一键重新编号
- **MM / 斐波那契**：从起点拖到终点，0% 在起点、100% 在终点，30%/50% 等百分比在区间内，200% 为翻倍延伸；左右不画边框线，水平位只覆盖起点到终点的宽度
- **颜色与透明**：支持 ARGB（`#AARRGGBB`）输入、系统取色器和 0–100% 不透明度，线、填充、序号、标签都按 alpha 渲染
- **编辑能力**：选择、多选、框选、拖动、手柄调形、层级、复制、删除、撤销/重做、样式（颜色/线宽/虚线/填充/大小）；单条线段选中时只显示端点手柄，不显示矩形边框
- **画布**：滚轮缩放、空格或中键平移、适配窗口、1:1
- **导出**：PNG 1x / 2x，导出前提示未保存修改
- **纯本地**：图片与标注不离开本机，无网络请求

## 快捷键

| 键 | 功能 | 键 | 功能 |
| --- | --- | --- | --- |
| `V` | 选择 | `Ctrl+Z` / `Ctrl+Shift+Z` | 撤销 / 重做 |
| `L` | 线段 | `Ctrl+D` | 复制 |
| `H` | 水平线 | `Ctrl+A` | 全选 |
| `R` | 区间 | `Delete` / `Backspace` | 删除 |
| `C` | 通道 | `Ctrl+]` / `Ctrl+[` | 上移 / 下移一层 |
| `N` | 序号 | `Ctrl+O` | 打开图片 |
| `M` | MM / Fib | `Ctrl+V` | 粘贴截图 |
| `Space` + 拖拽 | 平移 | `Ctrl+E` | 导出 PNG |
| `0` / `1` | 适配 / 实际大小 | `Esc` | 取消 / 回到选择 |
| `+` / `-` | 缩放 | `Enter` | 结束当前创建 |
| 方向键 | 微移 1px（`Shift` 10px） | | |

## MM / 斐波那契工具

1. 按住从起点拖到终点（也可以点击起点 → 移动鼠标 → 点击终点）
2. `0%` 在起点，`100%` 在终点

百分比位置 = `起点.y + 百分比 × (终点.y - 起点.y)`：30%/50% 等分在区间中间，100% 在终点，200% 是终点之外的一倍延伸（翻倍）。上涨腿从下往上画即可，方向会自动跟随两个端点。

工具不再画左右边框线，水平位只覆盖起点到终点的横向宽度；起点和终点始终显示 `0%` 与 `100%` 数值。默认 `30% / 50% / 100% / 200%`，右侧面板可以点掉不需要的百分比，或输入 `61.8` 这样的自定义百分比。

## 开发

前置：Node.js ≥ 20.19、Rust ≥ 1.77、Windows WebView2 Runtime（Win10/11 自带）。

```bash
npm install
npm run dev          # 浏览器内开发（文件对话框退化为 <input type=file>）
npm run tauri dev    # 桌面应用开发
npm test             # 单元测试（几何 / Fib / 视口 / 历史 / 命中）
npm run build        # 类型检查 + 前端构建
npm run tauri build  # 打包 MSI / NSIS 安装包
```

所有标注数据只存在于内存中，按需求 **不做工程保存**：关闭或换图前若未导出会提示，导出成功后状态栏的未导出圆点熄灭。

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

## 目录

```
src/core        纯 TypeScript：类型、几何、视口、形状绘制/命中、草稿、导出
src/editor      zustand store（文档、选择、历史、样式默认值）
src/stage       CanvasStage：双层画布、指针/滚轮/快捷键交互
src/ui          工具栏、属性面板、状态栏、空状态、提示
src/platform    Tauri / 浏览器 IO 适配（打开、粘贴、保存、拖放、关闭确认）
src/tests       vitest 单元测试
src-tauri       Tauri 2 外壳与 Rust 命令（读文件、写 PNG、读剪贴板位图）
scripts         图标生成脚本
```

### Rust 命令

| 命令 | 作用 |
| --- | --- |
| `read_file_bytes(path)` | 读取用户选择的图片，返回原始二进制 |
| `read_clipboard_image()` | 用 arboard 取剪贴板位图并编码为 PNG，无图返回空数组 |
| `write_file_b64(path, dataB64)` | 解码 base64 并写出导出的 PNG |

## 设计说明

- 文档坐标固定为图片像素坐标，缩放/平移只影响视口矩阵；形状始终裁剪到图片边界，屏幕与导出结果一致。
- 尺寸单位 `du = imageWidth / 1000`，线宽/字号/序号半径都以 du 存储，不同分辨率截图观感一致。
- 历史记录基于不可变 shape 数组快照，拖拽手势只在结束时入栈一次；样式连续修改会合并成一条记录。
- 形状渲染、命中测试、手柄、序列化边界都按类型注册在 `src/core/shapes/`，新增标注类型只需加一个模块并在注册表登记。
