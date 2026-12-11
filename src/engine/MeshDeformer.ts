import type { ContentBounds, LayerConfig, RigState, WarpRigConfig } from '../types/avatar';
import { sampleChainWave, sampleOrganicBreath } from './SpringPhysics';

export interface HeadOverlayTransform {
  pivotX: number;
  pivotY: number;
  x: number;
  y: number;
  rotation: number;
}

export interface MeshDeformParams {
  layer: LayerConfig;
  restPositions: Float32Array;
  verticesX: number;
  verticesY: number;
  width: number;
  height: number;
  bounds: ContentBounds;
  rig: RigState;
  chainSamples: [number, number, number];
  windOffset: number;
  physicsAmp: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function computeHeadOverlayTransform(
  _rig: RigState,
  warp: WarpRigConfig,
): HeadOverlayTransform {
  // Whole-character tilt/lean/sway/hop/peek is applied uniformly on characterPivot
  // so 03_body_full.png and all facial overlays stay mathematically 0.00px locked.
  return {
    pivotX: warp.neckPivotX,
    pivotY: warp.neckPivotY,
    x: warp.neckPivotX,
    y: warp.neckPivotY,
    rotation: 0,
  };
}

/**
 * Computes live vertex positions for a PixiJS MeshPlane from its rest grid
 * and opaque content bounds. Supports 3-segment S-curve physics, true 2.5D
 * spherical head perspective, continuous eyelid squash blink, and mouth morphing.
 */
export function deformMeshVertices(
  outPositions: Float32Array,
  params: MeshDeformParams,
): void {
  const {
    layer,
    restPositions,
    verticesX,
    verticesY,
    bounds,
    rig,
    chainSamples,
    windOffset,
    physicsAmp,
  } = params;

  const totalVerts = verticesX * verticesY;
  const boundH = Math.max(bounds.height, 1);
  const boundW = Math.max(bounds.width, 1);

  if (layer.role === 'full_character' && layer.warpRig) {
    deformFullCharacterMesh(outPositions, params, layer.warpRig);
    return;
  }

  const isPhysicsPart = layer.physics.enabled;
  const isHead = layer.role === 'head';
  const isBody = layer.role === 'body';
  const isEyes = layer.role === 'eyes';
  const isMouth = layer.role === 'mouth' || layer.role === 'mouth_open';
  const isIris = layer.role === 'iris_l' || layer.role === 'iris_r';
  const isHighlight = layer.role === 'eye_highlight_l' || layer.role === 'eye_highlight_r';
  const isEyeSquashPart =
    layer.role === 'eye_white_l' ||
    layer.role === 'eye_white_r' ||
    layer.role === 'iris_l' ||
    layer.role === 'iris_r' ||
    layer.role === 'eye_highlight_l' ||
    layer.role === 'eye_highlight_r' ||
    layer.role === 'eyelid_l' ||
    layer.role === 'eyelid_r';
  const isCatEarL = layer.role === 'cat_ear_l';
  const isCatEarR = layer.role === 'cat_ear_r';
  const isTail = layer.role === 'tail';

  const bendPower = layer.physics.bendPower || 1.75;
  const swayGain = 30 * (layer.physics.swayAmp || 1) * physicsAmp;
  const windPx = windOffset * 7.5 * (layer.physics.windScale || 0.6) * physicsAmp;
  const breath = sampleOrganicBreath(rig.breathPhase);

  const isLeftEye =
    layer.role === 'eye_white_l' ||
    layer.role === 'iris_l' ||
    layer.role === 'eye_highlight_l' ||
    layer.role === 'eyelid_l';
  const blinkVal = isLeftEye ? rig.blinkL : rig.blinkR;
  const eyeSideSign = isLeftEye ? -1 : 1;

  for (let i = 0; i < totalVerts; i++) {
    const idx = i * 2;
    const rx = restPositions[idx];
    const ry = restPositions[idx + 1];

    let dx = 0;
    let dy = 0;

    const u = clamp01((rx - bounds.minX) / boundW);
    const v = clamp01((ry - bounds.minY) / boundH);

    // 1. 3-Segment S-Curve Soft-Body Physics (Hair, Bangs, Ribbons, Earrings, Ahoge, Tail)
    if (isPhysicsPart) {
      const t = layer.physics.anchorMode === 'bottom' ? 1 - v : v;
      const chainAngle = sampleChainWave(t, chainSamples);
      const swayPx = chainAngle * swayGain;
      const tipWeight = Math.pow(t, bendPower);

      if (isTail) {
        const happyBoost =
          rig.expression === 'happy' || rig.activeMotion === 'headpat' ? 1.65 : 1.0;
        const wag = Math.sin(rig.time * 2.35 * happyBoost - t * 1.8) * 26 * happyBoost * physicsAmp;
        dx += (swayPx * 0.7 + wag + windPx) * Math.pow(t, 1.35);
        dy += Math.cos(rig.time * 4.7 * happyBoost) * 4 * t * happyBoost;
      } else if (isCatEarL || isCatEarR) {
        const twitch = isCatEarL ? rig.earTwitchL : rig.earTwitchR;
        const earBend = (swayPx * 0.45 + twitch * 16) * Math.pow(t, 1.4);
        dx += earBend;
        dy += Math.abs(earBend) * 0.15;
      } else {
        const silkRipple =
          Math.sin(rig.time * 2.2 + t * 3.2) * 3.4 * (layer.physics.windScale || 0.6) * physicsAmp;
        dx += swayPx + (windPx + silkRipple) * tipWeight;
        dy -= Math.abs(swayPx) * 0.12 * tipWeight;
      }
    }

    // 2. True 2.5D Spherical Head Perspective Projection + Jaw Drop
    if (isHead) {
      const nx = (rx - bounds.centerX) / (boundW * 0.5);
      const ny = (ry - bounds.centerY) / (boundH * 0.5);
      const zSphere = Math.sqrt(Math.max(0.08, 1 - 0.5 * (nx * nx + ny * ny)));
      dx += rig.headYaw * (18 * zSphere - 4 * Math.abs(nx));
      dy += rig.headPitch * (13 * zSphere) + nx * rig.headYaw * 4.5;
      if (ny > 0.25) {
        dy += rig.jawDrop * smoothstep(0.25, 0.95, ny);
      }
    }

    // 3. Organic Body Breathing Expansion
    if (isBody) {
      const upperWeight = Math.max(0, 1 - v * 1.15);
      dy -= breath * 4.5 * upperWeight;
      dx += (u - 0.5) * breath * 3.8 * upperWeight;
    }

    // 4. Continuous Eyelid Mesh Squash Blink + Perspective Narrowing
    if (isEyeSquashPart) {
      const closePivotY = bounds.minY + boundH * 0.68;
      const squashY = 1 - blinkVal * 0.92;
      dy += (ry - closePivotY) * (squashY - 1);
      // Slight far-eye perspective narrowing on head turn
      const perspX = 1 - Math.max(0, rig.headYaw * eyeSideSign) * 0.14;
      dx += (rx - bounds.centerX) * (perspX - 1);
    }

    // 5. Combined Eyes Fallback
    if (isEyes) {
      const cy = ry - bounds.centerY;
      const blinkScale = 1 - rig.blinkL * 0.88;
      dy += cy * (blinkScale - 1);
      dx += rig.eyeX * 3.5;
      dy += rig.eyeY * 2.5;
    }

    // 6. Continuous Mouth Morphing (zero hard cut)
    if (isMouth) {
      const cx = rx - bounds.centerX;
      const cy = ry - bounds.centerY;
      const openScaleY = 0.35 + rig.mouthOpen * 1.35;
      const openScaleX = 0.92 - rig.mouthOpen * 0.1 + rig.mouthSmile * 0.14 + rig.mouthWide * 0.15;
      dx += cx * (openScaleX - 1);
      dy += cy * (openScaleY - 1);
      // Gentle smile corner lift
      dy -= rig.mouthSmile * Math.pow(Math.abs(u - 0.5) * 2, 1.6) * 3.2;
    }

    // 7. Iris & Highlight Jelly Gaze
    if (isIris) {
      dx += rig.eyeX * 1.5;
      dy += rig.eyeY * 1.0;
    }
    if (isHighlight) {
      dx += rig.eyeX * 2.0 + rig.eyeBounce * 1.1;
      dy += rig.eyeY * 1.4 - rig.eyeBounce * 2.4;
    }

    outPositions[idx] = rx + dx;
    outPositions[idx + 1] = ry + dy;
  }
}

function deformFullCharacterMesh(
  outPositions: Float32Array,
  params: MeshDeformParams,
  warp: WarpRigConfig,
): void {
  const { restPositions, verticesX, verticesY, rig, chainSamples, windOffset, physicsAmp, layer } =
    params;
  const totalVerts = verticesX * verticesY;
  const breath = sampleOrganicBreath(rig.breathPhase);

  // Scale reference: warp.groundY is 1760 on 2x (1198x2048) vs 880 on 1x
  const s = warp.groundY / 880;
  const swayGain = 42 * s * (layer.physics.swayAmp || 1) * physicsAmp;
  const windPx = windOffset * 12 * s * (layer.physics.windScale || 0.6) * physicsAmp;
  const happyFactor =
    rig.isPetting ||
    rig.expression === 'happy' ||
    rig.activeMotion === 'headpat' ||
    rig.activeMotion === 'happy_sway'
      ? 2.0
      : 1.0;

  for (let i = 0; i < totalVerts; i++) {
    const idx = i * 2;
    const rx = restPositions[idx];
    const ry = restPositions[idx + 1];

    const groundMask = 1 - smoothstep(warp.groundY - 120 * s, warp.groundY, ry);

    // Face-safe rigid mask: keep face, eyes, mouth & neck 100% rigid (0 vertex warp)
    // so facial overlays stay 0.00px locked and zero rubber-neck tearing occurs.
    const hnx = (rx - warp.headCenterX) / (warp.headRadiusX * 1.18);
    const hny = (ry - (warp.headCenterY + 18 * s)) / (warp.headRadiusY * 1.12);
    const faceSafeMask = smoothstep(0.85, 1.25, Math.hypot(hnx, hny));

    let dx = 0;
    let dy = 0;

    // 1. Cat-ear tips & ahoge wiggle strictly above crown (y < 122*s)
    const earWeight = 1 - smoothstep(68 * s, 122 * s, ry);
    if (earWeight > 0.001) {
      const twitch = rx < warp.headCenterX ? rig.earTwitchL : rig.earTwitchR;
      const earSway = sampleChainWave(0.65, chainSamples) * swayGain * 0.25 + twitch * 12 * s;
      dx += (earSway + windPx * 0.22) * earWeight;
      dy -= Math.abs(rig.bounceY) * 0.06 * earWeight;
    }

    // 2. Torso organic breathing strictly below chin (y > 260*s)
    const torsoX = 1 - smoothstep(95 * s, 165 * s, Math.abs(rx - 305 * s));
    const torsoY =
      smoothstep(255 * s, 305 * s, ry) *
      (1 - smoothstep(520 * s, 660 * s, ry));
    const torsoWeight = torsoX * torsoY * faceSafeMask;
    if (torsoWeight > 0.001) {
      dy -= breath * 7.5 * s * torsoWeight;
      dx += ((rx - 305 * s) / (110 * s)) * breath * 4.5 * s * torsoWeight;
    }

    // 3. 3-Segment S-Curve Flowing Left & Right Hair Cascades
    const leftHairMask =
      (1 - smoothstep(120 * s, 215 * s, rx)) *
      smoothstep(235 * s, 310 * s, ry) *
      (1 - smoothstep(560 * s, 650 * s, ry)) *
      faceSafeMask;
    const rightHairMask =
      smoothstep(375 * s, 455 * s, rx) *
      smoothstep(155 * s, 240 * s, ry) *
      (1 - smoothstep(580 * s, 665 * s, ry)) *
      faceSafeMask;

    if (leftHairMask > 0.001) {
      const lenT = clamp01((ry - 240 * s) / (360 * s));
      const chainSway = sampleChainWave(lenT, chainSamples) * swayGain;
      const wave = Math.sin(rig.time * 2.1 + lenT * 3.1) * 10 * s * physicsAmp;
      dx += (chainSway * 0.78 + windPx * lenT + wave * lenT) * leftHairMask;
      dy -= Math.abs(chainSway) * 0.1 * leftHairMask;
    }
    if (rightHairMask > 0.001) {
      const lenT = clamp01((ry - 165 * s) / (430 * s));
      const chainSway = sampleChainWave(lenT, chainSamples) * swayGain;
      const wave = Math.sin(rig.time * 2.0 + 0.9 + lenT * 3.1) * 10.5 * s * physicsAmp;
      dx += (chainSway * 0.78 + windPx * lenT + wave * lenT) * rightHairMask;
      dy -= Math.abs(chainSway) * 0.1 * rightHairMask;
    }

    // 4. 3-Segment Hanging Coat Ribbons (L & R)
    const leftRibbonMask =
      (1 - smoothstep(95 * s, 145 * s, rx)) *
      smoothstep(555 * s, 610 * s, ry) *
      (1 - smoothstep(775 * s, 815 * s, ry));
    const rightRibbonMask =
      smoothstep(450 * s, 500 * s, rx) *
      smoothstep(545 * s, 600 * s, ry) *
      (1 - smoothstep(795 * s, 830 * s, ry));
    if (leftRibbonMask > 0.001) {
      const t = clamp01((ry - 560 * s) / (220 * s));
      const swing =
        (sampleChainWave(t, chainSamples) * swayGain * 0.95 +
          Math.sin(rig.time * 2.3 + 0.4 - t * 1.4) * 12 * s * physicsAmp) *
        t;
      dx += swing * leftRibbonMask;
    }
    if (rightRibbonMask > 0.001) {
      const t = clamp01((ry - 550 * s) / (240 * s));
      const swing =
        (sampleChainWave(t, chainSamples) * swayGain * 0.95 +
          Math.sin(rig.time * 2.3 + 1.3 - t * 1.4) * 12 * s * physicsAmp) *
        t;
      dx += swing * rightRibbonMask;
    }

    // 5. 3-Segment Cat Tail Wagging
    const tailMask =
      (1 - smoothstep(205 * s, 250 * s, rx)) *
      smoothstep(650 * s, 700 * s, ry) *
      (1 - smoothstep(865 * s, 895 * s, ry));
    if (tailMask > 0.001) {
      const distFromRoot = clamp01(Math.hypot(rx - warp.tailRootX, ry - warp.tailRootY) / (195 * s));
      const chainSway = sampleChainWave(distFromRoot, chainSamples) * swayGain * 0.6;
      const wag = Math.sin(rig.time * 2.5 * happyFactor - distFromRoot * 1.5) * 22 * s * happyFactor * physicsAmp;
      dx += (wag + chainSway + windPx) * Math.pow(distFromRoot, 1.25) * tailMask;
      dy += Math.cos(rig.time * 5.0 * happyFactor) * 4.5 * s * distFromRoot * tailMask;
    }

    outPositions[idx] = rx + dx * groundMask;
    outPositions[idx + 1] = ry + dy * groundMask;
  }
}
