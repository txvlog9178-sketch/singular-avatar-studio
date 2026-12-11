# 角色素材拆分与导入规范 (Asset Specification)

本规范适用于 **AI 立绘生成 → Nano Banana / PS 拆分 → 导入 SinGular Avatar Studio** 的完整创作流程。

---

## 1. 推荐制作流程

1. **AI 生成立绘**：生成正面或微侧半身二次元角色立绘，建议背景纯色或直接透明，姿态对称自然。
2. **使用 Nano Banana / 图像编辑工具拆分部件**：
   - **强烈推荐「同画布对齐」导出**：所有部件保持与原立绘**完全一致的画布尺寸**（例如统一 `1024 × 1280` 或 `2048 × 2560`），背景透明（PNG-24/32）。
   - 这样导入工作室时，所有部件会严丝合缝自动拼装，无需逐个对齐 X/Y 坐标。
   - 如使用 `.psd` 分层文件，可直接将 `.psd` 拖入工作室，系统会自动按主画布尺寸导出每个可见图层。
3. **补全遮挡区域（Inpainting）**：
   - 刘海后面的脸部皮肤、眼白背后的皮肤、耳朵与后发之间的空隙，建议略微向内涂抹补全，避免头部转动或头发摆动时露出透明缝隙。

---

## 2. 渐进式拆分等级

工作室支持**渐进式智能绑定**：无需一开始拆出 20+ 图层即可使用。

### 等级 A：极简 6 图层（参考内置角色 `SinGular Echo`）
适合快速测试新角色，只需拆分 6 张图即可自动获得呼吸、眨眼、声控张嘴与头发/头饰摆动：
1. `01_body.png`（身体）
2. `02_head.png`（脸部与脖子）
3. `03_eyes.png`（合并双眼）
4. `04_mouth.png`（合并嘴巴）
5. `05_hair_front.png`（前发/刘海）
6. `06_accessory.png`（耳饰或头饰，可选）

### 等级 B：标准精细拆分（参考内置角色 `SinGular Nova`）
适合正式出镜角色，可实现眼球追视、真闭眼睫毛切换、多口型与双侧发独立物理：

| 推荐文件名（英文 / 中文皆可） | 自动识别 Role | 动画行为 |
| --- | --- | --- |
| `01_hair_back.png` / `后发.png` | `hair_back` | 后发大摆幅柔体物理 |
| `02_body.png` / `身体.png` | `body` | 胸部自然呼吸起伏 |
| `03_arm_l.png` / `左臂.png` | `arm_l` | 呼吸滞后微动 |
| `04_arm_r.png` / `右臂.png` | `arm_r` | 呼吸滞后微动 |
| `05_neck.png` / `脖子.png` | `neck` | 连接身体与头部 |
| `06_head.png` / `头部.png` | `head` | 伪 3D 头部转向与倾斜 |
| `07_blush.png` / `腮红.png` | `blush` | 随“开心/害羞”表情自动显隐 |
| `08_eye_white_l.png` / `左眼白.png` | `eye_white_l` | 作为左瞳孔的遮罩边界 |
| `09_eye_white_r.png` / `右眼白.png` | `eye_white_r` | 作为右瞳孔的遮罩边界 |
| `10_iris_l.png` / `左瞳孔.png` | `iris_l` | 在眼白范围内跟随鼠标移动 |
| `11_iris_r.png` / `右瞳孔.png` | `iris_r` | 在眼白范围内跟随鼠标移动 |
| `12_eyelid_l.png` / `左眼睑.png` | `eyelid_l` | 上下睫毛与眼眶 |
| `13_eyelid_r.png` / `右眼睑.png` | `eyelid_r` | 上下睫毛与眼眶 |
| `14_eye_closed_l.png` / `左闭眼.png` | `eye_closed_l` | 眨眼瞬间替换显示 |
| `15_eye_closed_r.png` / `右闭眼.png` | `eye_closed_r` | 眨眼瞬间替换显示 |
| `16_brow_l.png` / `左眉.png` | `brow_l` | 随表情上下位移与倾斜 |
| `17_brow_r.png` / `右眉.png` | `brow_r` | 随表情上下位移与倾斜 |
| `18_mouth_closed.png` / `闭嘴.png` | `mouth_closed` | 待机默认嘴型 |
| `19_mouth_smile.png` / `微笑.png` | `mouth_smile` | 开心表情嘴型 |
| `20_mouth_open.png` / `张嘴.png` | `mouth_open` | 说话/声控张嘴（随音量缩放） |
| `21_mouth_surprised.png` / `惊讶嘴.png` | `mouth_surprised` | 惊讶表情嘴型 |
| `22_earring_l.png` / `左耳饰.png` | `earring_l` | 高灵敏度耳饰物理摇摆 |
| `23_earring_r.png` / `右耳饰.png` | `earring_r` | 高灵敏度耳饰物理摇摆 |
| `24_hair_side_l.png` / `左侧发.png` | `hair_side_l` | 左侧发柔体物理 |
| `25_hair_side_r.png` / `右侧发.png` | `hair_side_r` | 右侧发柔体物理 |
| `26_hair_front.png` / `刘海.png` | `hair_front` | 前发刘海柔体物理 |

> **提示**：文件名前的数字前缀（如 `01_`、`26_`）仅用于方便排序管理，系统会自动忽略前缀并按关键字识别部件角色；导入后也可以在左侧面板随时手动修改任意图层的角色与物理参数。
