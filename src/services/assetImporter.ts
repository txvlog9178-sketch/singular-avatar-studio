import { readPsd, type Layer as PsdLayer } from 'ag-psd';
import { unzipSync } from 'fflate';
import {
  DEFAULT_ANIMATION_SETTINGS,
  DEFAULT_PHYSICS_CONFIG,
  type AttachTarget,
  type AvatarProject,
  type LayerConfig,
  type LayerRole,
} from '../types/avatar';

export interface ImportedAssetItem {
  filename: string;
  dataUrl: string;
  role: LayerRole;
  displayName: string;
  width: number;
  height: number;
}

export interface ImportBundleResult {
  suggestedName: string;
  canvasWidth: number;
  canvasHeight: number;
  existingConfig?: AvatarProject;
  items: ImportedAssetItem[];
}

/**
 * Classifies a filename or PSD layer name into a semantic Avatar LayerRole.
 * Supports both English and Chinese naming conventions.
 */
export function classifyLayerRole(rawName: string): LayerRole {
  const name = rawName
    .toLowerCase()
    .replace(/\.png$/i, '')
    .replace(/^\d+[_-\s]*/, '');

  const isRight = /(_r\b|\bright\b|右)/.test(name);

  if (/(hair_back|back_hair|后发|长发)/.test(name)) return 'hair_back';
  if (/(hair_side|side_hair|侧发|鬓角)/.test(name)) {
    return isRight ? 'hair_side_r' : 'hair_side_l';
  }
  if (/(hair_front|front_hair|bangs|刘海|前发|呆毛|ahoge)/.test(name)) return 'hair_front';
  if (/(earring|耳饰|耳环|吊坠)/.test(name)) {
    return isRight ? 'earring_r' : 'earring_l';
  }
  if (/(eye_white|sclera|眼白)/.test(name)) {
    return isRight ? 'eye_white_r' : 'eye_white_l';
  }
  if (/(iris|pupil|eyeball|瞳孔|眼球|虹膜)/.test(name)) {
    return isRight ? 'iris_r' : 'iris_l';
  }
  if (/(highlight|catchlight|高光)/.test(name)) {
    return isRight ? 'eye_highlight_r' : 'eye_highlight_l';
  }
  if (/(cat_ear|猫耳)/.test(name)) {
    return isRight ? 'cat_ear_r' : 'cat_ear_l';
  }
  if (/(ahoge|呆毛)/.test(name)) return 'ahoge';
  if (/(tail|尾巴|猫尾)/.test(name)) return 'tail';
  if (/(ribbon|飘带)/.test(name)) {
    return isRight ? 'ribbon_r' : 'ribbon_l';
  }
  if (/(eye_closed|closed_eye|闭眼|眯眼)/.test(name)) {
    return isRight ? 'eye_closed_r' : 'eye_closed_l';
  }
  if (/(eye_happy|happy_eye|笑眼)/.test(name)) {
    return isRight ? 'eye_happy_r' : 'eye_happy_l';
  }
  if (/(eyelid|lash|眼皮|眼睑|睫毛)/.test(name)) {
    return isRight ? 'eyelid_r' : 'eyelid_l';
  }
  if (/(eyes|eye|眼睛|双眼)/.test(name)) return 'eyes';
  if (/(brow|eyebrow|眉毛|眉)/.test(name)) {
    return isRight ? 'brow_r' : 'brow_l';
  }
  if (/(mouth_surprised|surprised|惊讶嘴)/.test(name)) return 'mouth_surprised';
  if (/(mouth_open|open_mouth|张嘴|开口)/.test(name)) return 'mouth_open';
  if (/(mouth_smile|smile|微笑|笑嘴)/.test(name)) return 'mouth_smile';
  if (/(mouth_closed|closed_mouth|闭嘴)/.test(name)) return 'mouth_closed';
  if (/(mouth|lip|嘴|嘴巴|口型)/.test(name)) return 'mouth';
  if (/(blush|cheek|腮红|红晕)/.test(name)) return 'blush';
  if (/(arm|hand|手臂|左手|右手)/.test(name)) {
    return isRight ? 'arm_r' : 'arm_l';
  }
  if (/(neck|脖子|颈)/.test(name)) return 'neck';
  if (/(head|face|脸|头部|头)/.test(name)) return 'head';
  if (/(body|torso|clothes|outfit|身体|躯干|衣服|服装)/.test(name)) return 'body';
  if (/(accessory|hairpin|ribbon|cat_ear|ear|头饰|发卡|饰品|蝴蝶结|耳机)/.test(name)) {
    return 'accessory';
  }
  return 'custom';
}

