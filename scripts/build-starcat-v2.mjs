import fs from 'node:fs/promises';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const W = 1198;
const H = 2048;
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
    <stop offset="0%" stop-color="#FB7185" stop-opacity="0.6"/>
    <stop offset="60%" stop-color="#FDA4AF" stop-opacity="0.24"/>
    <stop offset="100%" stop-color="#FDA4AF" stop-opacity="0"/>
  </radialGradient>
`;

const vectors = {
  '04_eye_white_l.png': svgDoc(`
    <ellipse cx="554" cy="382" rx="27" ry="23" transform="rotate(-15 554 382)" fill="#FFFFFF" opacity="0.92"/>
  `, DEFS),

  '05_eye_white_r.png': svgDoc(`
    <ellipse cx="658" cy="342" rx="29" ry="25" transform="rotate(-15 658 342)" fill="#FFFFFF" opacity="0.92"/>
  `, DEFS),

  '08_eye_highlight_l.png': svgDoc(`
    <g transform="rotate(-15 560 382)">
      <circle cx="550" cy="372" r="5.0" fill="#FFFFFF"/>
      <circle cx="567" cy="390" r="2.6" fill="#FFF1F2"/>
    </g>
  `, DEFS),

  '09_eye_highlight_r.png': svgDoc(`
    <g transform="rotate(-15 654 342)">
      <circle cx="644" cy="332" r="5.2" fill="#FFFFFF"/>
      <circle cx="662" cy="350" r="2.7" fill="#FEF3C7"/>
    </g>
  `, DEFS),

  '10_eye_closed_l.png': svgDoc(`
    <g transform="rotate(-15 552 382)">
      <ellipse cx="552" cy="382" rx="38" ry="30" fill="url(#skinPatchL)"/>
      <path d="M 520 382 Q 552 400 584 380" fill="none" stroke="#3D2138" stroke-width="6.4" stroke-linecap="round"/>
      <path d="M 520 382 L 508 376" stroke="#3D2138" stroke-width="4" stroke-linecap="round"/>
    </g>
  `, DEFS),

  '11_eye_closed_r.png': svgDoc(`
    <g transform="rotate(-15 658 342)">
      <ellipse cx="658" cy="342" rx="40" ry="32" fill="url(#skinPatchR)"/>
      <path d="M 624 342 Q 658 360 692 340" fill="none" stroke="#3D2138" stroke-width="6.4" stroke-linecap="round"/>
      <path d="M 692 340 L 704 334" stroke="#3D2138" stroke-width="4" stroke-linecap="round"/>
    </g>
  `, DEFS),

  '12_blush.png': svgDoc(`
    <ellipse cx="544" cy="412" rx="32" ry="17" transform="rotate(-15 544 412)" fill="url(#blushGrad)"/>
    <ellipse cx="668" cy="374" rx="32" ry="17" transform="rotate(-15 668 374)" fill="url(#blushGrad)"/>
  `, DEFS),

  '13_mouth_smile.png': svgDoc(`
    <g transform="rotate(-15 618 414)">
      <ellipse cx="618" cy="414" rx="26" ry="16" fill="url(#mouthPatch)"/>
      <path d="M 601 411 Q 618 424 635 411" fill="none" stroke="#8C5355" stroke-width="3.2" stroke-linecap="round"/>
    </g>
  `, DEFS),

  '14_mouth_open.png': svgDoc(`
    <g transform="rotate(-15 618 413)">
      <ellipse cx="618" cy="415" rx="26" ry="20" fill="url(#mouthPatch)"/>
      <path d="M 603 409 Q 618 412 633 409 C 633 425, 626 431, 618 431 C 610 431, 603 425, 603 409 Z"
            fill="#B54B59" stroke="#8C5355" stroke-width="1.9"/>
      <path d="M 608 422 Q 618 418 628 422 C 624 429, 612 429, 608 422 Z" fill="#FDA4AF"/>
      <path d="M 607 411 Q 618 413 629 411 L 627 414 Q 618 416 609 414 Z" fill="#FFFFFF"/>
    </g>
  `, DEFS),

  '15_mouth_surprised.png': svgDoc(`
    <g transform="rotate(-15 618 414)">
      <ellipse cx="618" cy="415" rx="26" ry="20" fill="url(#mouthPatch)"/>
      <ellipse cx="618" cy="417" rx="8.5" ry="10" fill="#B54B59" stroke="#8C5355" stroke-width="1.9"/>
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

