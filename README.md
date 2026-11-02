# Trading Pic

用 Tauri + React + Canvas 2D 写的本地图表截图标注工具，面向价格行为（price action）学习：把 TradingView 截图拖进来，画结构、标序号、量目标，导出 PNG。

![Trading Pic 界面（演示标注）](docs/screenshot.png)

## 功能

- **图片输入**：文件对话框、拖放、`Ctrl+V` 粘贴剪贴板截图；超过 40MP 自动等比缩小
- **线段**：任意方向线段、水平价格线、双向延长线、射线、箭头、Shift 吸附 0°/45°/90°
- **背景区域**：矩形震荡区间（8 个手柄）、三点平行通道（基准线 + 垂直宽度 + 半透明填充）
- **序号标注**：点击自动递增编号，可加备注文字，支持一键重新编号
- **MM / 斐波那契**：A → B → C 三点，按 `0.3 / 0.5 / 1 / 2` 倍（或任意自定义比例）投影水平目标位，内置 MM / Fib 回撤 / Fib 扩展预设
- **编辑能力**：选择、多选、框选、拖动、手柄调形、层级、复制、删除、撤销/重做、样式（颜色/线宽/虚线/填充/大小）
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
| `+` / `-` | 缩放 | `Enter` | 结束三点工具 |
| 方向键 | 微移 1px（`Shift` 10px） | | |

## MM 工具用法

1. 点击 `A`（一段行情的起点）
2. 点击 `B`（这段行情的终点）
3. 点击 `C`（投影锚点，通常是回撤结束的位置）；若直接按 `Enter`，则以 `B` 为锚点

目标位 = `C.y - 比例 × (A.y - B.y)`，即以腿的纵向距离为 1 个单位，从锚点水平投影。比例可在右侧面板勾选或自定义；`MM 目标` 预设为 `0.3 / 0.5 / 1 / 2`，`Fib 回撤` 会把锚点切到腿起点并使用 `0.382 / 0.5 / 0.618 / 0.786`。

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
- 在远程桌面或受限环境下，若 WebView2 启动报“拒绝访问”/白屏，可尝试禁用 GPU：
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
