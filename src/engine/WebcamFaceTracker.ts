import type { WebcamFaceFrame } from '../types/avatar';

declare const __MEDIAPIPE_VISION_VERSION__: string;

const MEDIAPIPE_VERSION =
  typeof __MEDIAPIPE_VISION_VERSION__ !== 'undefined'
    ? __MEDIAPIPE_VISION_VERSION__
    : '1.3.0';

const WASM_CDN_URLS = [
  `https://registry.npmmirror.com/@mediapipe/tasks-vision/${MEDIAPIPE_VERSION}/files/wasm`,
  `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`,
  `https://unpkg.com/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`,
];

const MODEL_ASSET_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function expLerp(curr: number, target: number, rate: number, dt: number): number {
  const alpha = 1 - Math.exp(-rate * dt);
  return curr + (target - curr) * alpha;
}

/**
 * Lazy-loaded MediaPipe FaceLandmarker webcam tracker.
 * Loads WASM + model ONLY when start() is called so idle overhead is zero.
 */
export class WebcamFaceTracker {
  private video: HTMLVideoElement | null = null;
  private stream: MediaStream | null = null;
  private landmarker: any = null;
  private active = false;
  private lastVideoTime = -1;

  private smoothed: WebcamFaceFrame = {
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    blinkL: 0,
    blinkR: 0,
    eyeX: 0,
    eyeY: 0,
    mouthOpen: 0,
    mouthSmile: 0,
    mouthWide: 0,
    browLift: 0,
  };

  get isActive(): boolean {
    return this.active;
  }

  async start(): Promise<void> {
    if (this.active) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('当前浏览器不支持摄像头采集 (MediaDevices API 不可用)');
    }

    const vision = await import('@mediapipe/tasks-vision');

    let landmarker: any = null;
    let lastError: unknown = null;
    for (const wasmBase of WASM_CDN_URLS) {
      try {
        const fileset = await vision.FilesetResolver.forVisionTasks(wasmBase);
        landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: MODEL_ASSET_URL,
            delegate: 'GPU',
          },
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
          runningMode: 'VIDEO',
          numFaces: 1,
        });
        break;
      } catch (err) {
        lastError = err;
      }
    }

    if (!landmarker) {
      const msg = lastError instanceof Error ? lastError.message : String(lastError || '');
      throw new Error(
        `面捕模型加载失败（请确认网络可访问 npmmirror / jsDelivr / storage.googleapis.com）${msg ? `: ${msg}` : ''}`,
      );
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false,
    });

    const video = document.createElement('video');
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();

    this.landmarker = landmarker;
    this.stream = stream;
    this.video = video;
    this.active = true;
    this.lastVideoTime = -1;
  }

  sample(dt: number): WebcamFaceFrame | null {
    if (!this.active || !this.video || !this.landmarker) return null;
    if (this.video.readyState < 2) return this.smoothed;

    const nowMs = performance.now();
    if (this.video.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.video.currentTime;
      const res = this.landmarker.detectForVideo(this.video, nowMs);

      const matrix = res?.facialTransformationMatrixes?.[0]?.data as
        | Float32Array
        | number[]
        | undefined;
      if (matrix && matrix.length >= 16) {
        // Column-major 4x4 rotation extraction
        const r00 = matrix[0];
        const r10 = matrix[1];
        const r20 = matrix[2];
        const r21 = matrix[6];
        const r22 = matrix[10];
        const yaw = Math.atan2(-r20, Math.hypot(r00, r10));
        const pitch = Math.atan2(r21, r22);
        const roll = Math.atan2(r10, r00);

        this.smoothed.headYaw = expLerp(this.smoothed.headYaw, clamp(-yaw * 1.15, -0.55, 0.55), 14, dt);
        this.smoothed.headPitch = expLerp(this.smoothed.headPitch, clamp(-pitch * 1.1, -0.4, 0.4), 14, dt);
        this.smoothed.headRoll = expLerp(this.smoothed.headRoll, clamp(-roll * 0.9, -0.35, 0.35), 14, dt);
      }

      const shapes = res?.faceBlendshapes?.[0]?.categories as
        | { categoryName: string; score: number }[]
        | undefined;
      if (shapes) {
        const map = new Map<string, number>();
        for (const c of shapes) map.set(c.categoryName, c.score);

        const blinkL = clamp((map.get('eyeBlinkLeft') ?? 0) * 1.35, 0, 1);
        const blinkR = clamp((map.get('eyeBlinkRight') ?? 0) * 1.35, 0, 1);
        const lookX =
          (map.get('eyeLookInLeft') ?? 0) -
          (map.get('eyeLookOutLeft') ?? 0);
        const lookY =
          (map.get('eyeLookDownLeft') ?? 0) -
          (map.get('eyeLookUpLeft') ?? 0);
        const jawOpen = clamp((map.get('jawOpen') ?? 0) * 1.8, 0, 1);
        const smile =
          ((map.get('mouthSmileLeft') ?? 0) + (map.get('mouthSmileRight') ?? 0)) * 0.5;
        const wide = (map.get('mouthStretchLeft') ?? 0) * 0.5;
        const brow = (map.get('browInnerUp') ?? 0) * 1.2;

        this.smoothed.blinkL = expLerp(this.smoothed.blinkL, blinkL, 26, dt);
        this.smoothed.blinkR = expLerp(this.smoothed.blinkR, blinkR, 26, dt);
        this.smoothed.eyeX = expLerp(this.smoothed.eyeX, clamp(-lookX * 1.6, -1, 1), 18, dt);
        this.smoothed.eyeY = expLerp(this.smoothed.eyeY, clamp(lookY * 1.6, -1, 1), 18, dt);
        this.smoothed.mouthOpen = expLerp(this.smoothed.mouthOpen, jawOpen, 24, dt);
        this.smoothed.mouthSmile = expLerp(this.smoothed.mouthSmile, clamp(smile * 1.5, 0, 1), 16, dt);
        this.smoothed.mouthWide = expLerp(this.smoothed.mouthWide, wide, 16, dt);
        this.smoothed.browLift = expLerp(this.smoothed.browLift, brow, 16, dt);
      }
    }

    return this.smoothed;
  }

  stop(): void {
    this.active = false;
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.video) {
      this.video.srcObject = null;
      this.video = null;
    }
    if (this.landmarker?.close) {
      this.landmarker.close();
    }
    this.landmarker = null;
  }
}