const STARCAT_V2_PROJECT = {
  id: 'singular-starcat',
  name: '星瞳猫娘 · Astral Neko (2x 高清版)',
  description: '2x 超清原画驱动：3 节 S 型发丝/飘带/猫尾链式物理 + 异色瞳追视与高光果冻 + 连续眨眼与口型 + 半身/全身双机位。',
  version: 2,
  canvasWidth: W,
  canvasHeight: H,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  animation: {
    enabled: true,
    speed: 1.0,
    breathingAmp: 1.1,
    headTurnRange: 1.05,
    eyeTrackRange: 1.05,
    blinkRate: 1.0,
    hairPhysicsAmp: 1.15,
    mouseFollow: true,
    autoBlink: true,
    lipSyncGain: 1.4,
    lipSyncMode: 'off',
    webcamTracking: false,
    cameraPreset: 'bust',
  },
  layers: [
    makeLayer({
      id: 'body_full',
      name: '2x 原画主体 Body & Hair',
      filename: '03_body_full.png',
      role: 'full_character',
      zIndex: 10,
      attachTo: 'body',
      meshSegmentsX: 32,
      meshSegmentsY: 44,
      physics: {
        enabled: true,
        stiffness: 88,
        damping: 8.2,
        gravity: 0.3,
        swayAmp: 1.2,
        windScale: 0.9,
        bendPower: 1.8,
        anchorMode: 'top',
      },
      warpRig: {
        neckPivotX: 624,
        neckPivotY: 476,
        headCenterX: 604,
        headCenterY: 336,
        headRadiusX: 168,
        headRadiusY: 176,
        groundY: 1760,
        tailRootX: 444,
        tailRootY: 1380,
      },
    }),
    makeLayer({ id: 'blush', name: '脸颊腮红 Blush', filename: '12_blush.png', role: 'blush', zIndex: 20 }),
    makeLayer({ id: 'eye_white_l', name: '左眼眶遮罩 Sclera L', filename: '04_eye_white_l.png', role: 'eye_white_l', zIndex: 22, opacity: 0.22 }),
    makeLayer({ id: 'eye_white_r', name: '右眼眶遮罩 Sclera R', filename: '05_eye_white_r.png', role: 'eye_white_r', zIndex: 23, opacity: 0.22 }),
    makeLayer({ id: 'iris_l', name: '左粉红瞳孔 Iris L', filename: '06_iris_l.png', role: 'iris_l', zIndex: 26 }),
    makeLayer({ id: 'iris_r', name: '右琥珀瞳孔 Iris R', filename: '07_iris_r.png', role: 'iris_r', zIndex: 27 }),
    makeLayer({ id: 'eye_highlight_l', name: '左眼高光 Highlight L', filename: '08_eye_highlight_l.png', role: 'eye_highlight_l', zIndex: 28 }),
    makeLayer({ id: 'eye_highlight_r', name: '右眼高光 Highlight R', filename: '09_eye_highlight_r.png', role: 'eye_highlight_r', zIndex: 29 }),
    makeLayer({ id: 'eye_closed_l', name: '左闭眼 Closed L', filename: '10_eye_closed_l.png', role: 'eye_closed_l', zIndex: 30 }),
    makeLayer({ id: 'eye_closed_r', name: '右闭眼 Closed R', filename: '11_eye_closed_r.png', role: 'eye_closed_r', zIndex: 31 }),
    makeLayer({ id: 'mouth_smile', name: '开心微笑 Smile', filename: '13_mouth_smile.png', role: 'mouth_smile', zIndex: 34 }),
    makeLayer({ id: 'mouth_open', name: '说话张嘴 Mouth Open', filename: '14_mouth_open.png', role: 'mouth_open', zIndex: 35 }),
    makeLayer({ id: 'mouth_surprised', name: '惊讶嘴 Surprised', filename: '15_mouth_surprised.png', role: 'mouth_surprised', zIndex: 36 }),
    makeLayer({ id: 'star_l', name: '左浮空星芒 Star L', filename: '01_star_l.png', role: 'floating', zIndex: 50, attachTo: 'root' }),
    makeLayer({ id: 'star_r', name: '右浮空星芒 Star R', filename: '02_star_r.png', role: 'floating', zIndex: 51, attachTo: 'root' }),
  ],
};

await fs.mkdir(ASSETS_DIR, { recursive: true });
for (const [filename, svg] of Object.entries(vectors)) {
  await fs.writeFile(path.join(ASSETS_DIR, filename), renderPng(svg));
}
await fs.writeFile(
  path.join(AVATAR_DIR, 'avatar.json'),
  JSON.stringify(STARCAT_V2_PROJECT, null, 2),
  'utf-8',
);
console.log('Generated seamless Starcat v2 (1198x2048, 15 layers)');
