# SinGular Avatar Studio

**SinGular Avatar Studio** 是一款面向创作者的轻量化 Web 虚拟角色互动展示工作室。
它能够将 AI 生成并拆分的二次元透明 PNG 部件（或 `.psd` / `.zip`），通过 **PixiJS WebGL 2D 网格变形 + 2.5D 视差微转 + 阻尼弹簧物理 + 声控口型** 驱动起来，并原生支持 **OBS 浏览器源透明出镜**。

---

## 核心特性

- **多格式素材导入**：支持多选透明 PNG、`.zip` / `.singular.zip` 压缩包，以及直接导入分层 `.psd`（自动按全画布对齐导出）。
- **渐进式智能绑定**：只需 6 个基础图层即可动起来（自动眨眼挤压、声控张嘴、头发物理）；拆得越细（独立眼白、瞳孔、闭眼、多口型、双侧发、耳饰），动画越接近 Live2D 级细腻表现。
- **自然有生命力的动画**：
  - 随机自然眨眼 + 双击眨眼概率
  - 鼠标视线与头部平滑追踪（含待机微动视线）
  - 身体自然呼吸与手臂滞后摆动
  - 刘海、长发、侧发、耳饰的柔体弯曲弹簧物理 + 微风扰动
  - 5 种表情平滑过渡 + 分区域点击互动（摸头 / 戳脸 / 轻拍）
  - Web Audio 麦克风实时口型驱动 + 零权限模拟说话模式
- **本地真实目录托管 + OBS 直连**：所有角色均保存在本地 `avatars/<id>/` 文件夹（`avatar.json` + `assets/*.png`），保存后 OBS 浏览器源访问 `?obs=1&avatar=<id>` 即可同步透明背景画面。

---

## 项目目录结构

```text
f:\Live2d\
├── avatars/                      # 本地角色项目真实存储目录
│   ├── singular-nova/            # 内置标准精细示例角色（26 图层）
│   └── singular-echo/            # 内置轻量极简示例角色（6 图层）
├── docs/
│   ├── ASSET_SPEC.md             # 角色素材拆分与命名规范（含 Nano Banana 工作流）
│   ├── USER_GUIDE.md             # 工作室操作与 OBS 浏览器源配置指南
│   └── OPEN_SOURCE_LICENSES.md   # 开源技术选型说明与许可证清单
├── scripts/
│   └── generate-demo-avatars.mjs # 内置示例角色矢量渲染生成脚本
├── server/
│   └── avatarApiPlugin.ts        # Vite 本地角色读写与素材托管中间件
├── src/
│   ├── components/               # 工作室 UI（TopBar / LayerPanel / StageViewport / ControlPanel / BottomDock / ImportModal / ObsView）
│   ├── engine/                   # 动画引擎（AvatarStage / RigController / MeshDeformer / SpringPhysics / AudioLipSync）
│   ├── services/                 # 导入导出与 API（assetImporter / avatarApi / zipExporter）
│   ├── styles/studio.css         # 深色极简科技风工作台样式
│   ├── types/avatar.ts           # 核心数据模型与默认参数
│   ├── App.tsx
│   └── main.tsx
├── tests/                        # 单元测试（Vitest）
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 快速启动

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

- 已支持 **本地开发双模式（`avatars/` 真实目录读写）** 与 **纯静态公网托管模式（内置角色打包 + 浏览器 IndexedDB 持久化）**。
- 详细录屏技巧、OBS 透明出镜参数及 Cloudflare Pages / Vercel / GitHub Pages 免费上线教程，请查看：[DEPLOY_AND_SHARE.md](./docs/DEPLOY_AND_SHARE.md)。

---

## 功能清单：已实现 vs 未来可扩展

### 已实现功能
- [x] PNG 多图 / ZIP / PSD 分层导入与中英文语义自动识别
- [x] 图层显示/隐藏、上下排序、位置/缩放/景深/透明度调节、单图层 PNG 替换与追加
- [x] PixiJS v8 `MeshPlane` 2D 网格变形与不透明包围盒精确锚点计算
- [x] 头发、耳饰、头饰的二阶阻尼弹簧物理 + 弧长防拉伸 + 自然微风
- [x] 鼠标视线/头部追踪、自然呼吸、自动眨眼、5 种表情平滑混合、分区域点击互动与粒子反馈
- [x] 麦克风实时声控口型 + 模拟说话模式
- [x] 本地 `avatars/` 真实文件持久化 + `.singular.zip` 一键导出分享
- [x] OBS 浏览器源专属透明/绿幕/蓝幕纯净模式（`?obs=1`）
- [x] 内置双模板角色：`SinGular Nova`（26 图层）与 `SinGular Echo`（6 图层）

### 尚未实现 / 后续扩展方向
- [ ] 浏览器端摄像头面部捕捉（MediaPipe Face Landmarker）
- [ ] 多段骨骼链（IK / 飘带多节点链式摆动）
- [ ] 自定义表情预设保存与多套服装切换（Outfit Presets）
- [ ] 快捷键全局后台监听或 WebSocket 远程控制面板
