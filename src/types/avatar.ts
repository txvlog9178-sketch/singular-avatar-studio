export type LayerRole =
  | 'hair_back'
  | 'body'
  | 'arm_l'
  | 'arm_r'
  | 'neck'
  | 'head'
  | 'blush'
  | 'eye_white_l'
  | 'eye_white_r'
  | 'iris_l'
  | 'iris_r'
  | 'eye_highlight_l'
  | 'eye_highlight_r'
  | 'eyelid_l'
  | 'eyelid_r'
  | 'eye_closed_l'
  | 'eye_closed_r'
  | 'eye_happy_l'
  | 'eye_happy_r'
  | 'eyes'
  | 'brow_l'
  | 'brow_r'
  | 'mouth_closed'
  | 'mouth_smile'
  | 'mouth_open'
  | 'mouth_surprised'
  | 'mouth'
  | 'hair_side_l'
  | 'hair_side_r'
  | 'hair_front'
  | 'cat_ear_l'
  | 'cat_ear_r'
  | 'ahoge'
  | 'tail'
  | 'ribbon_l'
  | 'ribbon_r'
  | 'earring_l'
  | 'earring_r'
  | 'accessory'
  | 'floating'
  | 'full_character'
  | 'custom';

export type AttachTarget = 'body' | 'head' | 'root';
export type AnchorMode = 'top' | 'bottom' | 'center' | 'custom';
export type ExpressionId = 'idle' | 'happy' | 'surprised' | 'shy' | 'cool';
export type MotionId =
  | 'headpat'
  | 'poke'
  | 'tap'
  | 'nod'
  | 'bounce'
  | 'blink'
  | 'tilt_cute'
  | 'happy_sway'
  | 'curious_peek'
  | 'shy_fidget'
  | 'excited_hop'
  | 'cheerful_greet';
export type LipSyncMode = 'off' | 'mic' | 'simulate';
export type BackgroundMode = 'starlight' | 'grid' | 'checker' | 'transparent' | 'green' | 'blue';
export type CameraPreset = 'full' | 'bust';
export type HoverZone = 'none' | 'head' | 'star_l' | 'star_r' | 'body';

export interface LayerPhysicsConfig {
  enabled: boolean;
  stiffness: number;
  damping: number;
  gravity: number;
  swayAmp: number;
  windScale: number;
  bendPower: number;
  anchorMode: AnchorMode;
}

export interface WarpRigConfig {
  neckPivotX: number;
  neckPivotY: number;
  headCenterX: number;
  headCenterY: number;
  headRadiusX: number;
  headRadiusY: number;
  groundY: number;
  tailRootX: number;
  tailRootY: number;
}

export interface LayerConfig {
  id: string;
  name: string;
  filename: string;
  role: LayerRole;
  visible: boolean;
  zIndex: number;
  opacity: number;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
  rotation: number;
  depth: number;
  attachTo: AttachTarget;
  meshSegmentsX: number;
  meshSegmentsY: number;
  physics: LayerPhysicsConfig;
  warpRig?: WarpRigConfig;
}

export interface AnimationSettings {
  enabled: boolean;
  speed: number;
  breathingAmp: number;
  headTurnRange: number;
  eyeTrackRange: number;
  blinkRate: number;
  hairPhysicsAmp: number;
  mouseFollow: boolean;
  autoBlink: boolean;
  lipSyncGain: number;
  lipSyncMode: LipSyncMode;
  webcamTracking?: boolean;
  cameraPreset?: CameraPreset;
}

export interface AvatarProject {
  id: string;
  name: string;
  description: string;
  version: number;
  canvasWidth: number;
  canvasHeight: number;
  createdAt: string;
  updatedAt: string;
  layers: LayerConfig[];
  animation: AnimationSettings;
}

export interface AvatarSummary {
  id: string;
  name: string;
  description: string;
  layerCount: number;
  updatedAt: string;
  previewUrl: string;
}

export interface ContentBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
}

