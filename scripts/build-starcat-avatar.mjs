import fs from 'node:fs/promises';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const W = 599;
const H = 1024;
const AVATAR_DIR = path.resolve(process.cwd(), 'avatars', 'singular-starcat');
const ASSETS_DIR = path.join(AVATAR_DIR, 'assets');

function svgDoc(inner, defs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${defs}</defs>
  ${inner}
</svg>`;
}

function renderPng(svg) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: W },
    background: 'rgba(0,0,0,0)',
  });
  return resvg.render().asPng();
}

const DEFS = `
  <radialGradient id="skinPatchL" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FCE5DF" stop-opacity="1"/>
    <stop offset="68%" stop-color="#FCE5DF" stop-opacity="0.98"/>
    <stop offset="100%" stop-color="#FCE5DF" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="skinPatchR" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FCE6DF" stop-opacity="1"/>
    <stop offset="68%" stop-color="#FCE6DF" stop-opacity="0.98"/>
    <stop offset="100%" stop-color="#FCE6DF" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="mouthPatch" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FDE1D9" stop-opacity="1"/>
    <stop offset="66%" stop-color="#FDE1D9" stop-opacity="0.98"/>
    <stop offset="100%" stop-color="#FDE1D9" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="blushGrad" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#FB7185" stop-opacity="0.58"/>
    <stop offset="60%" stop-color="#FDA4AF" stop-opacity="0.22"/>
    <stop offset="100%" stop-color="#FDA4AF" stop-opacity="0"/>
  </radialGradient>
`;

const overlays = {
  // Sclera mask shapes (keeps iris_l / iris_r cleanly inside the eye sockets)
  '04_eye_white_l.png': svgDoc(`
    <ellipse cx="277" cy="191" rx="13.5" ry="11.5" transform="rotate(-15 277 191)" fill="#FFFFFF" opacity="0.92"/>
  `, DEFS),

  '05_eye_white_r.png': svgDoc(`
    <ellipse cx="329" cy="171" rx="14.5" ry="12.5" transform="rotate(-15 329 171)" fill="#FFFFFF" opacity="0.92"/>
  `, DEFS),

  // Closed eye overlays (soft skin cover + curved anime lashes at -15 deg)
  '08_eye_closed_l.png': svgDoc(`
    <g transform="rotate(-15 276 191)">
      <ellipse cx="276" cy="191" rx="19" ry="15" fill="url(#skinPatchL)"/>
      <path d="M 260 191 Q 276 200 292 190" fill="none" stroke="#3D2138" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M 260 191 L 254 188" stroke="#3D2138" stroke-width="2" stroke-linecap="round"/>
    </g>
  `, DEFS),

  '09_eye_closed_r.png': svgDoc(`
    <g transform="rotate(-15 329 171)">
      <ellipse cx="329" cy="171" rx="20" ry="16" fill="url(#skinPatchR)"/>
      <path d="M 312 171 Q 329 180 346 170" fill="none" stroke="#3D2138" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M 346 170 L 352 167" stroke="#3D2138" stroke-width="2" stroke-linecap="round"/>
    </g>
  `, DEFS),

  // Cheek blush aligned to -15 deg tilted face
  '10_blush.png': svgDoc(`
    <ellipse cx="272" cy="206" rx="16" ry="8.5" transform="rotate(-15 272 206)" fill="url(#blushGrad)"/>
    <ellipse cx="334" cy="187" rx="16" ry="8.5" transform="rotate(-15 334 187)" fill="url(#blushGrad)"/>
  `, DEFS),

  // Happy mouth (only visible on Happy expression; idle uses her painted original smile!)
  '11_mouth_smile.png': svgDoc(`
    <g transform="rotate(-15 309 207)">
      <ellipse cx="309" cy="207" rx="13" ry="8" fill="url(#mouthPatch)"/>
      <path d="M 299 206 Q 309 214 319 206" fill="none" stroke="#7A494B" stroke-width="2.1" stroke-linecap="round"/>
    </g>
  `, DEFS),

  // Open talking mouth (lip-sync)
  '12_mouth_open.png': svgDoc(`
    <g transform="rotate(-15 309 207)">
      <ellipse cx="309" cy="208" rx="13" ry="10" fill="url(#mouthPatch)"/>
      <path d="M 301 205 Q 309 207 317 205 C 317 214, 313 217, 309 217 C 305 217, 301 214, 301 205 Z"
            fill="#A64452" stroke="#7A494B" stroke-width="1.4"/>
      <path d="M 304 212 Q 309 210 314 212 C 312 216, 306 216, 304 212 Z" fill="#FB7185"/>
      <path d="M 303 206 Q 309 207.5 315 206 L 314 208 Q 309 209 304 208 Z" fill="#FFFFFF"/>
    </g>
  `, DEFS),

  // Surprised mouth
  '13_mouth_surprised.png': svgDoc(`
    <g transform="rotate(-15 309 207)">
      <ellipse cx="309" cy="208" rx="13" ry="10" fill="url(#mouthPatch)"/>
      <ellipse cx="309" cy="209" rx="4.5" ry="5.5" fill="#A64452" stroke="#7A494B" stroke-width="1.4"/>
    </g>
  `, DEFS),
};

function makeLayer(overrides) {
  return {
    visible: true,
    opacity: 1,
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    depth: 0.5,
    attachTo: 'head',
    meshSegmentsX: 10,
    meshSegmentsY: 10,
    physics: {
      enabled: false,
      stiffness: 110,
      damping: 10,
      gravity: 0.3,
      swayAmp: 1.0,
      windScale: 0.6,
      bendPower: 1.8,
      anchorMode: 'top',
    },
    ...overrides,
  };
}

const STARCAT_PROJECT = {
  id: 'singular-starcat',
  name: '星瞳猫娘 · Astral Neko (原画驱动)',
  description: '由用户静态原画直接制作：无白边透明抠图 + 异色瞳追视 + 自然眨眼 + 声控口型 + 长发/飘带/猫尾/浮空星全联动。',
  version: 1,
  canvasWidth: W,
  canvasHeight: H,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  animation: {
    enabled: true,
    speed: 1.0,
    breathingAmp: 1.0,
    headTurnRange: 1.0,
    eyeTrackRange: 1.0,
    blinkRate: 1.0,
    hairPhysicsAmp: 1.0,
    mouseFollow: true,
    autoBlink: true,
    lipSyncGain: 1.4,
    lipSyncMode: 'off',
  },
  layers: [
    makeLayer({
      id: 'body_full',
      name: '原画主体 Body & Hair',
      filename: '03_body_full.png',
      role: 'full_character',
      zIndex: 10,
      attachTo: 'body',
      meshSegmentsX: 28,
      meshSegmentsY: 40,
      physics: {
        enabled: true,
        stiffness: 90,
        damping: 8.5,
        gravity: 0.3,
        swayAmp: 1.15,
        windScale: 0.85,
        bendPower: 1.8,
        anchorMode: 'top',
      },
      warpRig: {
        neckPivotX: 312,
        neckPivotY: 238,
        headCenterX: 302,
        headCenterY: 168,
        headRadiusX: 84,
        headRadiusY: 88,
        groundY: 880,
        tailRootX: 222,
        tailRootY: 690,
      },
    }),
    makeLayer({ id: 'blush', name: '脸颊腮红 Blush', filename: '10_blush.png', role: 'blush', zIndex: 20 }),
    makeLayer({ id: 'eye_white_l', name: '左眼眶遮罩 Sclera L', filename: '04_eye_white_l.png', role: 'eye_white_l', zIndex: 22, opacity: 0.25 }),
    makeLayer({ id: 'eye_white_r', name: '右眼眶遮罩 Sclera R', filename: '05_eye_white_r.png', role: 'eye_white_r', zIndex: 23, opacity: 0.25 }),
    makeLayer({ id: 'iris_l', name: '左粉红瞳孔 Iris L', filename: '06_iris_l.png', role: 'iris_l', zIndex: 26 }),
    makeLayer({ id: 'iris_r', name: '右琥珀瞳孔 Iris R', filename: '07_iris_r.png', role: 'iris_r', zIndex: 27 }),
    makeLayer({ id: 'eye_closed_l', name: '左闭眼 Closed L', filename: '08_eye_closed_l.png', role: 'eye_closed_l', zIndex: 30 }),
    makeLayer({ id: 'eye_closed_r', name: '右闭眼 Closed R', filename: '09_eye_closed_r.png', role: 'eye_closed_r', zIndex: 31 }),
    makeLayer({ id: 'mouth_smile', name: '开心微笑 Smile', filename: '11_mouth_smile.png', role: 'mouth_smile', zIndex: 34 }),
    makeLayer({ id: 'mouth_open', name: '说话张嘴 Mouth Open', filename: '12_mouth_open.png', role: 'mouth_open', zIndex: 35 }),
    makeLayer({ id: 'mouth_surprised', name: '惊讶嘴 Surprised', filename: '13_mouth_surprised.png', role: 'mouth_surprised', zIndex: 36 }),
    makeLayer({ id: 'star_l', name: '左浮空星芒 Star L', filename: '01_star_l.png', role: 'floating', zIndex: 50, attachTo: 'root' }),
    makeLayer({ id: 'star_r', name: '右浮空星芒 Star R', filename: '02_star_r.png', role: 'floating', zIndex: 51, attachTo: 'root' }),
  ],
};

const NANO_BANANA_GUIDE = `# 星瞳猫娘 · Astral Neko — Nano Banana 精细拆图升级指南

当前工作室中已经用原画直接驱动了 **眨眼 / 异色瞳追视 / 声控张嘴 / 歪头 / 长发飘带猫尾摆动 / 浮空星**。
如果后续想升级成**零瑕疵、大角度转头也不穿帮**的商业级 Live2D 分层，可用 Nano Banana 按以下部件单独拆图并直接在工作室左侧面板「替换此图层 PNG」：

1. **\`01_hair_back.png\`（后发）**：保留所有紫粉长发背影部分，移除身体、脸、前发与猫耳。
2. **\`02_tail.png\`（猫尾）**：单独提取蓝色渐变蓬松猫尾，补全腿部后方遮挡。
3. **\`03_body.png\`（身体与服装）**：保留服装、双腿、靴子，补全被长发与飘带遮住的肩膀和裙摆边缘。
4. **\`04_head.png\`（脸部与猫耳）**：单独提取头部皮肤与猫耳，移除眼睛、嘴巴、刘海。
5. **\`05_hair_front.png\`（刘海与星芒发卡）**：单独提取遮住额头的碎发刘海与星芒发饰。
6. **\`06_ribbon_l.png\` / \`07_ribbon_r.png\`（左右挂星飘带）**：拆成独立图层，可获得更大的摆幅与防穿帮效果。

> 建议全部保持 \`599 × 1024\`（或统一等比放大至 \`1198 × 2048\`）同画布透明 PNG 导出。
`;

await fs.mkdir(ASSETS_DIR, { recursive: true });
for (const [filename, svg] of Object.entries(overlays)) {
  await fs.writeFile(path.join(ASSETS_DIR, filename), renderPng(svg));
}
await fs.writeFile(
  path.join(AVATAR_DIR, 'avatar.json'),
  JSON.stringify(STARCAT_PROJECT, null, 2),
  'utf-8',
);
await fs.writeFile(path.join(AVATAR_DIR, 'NANO_BANANA_GUIDE.md'), NANO_BANANA_GUIDE, 'utf-8');
console.log('Generated Starcat overlays, avatar.json, and NANO_BANANA_GUIDE.md');
