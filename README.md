# SinGular Avatar Studio

**SinGular Avatar Studio** 是一款面向创作者的轻量化 Web 虚拟角色互动展示工作室。
它能够将 AI 生成并拆分的二次元透明 PNG 部件（或 `.psd` / `.zip`），通过 **PixiJS WebGL 2D 网格变形 + 3 节 S 型链式物理 + 阻尼弹簧 + 声控口型 + 实时摄像头面捕** 驱动起来，并原生支持 **OBS 浏览器源透明出镜** 与 **纯静态公网部署**。

> **在线体验**：https://txvlog9178-sketch.github.io/singular-avatar-studio/

---

## 核心特性

- **多格式素材导入**：支持多选透明 PNG、`.zip` / `.singular.zip` 压缩包，以及直接导入分层 `.psd`（自动按全画布对齐导出）。
- **渐进式智能绑定**：支持单图立绘（`full_character`）、6 图层轻量模板及 26 图层精细拆分模板。
- **自然有生命力的动画与互动**：
  - 自然随机眨眼、异色瞳视线追踪、2x 高清原画级表情切换（闭眼 / 笑眼 / 张嘴）
  - 6 种编排互动动作（歪头杀 / 开心晃晃 / 凑近看你 / 害羞扭捏 / 惊喜蹦跳 / 元气点头）与按住摸头反应
  - 3 节 S 型链式物理摆动（发丝、飘带、猫尾、耳饰）+ 有机不对称呼吸与微风扰动
  - 按需懒加载 **MediaPipe Face Landmarker** 浏览器端摄像头实时面捕（头部三轴、双侧眨眼、视线、口型、挑眉）
  - Web Audio 麦克风实时口型驱动 + 零权限模拟说话模式
- **本地开发 & 纯静态公网双模式**：
  - 本地开发时读写 `avatars/<id>/` 真实目录，OBS 浏览器源访问 `?obs=1&avatar=<id>` 即可同步透明背景画面。
  - 生产构建（`npm run build`）自动打包内置角色至 `dist/avatars/`，部署到 GitHub Pages / Vercel / Cloudflare Pages 后粉丝可直接在手机或电脑上互动，也可导入自己的立绘并保存在浏览器本地（IndexedDB）。

---

## 项目目录结构

```text
singular-avatar-studio/
├── .github/workflows/
│   └── deploy-pages.yml          # GitHub Pages 自动构建部署工作流
├── avatars/                      # 内置与本地角色项目存储目录
│   ├── singular-starcat/         # 默认 2x 高清示例角色：星瞳猫娘（17 图层）
│   ├── singular-nova/            # 内置标准精细示例角色（26 图层）
│   └── singular-echo/            # 内置轻量极简示例角色（6 图层）
├── docs/
│   ├── ASSET_SPEC.md             # 角色素材拆分与命名规范（含 Nano Banana 工作流）
│   ├── DEPLOY_AND_SHARE.md       # 录视频展示、OBS 出镜与公网分享部署指南
│   ├── USER_GUIDE.md             # 工作室操作与 OBS 浏览器源配置指南
│   └── OPEN_SOURCE_LICENSES.md   # 开源技术选型说明与许可证清单
├── scripts/                      # 示例角色生成与素材提取脚本（参数化路径）
├── server/
│   └── avatarApiPlugin.ts        # Vite 本地角色读写 API 与静态打包插件
├── src/
│   ├── components/               # 工作室 UI（TopBar / LayerPanel / StageViewport / ControlPanel / BottomDock / ImportModal / ObsView）
│   ├── engine/                   # 动画引擎（AvatarStage / RigController / MeshDeformer / SpringPhysics / AudioLipSync / WebcamFaceTracker）
│   ├── services/                 # 导入导出、双模式 API 与 IndexedDB（assetImporter / avatarApi / browserAvatarStore / zipExporter）
│   ├── styles/studio.css         # 深色极简科技风与移动端响应式样式
│   ├── types/avatar.ts           # 核心数据模型与默认参数
│   ├── App.tsx
│   └── main.tsx
├── tests/                        # 单元测试（Vitest）
├── index.html
├── LICENSE                       # MIT 许可证
├── package.json
├── tsconfig.json
├── vercel.json                   # Vercel 一键部署配置
└── vite.config.ts
```

---

## 快速启动

需要 **Node.js >= 22.12**。

```bash
# 1. 安装依赖
npm install

# 2. 启动本地工作室（含本地 avatars/ API 服务）
npm run dev
```

启动后浏览器访问：`http://localhost:5173`

其他常用命令：
- `npm test`：运行核心物理、骨骼、导入与双模式存储单元测试
- `npm run build`：TypeScript 类型检查与生产构建（同时将内置角色与 `avatars/index.json` 打包至 `dist/avatars/`，可直接静态托管）
- `npm run preview`：生产构建本地预览（同样支持本地 `avatars/` API）
- `npm run generate:avatars`：重新生成内置示例角色 `Nova` 与 `Echo`

---

## 拍视频展示与公网分享部署

- **在线地址**：https://txvlog9178-sketch.github.io/singular-avatar-studio/
- 详细录屏技巧（`H` 键纯净录屏模式）、OBS 透明出镜参数及 Cloudflare Pages / Vercel / GitHub Pages 部署教程，请查看：[DEPLOY_AND_SHARE.md](./docs/DEPLOY_AND_SHARE.md)。

---

## 功能清单：已实现 vs 未来可扩展

### 已实现功能
- [x] PNG 多图 / ZIP / PSD 分层导入与中英文语义自动识别
- [x] 图层显示/隐藏、上下排序、位置/缩放/景深/透明度调节、单图层 PNG 替换与追加
- [x] PixiJS v8 `MeshPlane` 2D 网格变形与不透明包围盒精确锚点计算
- [x] 3 节 S 型链式阻尼弹簧物理（发丝、飘带、猫尾、耳饰）+ 有机呼吸与微风
- [x] 鼠标视线/头部追踪、自然眨眼、5 种表情平滑混合、6 种编排互动动作与长按摸头粒子反馈
- [x] 浏览器端摄像头实时面部捕捉（MediaPipe Face Landmarker，按需懒加载 + 多 CDN 自动回退）
- [x] 麦克风实时声控口型 + 模拟说话模式
- [x] 本地 `avatars/` 文件持久化 + 纯静态公网托管（IndexedDB 浏览器本地保存）+ `.singular.zip` 一键导出
- [x] 沉浸展示页 / 可折叠三栏编辑工作室 / 手机竖屏触屏适配 / `H` 键纯净录屏模式
- [x] OBS 浏览器源专属透明/绿幕/蓝幕纯净模式（`?obs=1`）
- [x] 内置三套模板角色：`星瞳猫娘 · Astral Neko`（17 图层）、`SinGular Nova`（26 图层）与 `SinGular Echo`（6 图层）

### 尚未实现 / 后续扩展方向
- [ ] 自定义表情预设保存与多套服装切换（Outfit Presets）
- [ ] 快捷键全局后台监听或 WebSocket 远程控制面板
- [ ] 离线内置面捕模型包（可选下载模式，适合无外网环境）