export interface WebcamFaceFrame {
  headYaw: number;
  headPitch: number;
  headRoll: number;
  blinkL: number;
  blinkR: number;
  eyeX: number;
  eyeY: number;
  mouthOpen: number;
  mouthSmile: number;
  mouthWide: number;
  browLift: number;
}

export interface RigState {
  time: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
  eyeX: number;
  eyeY: number;
  blinkL: number;
  blinkR: number;
  winkR: number;
  happyEyes: number;
  eyeBounce: number;
  earTwitchL: number;
  earTwitchR: number;
  jawDrop: number;
  bodyLeanX: number;
  bodyLeanRot: number;
  peekScale: number;
  hopY: number;
  swayRot: number;
  hoverZone: HoverZone;
  isPetting: boolean;
  mouthOpen: number;
  mouthSmile: number;
  mouthWide: number;
  blushOpacity: number;
  browOffsetY: number;
  browTilt: number;
  eyeSquint: number;
  breathPhase: number;
  bodySwayX: number;
  bodyBobY: number;
  bounceY: number;
  expression: ExpressionId;
  activeMotion: MotionId | null;
}

export const DEFAULT_ANIMATION_SETTINGS: AnimationSettings = {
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
};

export const DEFAULT_PHYSICS_CONFIG: LayerPhysicsConfig = {
  enabled: false,
  stiffness: 110,
  damping: 10,
  gravity: 0.3,
  swayAmp: 1.0,
  windScale: 0.6,
  bendPower: 1.8,
  anchorMode: 'top',
};

export const ROLE_LABELS: Record<LayerRole, string> = {
  hair_back: '后发 (Hair Back)',
  body: '身体 (Body)',
  arm_l: '左臂 (Left Arm)',
  arm_r: '右臂 (Right Arm)',
  neck: '脖子 (Neck)',
  head: '头部/脸 (Head)',
  blush: '腮红 (Blush)',
  eye_white_l: '左眼白 (L Sclera)',
  eye_white_r: '右眼白 (R Sclera)',
  iris_l: '左瞳孔 (L Iris)',
  iris_r: '右瞳孔 (R Iris)',
  eye_highlight_l: '左眼高光 (L Highlight)',
  eye_highlight_r: '右眼高光 (R Highlight)',
  eyelid_l: '左上眼皮 (L Eyelid)',
  eyelid_r: '右上眼皮 (R Eyelid)',
  eye_closed_l: '左闭眼 (L Closed)',
  eye_closed_r: '右闭眼 (R Closed)',
  eye_happy_l: '左笑眼 (L Happy Eye)',
  eye_happy_r: '右笑眼 (R Happy Eye)',
  eyes: '合并眼睛 (Eyes)',
  brow_l: '左眉 (L Brow)',
  brow_r: '右眉 (R Brow)',
  mouth_closed: '闭嘴 (Mouth Closed)',
  mouth_smile: '微笑嘴 (Mouth Smile)',
  mouth_open: '张嘴 (Mouth Open)',
  mouth_surprised: '惊讶嘴 (Mouth Surprised)',
  mouth: '合并嘴巴 (Mouth)',
  hair_side_l: '左侧发 (L Side Hair)',
  hair_side_r: '右侧发 (R Side Hair)',
  hair_front: '前发/刘海 (Front Hair)',
  cat_ear_l: '左猫耳 (L Cat Ear)',
  cat_ear_r: '右猫耳 (R Cat Ear)',
  ahoge: '呆毛 (Ahoge)',
  tail: '尾巴 (Tail)',
  ribbon_l: '左飘带 (L Ribbon)',
  ribbon_r: '右飘带 (R Ribbon)',
  earring_l: '左耳饰 (L Earring)',
  earring_r: '右耳饰 (R Earring)',
  accessory: '饰品 (Accessory)',
  floating: '浮空装饰 (Floating)',
  full_character: '原画全图驱动 (Full Art)',
  custom: '自定义 (Custom)',
};
