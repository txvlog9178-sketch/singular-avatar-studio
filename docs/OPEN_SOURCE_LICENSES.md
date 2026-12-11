# 开源技术选型与许可证说明

## 1. 技术路线对比与选型理由

在调研 Web 端 Live2D 风格虚拟角色方案后，本项目选择了 **PixiJS (WebGL) + 自研 2D 网格变形与二阶阻尼弹簧物理** 的轻量化全开源路线：

- **为何不直接捆绑官方 Live2D Cubism SDK**：Live2D Cubism Core 属于闭源专有二进制库，仅能加载 `.moc3` 模型，无法直接驱动用户用 AI 生图 + Nano Banana 拆出的透明 PNG 部件，且受商业授权协议约束。
- **为何选择 PixiJS v8 `MeshPlane`**：
  - 100% MIT 开源，WebGL 硬件加速，60fps 渲染透明背景角色对 CPU 与内存占用极低。
  - 原生提供可实时更新顶点的 `MeshPlane`，配合不透明像素包围盒计算，可对任意导入的 PNG 部件实现柔体弯曲（头发、耳饰）与伪 3D 头部透视变形，无需引入重型物理引擎或本地 AI 推理模型。
- **为何引入 `ag-psd` 与 `fflate`**：
  - `ag-psd`（MIT）可在浏览器端直接解析 `.psd` 图层并按主画布对齐导出，大幅降低用户拆图后的导入成本。
  - `fflate`（MIT）仅约 8KB gzipped，支持高速打包与解压 `.singular.zip` 角色项目包。

---

## 2. 项目依赖与许可证清单

| 开源项目 | 版本范围 | 许可证 | 用途说明 |
| --- | --- | --- | --- |
| [PixiJS](https://github.com/pixijs/pixijs) | `^8.6.0` | **MIT** | WebGL 2D 实时渲染引擎与 `MeshPlane` 网格变形 |
| [React](https://github.com/facebook/react) | `^18.3.1` | **MIT** | 工作室交互界面组件框架 |
| [Lucide React](https://github.com/lucide-icons/lucide) | `^0.468.0` | **ISC** | 工作室极简矢量图标库 |
| [ag-psd](https://github.com/Agamnentzar/ag-psd) | `^28.1.0` | **MIT** | 浏览器端 PSD 分层文件解析与图层提取 |
| [fflate](https://github.com/101arrowz/fflate) | `^0.8.2` | **MIT** | `.zip` / `.singular.zip` 角色包解压与导出 |
| [@mediapipe/tasks-vision](https://github.com/google-ai-edge/mediapipe) | `^0.10.x` | **Apache-2.0** | 按需懒加载的浏览器端实时面部捕捉（仅在开启摄像头面捕时加载） |
| [Vite](https://github.com/vitejs/vite) | `^6.0.3` | **MIT** | 开发服务器、本地 `avatars/` API 中间件与生产构建 |
| [TypeScript](https://github.com/microsoft/TypeScript) | `^5.6.3` | **Apache-2.0** | 静态类型检查与工程可靠性保障 |
| [Vitest](https://github.com/vitest-dev/vitest) | `^2.1.8` | **MIT** | 物理、骨骼与导入器单元测试框架 |
| [@resvg/resvg-js](https://github.com/yisibl/resvg-js) | `^2.6.2` | **MPL-2.0** | 仅用于开发期生成内置示例角色 PNG 素材（不打入前端运行时产物） |