interface RolePreset {
  zIndex: number;
  depth: number;
  attachTo: AttachTarget;
  physicsEnabled: boolean;
  swayAmp: number;
  stiffness: number;
  damping: number;
  anchorMode: 'top' | 'bottom' | 'center';
}

const ROLE_PRESETS: Record<LayerRole, RolePreset> = {
  hair_back: { zIndex: 10, depth: 0.15, attachTo: 'head', physicsEnabled: true, swayAmp: 1.25, stiffness: 80, damping: 8.5, anchorMode: 'top' },
  body: { zIndex: 20, depth: 0.25, attachTo: 'body', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  arm_l: { zIndex: 22, depth: 0.28, attachTo: 'body', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'top' },
  arm_r: { zIndex: 24, depth: 0.28, attachTo: 'body', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'top' },
  neck: { zIndex: 30, depth: 0.35, attachTo: 'body', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  head: { zIndex: 40, depth: 0.55, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  blush: { zIndex: 42, depth: 0.62, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eye_white_l: { zIndex: 44, depth: 0.65, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eye_white_r: { zIndex: 45, depth: 0.65, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  iris_l: { zIndex: 46, depth: 0.66, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  iris_r: { zIndex: 47, depth: 0.66, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eye_highlight_l: { zIndex: 47, depth: 0.67, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eye_highlight_r: { zIndex: 47, depth: 0.67, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eyelid_l: { zIndex: 48, depth: 0.68, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eyelid_r: { zIndex: 49, depth: 0.68, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eye_closed_l: { zIndex: 50, depth: 0.68, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eye_closed_r: { zIndex: 51, depth: 0.68, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eye_happy_l: { zIndex: 52, depth: 0.68, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eye_happy_r: { zIndex: 53, depth: 0.68, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  eyes: { zIndex: 50, depth: 0.68, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  brow_l: { zIndex: 54, depth: 0.72, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  brow_r: { zIndex: 55, depth: 0.72, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  mouth_closed: { zIndex: 56, depth: 0.7, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  mouth_smile: { zIndex: 57, depth: 0.7, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  mouth_open: { zIndex: 58, depth: 0.7, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  mouth_surprised: { zIndex: 59, depth: 0.7, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  mouth: { zIndex: 56, depth: 0.7, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  earring_l: { zIndex: 62, depth: 0.74, attachTo: 'head', physicsEnabled: true, swayAmp: 1.45, stiffness: 145, damping: 7.5, anchorMode: 'top' },
  earring_r: { zIndex: 63, depth: 0.74, attachTo: 'head', physicsEnabled: true, swayAmp: 1.45, stiffness: 145, damping: 7.5, anchorMode: 'top' },
  hair_side_l: { zIndex: 70, depth: 0.82, attachTo: 'head', physicsEnabled: true, swayAmp: 1.2, stiffness: 95, damping: 9.0, anchorMode: 'top' },
  hair_side_r: { zIndex: 71, depth: 0.82, attachTo: 'head', physicsEnabled: true, swayAmp: 1.2, stiffness: 95, damping: 9.0, anchorMode: 'top' },
  hair_front: { zIndex: 80, depth: 0.92, attachTo: 'head', physicsEnabled: true, swayAmp: 0.75, stiffness: 125, damping: 11.0, anchorMode: 'top' },
  cat_ear_l: { zIndex: 82, depth: 0.78, attachTo: 'head', physicsEnabled: true, swayAmp: 0.9, stiffness: 165, damping: 8.5, anchorMode: 'bottom' },
  cat_ear_r: { zIndex: 83, depth: 0.78, attachTo: 'head', physicsEnabled: true, swayAmp: 0.9, stiffness: 165, damping: 8.5, anchorMode: 'bottom' },
  ahoge: { zIndex: 84, depth: 0.85, attachTo: 'head', physicsEnabled: true, swayAmp: 1.25, stiffness: 155, damping: 7.5, anchorMode: 'bottom' },
  tail: { zIndex: 8, depth: 0.12, attachTo: 'body', physicsEnabled: true, swayAmp: 1.35, stiffness: 85, damping: 8.0, anchorMode: 'top' },
  ribbon_l: { zIndex: 18, depth: 0.25, attachTo: 'body', physicsEnabled: true, swayAmp: 1.3, stiffness: 95, damping: 8.0, anchorMode: 'top' },
  ribbon_r: { zIndex: 19, depth: 0.25, attachTo: 'body', physicsEnabled: true, swayAmp: 1.3, stiffness: 95, damping: 8.0, anchorMode: 'top' },
  accessory: { zIndex: 85, depth: 0.9, attachTo: 'head', physicsEnabled: true, swayAmp: 1.0, stiffness: 140, damping: 8.5, anchorMode: 'bottom' },
  floating: { zIndex: 88, depth: 0.85, attachTo: 'root', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
  full_character: { zIndex: 10, depth: 0.5, attachTo: 'body', physicsEnabled: true, swayAmp: 1.1, stiffness: 90, damping: 8.5, anchorMode: 'top' },
  custom: { zIndex: 90, depth: 0.5, attachTo: 'head', physicsEnabled: false, swayAmp: 0, stiffness: 110, damping: 10, anchorMode: 'center' },
};

export function buildLayerConfigFromRole(
  filename: string,
  displayName: string,
  role: LayerRole,
  orderFallback = 0,
): LayerConfig {
  const preset = ROLE_PRESETS[role];
  const baseId = filename
    .replace(/\.png$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_');

  return {
    id: `${baseId}_${orderFallback}`,
    name: displayName,
    filename,
    role,
    visible: true,
    zIndex: preset.zIndex + orderFallback,
    opacity: 1,
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    depth: preset.depth,
    attachTo: preset.attachTo,
    meshSegmentsX: preset.physicsEnabled ? 12 : 10,
    meshSegmentsY: preset.physicsEnabled ? 16 : 10,
    physics: {
      ...DEFAULT_PHYSICS_CONFIG,
      enabled: preset.physicsEnabled,
      stiffness: preset.stiffness,
      damping: preset.damping,
      swayAmp: preset.swayAmp,
      anchorMode: preset.anchorMode,
    },
  };
}

export function buildProjectFromImport(
  name: string,
  bundle: ImportBundleResult,
): AvatarProject {
  if (bundle.existingConfig) {
    return {
      ...bundle.existingConfig,
      name: name || bundle.existingConfig.name,
      updatedAt: new Date().toISOString(),
    };
  }

  const layers = bundle.items.map((item, index) =>
    buildLayerConfigFromRole(item.filename, item.displayName, item.role, index),
  );
  layers.sort((a, b) => a.zIndex - b.zIndex);

  return {
    id: '',
    name: name || bundle.suggestedName,
    description: `导入自本地素材 (${layers.length} 个图层)`,
    version: 1,
    canvasWidth: bundle.canvasWidth || 1024,
    canvasHeight: bundle.canvasHeight || 1280,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    layers,
    animation: { ...DEFAULT_ANIMATION_SETTINGS },
  };
}

function sanitizePngFilename(raw: string, index: number): string {
  const base = raw
    .replace(/^.*[\\/]/, '')
    .replace(/\.png$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const prefix = String(index + 1).padStart(2, '0');
  return `${prefix}_${base || 'layer'}.png`;
}

export async function fileToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function measureDataUrlImage(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 1024, height: img.naturalHeight || 1280 });
    img.onerror = () => resolve({ width: 1024, height: 1280 });
    img.src = dataUrl;
  });
}

function collectPsdLeafLayers(layers: PsdLayer[] | undefined, acc: PsdLayer[] = []): PsdLayer[] {
  if (!layers) return acc;
  for (const layer of layers) {
    if (layer.children && layer.children.length > 0) {
      collectPsdLeafLayers(layer.children, acc);
    } else if (layer.canvas && !layer.hidden) {
      acc.push(layer);
    }
  }
  return acc;
}

export async function parsePsdFile(file: File): Promise<ImportBundleResult> {
  const buffer = await file.arrayBuffer();
  const psd = readPsd(buffer);
  const cw = psd.width || 1024;
  const ch = psd.height || 1280;
  const leaves = collectPsdLeafLayers(psd.children);

  const items: ImportedAssetItem[] = [];
  for (let i = 0; i < leaves.length; i++) {
    const layer = leaves[i];
    if (!layer.canvas) continue;

    // Composite onto full-canvas transparent PNG so every layer shares exact alignment
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = cw;
    fullCanvas.height = ch;
    const ctx = fullCanvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(layer.canvas, layer.left || 0, layer.top || 0);
    }

    const dataUrl = fullCanvas.toDataURL('image/png');
    const rawName = layer.name || `layer_${i + 1}`;
    const role = classifyLayerRole(rawName);
    const filename = sanitizePngFilename(rawName, i);
    items.push({
      filename,
      dataUrl,
      role,
      displayName: rawName,
      width: cw,
      height: ch,
    });
  }

  return {
    suggestedName: file.name.replace(/\.psd$/i, ''),
    canvasWidth: cw,
    canvasHeight: ch,
    items,
  };
}

export async function parseZipFile(file: File): Promise<ImportBundleResult> {
  const buffer = new Uint8Array(await file.arrayBuffer());
  const entries = unzipSync(buffer);

  let existingConfig: AvatarProject | undefined;
  const configEntry = Object.keys(entries).find((k) => k.endsWith('avatar.json'));
  if (configEntry) {
    try {
      const text = new TextDecoder().decode(entries[configEntry]);
      existingConfig = JSON.parse(text);
    } catch {
      existingConfig = undefined;
    }
  }

  const pngKeys = Object.keys(entries)
    .filter((k) => k.toLowerCase().endsWith('.png') && !k.startsWith('__MACOSX'))
    .sort();

  const items: ImportedAssetItem[] = [];
  let cw = existingConfig?.canvasWidth || 1024;
  let ch = existingConfig?.canvasHeight || 1280;

  for (let i = 0; i < pngKeys.length; i++) {
    const key = pngKeys[i];
    const baseName = key.replace(/^.*[\\/]/, '');
    const rawBytes = new Uint8Array(entries[key]);
    const blob = new Blob([rawBytes], { type: 'image/png' });
    const dataUrl = await fileToDataUrl(blob);
    const dims = await measureDataUrlImage(dataUrl);
    if (i === 0 && !existingConfig) {
      cw = dims.width;
      ch = dims.height;
    }

    items.push({
      filename: existingConfig ? baseName : sanitizePngFilename(baseName, i),
      dataUrl,
      role: classifyLayerRole(baseName),
      displayName: baseName.replace(/\.png$/i, ''),
      width: dims.width,
      height: dims.height,
    });
  }

  return {
    suggestedName: existingConfig?.name || file.name.replace(/(\.singular)?\.zip$/i, ''),
    canvasWidth: cw,
    canvasHeight: ch,
    existingConfig,
    items,
  };
}

export async function parseImageFiles(files: File[]): Promise<ImportBundleResult> {
  const pngs = files
    .filter((f) => f.name.toLowerCase().endsWith('.png'))
    .sort((a, b) => a.name.localeCompare(b.name));

  const items: ImportedAssetItem[] = [];
  let cw = 1024;
  let ch = 1280;

  for (let i = 0; i < pngs.length; i++) {
    const file = pngs[i];
    const dataUrl = await fileToDataUrl(file);
    const dims = await measureDataUrlImage(dataUrl);
    if (i === 0) {
      cw = dims.width;
      ch = dims.height;
    }
    const baseName = file.name.replace(/\.png$/i, '');
    items.push({
      filename: sanitizePngFilename(file.name, i),
      dataUrl,
      role: classifyLayerRole(baseName),
      displayName: baseName,
      width: dims.width,
      height: dims.height,
    });
  }

  return {
    suggestedName: 'New Avatar',
    canvasWidth: cw,
    canvasHeight: ch,
    items,
  };
}
