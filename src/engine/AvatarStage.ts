import {
  Application,
  Container,
  Graphics,
  MeshPlane,
  Sprite,
  Texture,
} from 'pixi.js';
import type {
  AvatarProject,
  CameraPreset,
  ContentBounds,
  ExpressionId,
  HoverZone,
  LayerConfig,
  MotionId,
  RigState,
} from '../types/avatar';
import { resolveAvatarAssetUrl } from '../services/avatarApi';
import { AudioLipSync } from './AudioLipSync';
import { computeHeadOverlayTransform, deformMeshVertices } from './MeshDeformer';
import { RigController } from './RigController';
import { sampleOrganicWind, SpringChain3 } from './SpringPhysics';
import { WebcamFaceTracker } from './WebcamFaceTracker';

interface LayerNode {
  config: LayerConfig;
  wrapper: Container;
  mesh: MeshPlane;
  restPositions: Float32Array;
  bounds: ContentBounds;
  springChain: SpringChain3;
  maskSprite?: Sprite;
}

interface SparkleParticle {
  gfx: Graphics;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface AmbientMote {
  gfx: Graphics;
  baseX: number;
  baseY: number;
  speed: number;
  phase: number;
  parallax: number;
}

export interface StageTelemetry {
  fps: number;
  expression: ExpressionId;
  lipLevel: number;
  activeMotion: MotionId | null;
}

export interface AvatarStageCallbacks {
  onTelemetry?: (t: StageTelemetry) => void;
  onInteraction?: (motion: MotionId, label: string) => void;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
    img.src = url;
  });
}

function computeContentBounds(img: HTMLImageElement): ContentBounds {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      minX: 0,
      minY: 0,
      maxX: canvas.width,
      maxY: canvas.height,
      width: canvas.width,
      height: canvas.height,
      centerX: canvas.width / 2,
      centerY: canvas.height / 2,
    };
  }

  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  // Sample every 2nd pixel for speed while remaining accurate
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 12) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (!found) {
    return {
      minX: 0,
      minY: 0,
      maxX: width,
      maxY: height,
      width,
      height,
      centerX: width / 2,
      centerY: height / 2,
    };
  }

  const bw = Math.max(1, maxX - minX);
  const bh = Math.max(1, maxY - minY);
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: bw,
    height: bh,
    centerX: minX + bw * 0.5,
    centerY: minY + bh * 0.5,
  };
}

export class AvatarStage {
  private app: Application;
  private host: HTMLElement;
  private callbacks: AvatarStageCallbacks;

  private rootContainer = new Container();
  private ambientContainer = new Container();
  private characterPivot = new Container();
  private headBackContainer = new Container();
  private bodyContainer = new Container();
  private headContainer = new Container();
  private particleContainer = new Container();

  private nodes = new Map<string, LayerNode>();
  private sparkles: SparkleParticle[] = [];
  private ambientMotes: AmbientMote[] = [];
  private ambientEnabled = false;
  private project: AvatarProject | null = null;

  readonly rig = new RigController();
  readonly lipSync = new AudioLipSync();
  readonly webcam = new WebcamFaceTracker();

  private isPlaying = true;
  private userZoom = 1;
  private panX = 0;
  private panY = 0;
  private cameraPreset: CameraPreset = 'full';
  private animatedCamZoom = 1;
  private animatedCamPanY = 0;
  private flipped = false;
  private destroyed = false;

  private prevHeadYaw = 0;
  private prevBodySway = 0;
  private prevPointerNormX = 0;
  private lastPetSparkleTime = 0;
  private lastTelemetryTime = 0;
  private currentLipLevel = 0;
  private loadGeneration = 0;

  private constructor(app: Application, host: HTMLElement, callbacks: AvatarStageCallbacks) {
    this.app = app;
    this.host = host;
    this.callbacks = callbacks;

    this.rootContainer.sortableChildren = true;
    this.characterPivot.sortableChildren = true;
    this.headBackContainer.sortableChildren = true;
    this.bodyContainer.sortableChildren = true;
    this.headContainer.sortableChildren = true;

    this.headBackContainer.zIndex = 10;
    this.bodyContainer.zIndex = 20;
    this.headContainer.zIndex = 40;

    this.ambientContainer.zIndex = 0;
    this.characterPivot.zIndex = 10;
    this.particleContainer.zIndex = 20;

    this.characterPivot.addChild(this.headBackContainer);
    this.characterPivot.addChild(this.bodyContainer);
    this.characterPivot.addChild(this.headContainer);
    this.rootContainer.addChild(this.ambientContainer);
    this.rootContainer.addChild(this.characterPivot);
    this.rootContainer.addChild(this.particleContainer);
    this.app.stage.addChild(this.rootContainer);

    this.initAmbientMotes();
    this.app.ticker.add(this.onTick, this);
  }

  static async create(
    host: HTMLElement,
    callbacks: AvatarStageCallbacks = {},
  ): Promise<AvatarStage> {
    const app = new Application();
    await app.init({
      resizeTo: host,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
      powerPreference: 'high-performance',
    });

    app.canvas.style.display = 'block';
    app.canvas.style.width = '100%';
    app.canvas.style.height = '100%';
    host.appendChild(app.canvas);

    return new AvatarStage(app, host, callbacks);
  }

  async loadProject(project: AvatarProject, cacheBust = ''): Promise<void> {
    const gen = ++this.loadGeneration;
    this.project = structuredClone(project);
    this.clearNodes();

    const loadedTextures = new Map<string, { texture: Texture; bounds: ContentBounds }>();

    // Load all PNGs in parallel
    await Promise.all(
      project.layers.map(async (layer) => {
        const url = await resolveAvatarAssetUrl(project.id, layer.filename, cacheBust);
        try {
          const img = await loadImage(url);
          if (this.destroyed || gen !== this.loadGeneration) return;
          const bounds = computeContentBounds(img);
          const texture = Texture.from(img);
          loadedTextures.set(layer.id, { texture, bounds });
        } catch (err) {
          console.warn(`[AvatarStage] Skipping missing asset ${url}`, err);
        }
      }),
    );

    if (this.destroyed || gen !== this.loadGeneration) return;

    // Create MeshPlane nodes
    for (const layer of project.layers) {
      const asset = loadedTextures.get(layer.id);
      if (!asset) continue;

      const verticesX = Math.max(2, layer.meshSegmentsX || 12);
      const verticesY = Math.max(2, layer.meshSegmentsY || 12);
      const mesh = new MeshPlane({
        texture: asset.texture,
        verticesX,
        verticesY,
      });

      const posAttr = mesh.geometry.getAttribute('aPosition');
      const restPositions = new Float32Array(posAttr.buffer.data as Float32Array);

      const wrapper = new Container();
      wrapper.addChild(mesh);
      wrapper.zIndex = layer.zIndex;

      const node: LayerNode = {
        config: structuredClone(layer),
        wrapper,
        mesh,
        restPositions,
        bounds: asset.bounds,
        springChain: new SpringChain3(),
      };

      this.nodes.set(layer.id, node);
      this.attachNodeToContainer(node);
    }

    // Set up sclera masks for split irises when both exist
    this.setupEyeMask('iris_l', 'eye_white_l');
    this.setupEyeMask('iris_r', 'eye_white_r');

    if (project.animation.cameraPreset) {
      this.setCameraPreset(project.animation.cameraPreset, true);
    } else {
      this.setCameraPreset('full', true);
    }

    this.layoutStage();
  }

  private setupEyeMask(irisRole: LayerConfig['role'], scleraRole: LayerConfig['role']): void {
    const irisNode = this.findNodeByRole(irisRole);
    const scleraNode = this.findNodeByRole(scleraRole);
    if (!irisNode || !scleraNode) return;

    const maskSprite = new Sprite(scleraNode.mesh.texture);
    scleraNode.wrapper.addChild(maskSprite);
    irisNode.mesh.mask = maskSprite;
    irisNode.maskSprite = maskSprite;
  }

  private findNodeByRole(role: LayerConfig['role']): LayerNode | undefined {
    for (const node of this.nodes.values()) {
      if (node.config.role === role) return node;
    }
    return undefined;
  }

  private attachNodeToContainer(node: LayerNode): void {
    node.wrapper.removeFromParent();
    if (node.config.attachTo === 'body') {
      this.bodyContainer.addChild(node.wrapper);
    } else if (node.config.attachTo === 'root') {
      this.characterPivot.addChild(node.wrapper);
    } else if (node.config.role === 'hair_back' || node.config.role === 'tail' || node.config.zIndex < 20) {
      this.headBackContainer.addChild(node.wrapper);
    } else {
      this.headContainer.addChild(node.wrapper);
    }
  }

  updateConfig(project: AvatarProject): void {
    this.project = structuredClone(project);
    for (const layer of project.layers) {
      const node = this.nodes.get(layer.id);
      if (!node) continue;
      const attachChanged = node.config.attachTo !== layer.attachTo;
      node.config = structuredClone(layer);
      node.wrapper.zIndex = layer.zIndex;
      if (attachChanged) {
        this.attachNodeToContainer(node);
      }
    }
  }

  setPointerFromClient(clientX: number, clientY: number): void {
    const rect = this.host.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((clientY - rect.top) / rect.height) * 2 - 1;

    // Velocity hair whip when swiping fast across the character
    const vx = nx - this.prevPointerNormX;
    this.prevPointerNormX = nx;
    if (Math.abs(vx) > 0.045) {
      this.injectPhysicsImpulse(Math.max(-2.8, Math.min(2.8, -vx * 18)));
    }

    this.rig.setPointer(nx, ny);

    // Detect hover zone in character canvas coordinates
    if (this.project) {
      const local = this.characterPivot.toLocal({ x: clientX - rect.left, y: clientY - rect.top });
      const cw = this.project.canvasWidth || 1024;
      const ch = this.project.canvasHeight || 1280;
      const ux = local.x / cw;
      const uy = local.y / ch;

      let zone: HoverZone = 'none';
      const starL = this.findNodeByRole('floating');
      if (starL && this.isInsideBounds(local.x, local.y, starL.bounds, 28)) {
        zone = 'star_l';
      } else {
        for (const node of this.nodes.values()) {
          if (node.config.role === 'floating' && node !== starL && this.isInsideBounds(local.x, local.y, node.bounds, 28)) {
            zone = 'star_r';
            break;
          }
        }
      }

      if (zone === 'none' && ux >= 0.25 && ux <= 0.75) {
        if (uy >= 0.04 && uy <= 0.26) zone = 'head';
        else if (uy > 0.26 && uy <= 0.85) zone = 'body';
      }
      this.rig.setHoverZone(zone);

      if (this.rig.state.isPetting) {
        const now = performance.now();
        if (now - this.lastPetSparkleTime > 180) {
          this.lastPetSparkleTime = now;
          this.spawnSparkles(clientX - rect.left, clientY - rect.top, 3);
        }
      }
    }
  }

  private isInsideBounds(x: number, y: number, b: ContentBounds, pad = 16): boolean {
    return x >= b.minX - pad && x <= b.maxX + pad && y >= b.minY - pad && y <= b.maxY + pad;
  }

  handlePointerDown(clientX: number, clientY: number): void {
    this.setPointerFromClient(clientX, clientY);
    if (this.rig.state.hoverZone === 'head') {
      this.rig.setPetting(true);
      this.callbacks.onInteraction?.('headpat', '抚摸中 · 开心眯眼');
    }
  }

  handlePointerUp(): void {
    if (this.rig.state.isPetting) {
      this.rig.setPetting(false);
    }
  }

  setAmbientStarlight(enabled: boolean): void {
    this.ambientEnabled = enabled;
    this.ambientContainer.visible = enabled;
  }

  private initAmbientMotes(): void {
    this.ambientContainer.visible = false;
    for (let i = 0; i < 28; i++) {
      const gfx = new Graphics();
      const isStar = i % 4 === 0;
      const color = i % 2 === 0 ? 0x67e8f9 : 0xc4b5fd;
      if (isStar) {
        gfx.star(0, 0, 4, 4.5, 1.8);
      } else {
        gfx.circle(0, 0, 1.5 + (i % 3) * 0.8);
      }
      gfx.fill({ color, alpha: 0.7 });
      this.ambientContainer.addChild(gfx);
      this.ambientMotes.push({
        gfx,
        baseX: Math.random(),
        baseY: Math.random(),
        speed: 0.35 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        parallax: 12 + Math.random() * 24,
      });
    }
  }

  handleStageClick(clientX: number, clientY: number): void {
    if (!this.project) return;
    const rect = this.host.getBoundingClientRect();
    const relY = (clientY - rect.top) / Math.max(rect.height, 1);

    let motion: MotionId = 'tap';
    let label = '互动 · 惊讶';
    if (relY < 0.36) {
      motion = 'headpat';
      label = '摸头 · 开心';
    } else if (relY < 0.56) {
      motion = 'poke';
      label = '戳脸 · 害羞';
    }

    this.rig.triggerMotion(motion);
    this.injectPhysicsImpulse(motion === 'headpat' ? 2.6 : -3.2);
    this.spawnSparkles(clientX - rect.left, clientY - rect.top);
    this.callbacks.onInteraction?.(motion, label);
  }

  triggerMotion(motion: MotionId): void {
    this.rig.triggerMotion(motion);
    if (motion === 'nod' || motion === 'bounce') {
      this.injectPhysicsImpulse(motion === 'bounce' ? 3.5 : 2.2);
    } else if (
      motion === 'tilt_cute' ||
      motion === 'happy_sway' ||
      motion === 'curious_peek' ||
      motion === 'excited_hop' ||
      motion === 'cheerful_greet'
    ) {
      this.injectPhysicsImpulse(motion === 'excited_hop' ? 4.2 : 2.8);
      const sw = this.app.screen.width || this.host.clientWidth || 800;
      const sh = this.app.screen.height || this.host.clientHeight || 800;
      this.spawnSparkles(sw * 0.5, sh * 0.36, 7);
    }
  }

  setExpression(expression: ExpressionId): void {
    this.rig.setExpression(expression);
  }

  setPlaying(playing: boolean): void {
    this.isPlaying = playing;
  }

  setZoom(zoom: number): void {
    this.userZoom = Math.max(0.4, Math.min(2.5, zoom));
    this.layoutStage();
  }

  panBy(dx: number, dy: number): void {
    this.panX += dx;
    this.panY += dy;
    this.layoutStage();
  }

  toggleFlip(): boolean {
    this.flipped = !this.flipped;
    this.layoutStage();
    return this.flipped;
  }

  setFlipped(flipped: boolean): void {
    this.flipped = flipped;
    this.layoutStage();
  }

  setCameraPreset(preset: CameraPreset, immediate = false): void {
    this.cameraPreset = preset;
    if (immediate) {
      const target = this.getCameraPresetTarget();
      this.animatedCamZoom = target.zoom;
      this.animatedCamPanY = target.panY;
      this.layoutStage();
    }
  }

  private getCameraPresetTarget(): { zoom: number; panY: number } {
    if (this.cameraPreset === 'bust') {
      const sh = this.app.screen.height || this.host.clientHeight || 800;
      return { zoom: 1.52, panY: sh * 0.25 };
    }
    return { zoom: 1, panY: 0 };
  }

  resetView(): void {
    this.userZoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.flipped = false;
    this.rig.reset();
    this.layoutStage();
  }

  private injectPhysicsImpulse(impulse: number): void {
    for (const node of this.nodes.values()) {
      if (node.config.physics.enabled) {
        node.springChain.impulse(impulse);
      }
    }
  }

  private spawnSparkles(x: number, y: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const gfx = new Graphics();
      gfx.star(0, 0, 4, 6, 2.5);
      gfx.fill({ color: i % 2 === 0 ? 0x22d3ee : 0xa5f3fc, alpha: 0.95 });
      gfx.x = x;
      gfx.y = y;
      this.particleContainer.addChild(gfx);

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 75 + Math.random() * 90;
      this.sparkles.push({
        gfx,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.25,
      });
    }
  }

  private layoutStage(): void {
    if (!this.project) return;
    const sw = this.app.screen.width || this.host.clientWidth || 800;
    const sh = this.app.screen.height || this.host.clientHeight || 800;

    const cw = this.project.canvasWidth || 1024;
    const ch = this.project.canvasHeight || 1280;

    const fitScale = Math.min((sw * 0.88) / cw, (sh * 0.94) / ch);
    const scale = fitScale * this.userZoom * this.animatedCamZoom;
    const finalScale = scale * this.rig.state.peekScale;
    const isWarpMode = Boolean(this.findNodeByRole('full_character')?.config.warpRig);

    const rig = this.rig.state;
    const followX = isWarpMode ? (rig.headYaw * 24 + rig.bodyLeanX * 0.45) * scale : 0;
    const followY = isWarpMode ? (rig.headPitch * 14 + rig.bodyBobY * 1.3) * scale : 0;
    const tiltRot = isWarpMode
      ? rig.swayRot + rig.headRoll * 0.52 + rig.bodyLeanRot * 0.55
      : rig.swayRot;

    this.characterPivot.x = sw * 0.5 + this.panX + followX;
    this.characterPivot.y =
      sh * 0.52 + this.panY + this.animatedCamPanY + rig.hopY * scale + followY;
    this.characterPivot.scale.set(this.flipped ? -finalScale : finalScale, finalScale);
    this.characterPivot.rotation = tiltRot;
    this.characterPivot.pivot.set(cw * 0.5, ch * 0.5);

    // Head pivot near neck/chin so head rotation feels natural
    this.headContainer.pivot.set(cw * 0.5, ch * 0.46);
    this.headContainer.position.set(cw * 0.5, ch * 0.46);
    this.headBackContainer.pivot.set(cw * 0.5, ch * 0.46);
    this.headBackContainer.position.set(cw * 0.5, ch * 0.46);

    this.bodyContainer.pivot.set(cw * 0.5, ch * 0.72);
    this.bodyContainer.position.set(cw * 0.5, ch * 0.72);
  }

  private onTick(): void {
    if (this.destroyed || !this.project) return;
    const dt = Math.min(this.app.ticker.deltaMS / 1000, 0.05);

    const camTarget = this.getCameraPresetTarget();
    const camAlpha = 1 - Math.exp(-8 * dt);
    this.animatedCamZoom += (camTarget.zoom - this.animatedCamZoom) * camAlpha;
    this.animatedCamPanY += (camTarget.panY - this.animatedCamPanY) * camAlpha;

    this.layoutStage();
    this.updateSparkles(dt);
    this.updateAmbientMotes();

    const anim = this.project.animation;
    if (this.isPlaying && anim.enabled) {
      this.currentLipLevel = this.lipSync.sampleLevel(anim.lipSyncMode, anim.lipSyncGain, dt);
      const webcamFrame = this.webcam.isActive ? this.webcam.sample(dt) : null;
      const rigState = this.rig.update(dt, anim, this.currentLipLevel, webcamFrame);
      this.applyRigToScene(rigState, dt);
    }

    const now = performance.now();
    if (now - this.lastTelemetryTime > 120) {
      this.lastTelemetryTime = now;
      this.callbacks.onTelemetry?.({
        fps: Math.round(this.app.ticker.FPS),
        expression: this.rig.state.expression,
        lipLevel: this.currentLipLevel,
        activeMotion: this.rig.state.activeMotion,
      });
    }
  }

  private updateAmbientMotes(): void {
    if (!this.ambientEnabled) return;
    const sw = this.app.screen.width || 800;
    const sh = this.app.screen.height || 800;
    const t = this.rig.state.time;
    for (const m of this.ambientMotes) {
      m.gfx.x = m.baseX * sw + Math.sin(t * m.speed + m.phase) * 18 - this.rig.state.headYaw * m.parallax;
      m.gfx.y = ((m.baseY - t * 0.015 * m.speed) % 1 + 1) % 1 * sh - this.rig.state.headPitch * m.parallax;
      m.gfx.alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.8 + m.phase));
    }
  }

  private updateSparkles(dt: number): void {
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const p = this.sparkles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.gfx.destroy();
        this.sparkles.splice(i, 1);
        continue;
      }
      const progress = p.life / p.maxLife;
      p.gfx.x += p.vx * dt;
      p.gfx.y += p.vy * dt;
      p.vy += 120 * dt;
      p.gfx.alpha = 1 - progress;
      p.gfx.scale.set(1 - progress * 0.5);
    }
  }

  private applyRigToScene(rig: RigState, dt: number): void {
    if (!this.project) return;
    const anim = this.project.animation;
    const fullCharNode = this.findNodeByRole('full_character');
    const warpRig = fullCharNode?.config.warpRig;

    // Head & Body container transforms
    if (warpRig) {
      // Keep bodyContainer anchored at origin so grounded feet don't slide
      this.bodyContainer.x = this.project.canvasWidth * 0.5;
      this.bodyContainer.y = this.project.canvasHeight * 0.72;

      const xform = computeHeadOverlayTransform(rig, warpRig);
      this.headContainer.pivot.set(xform.pivotX, xform.pivotY);
      this.headContainer.position.set(xform.x, xform.y);
      this.headContainer.rotation = xform.rotation;

      this.headBackContainer.pivot.set(xform.pivotX, xform.pivotY);
      this.headBackContainer.position.set(xform.x, xform.y);
      this.headBackContainer.rotation = xform.rotation;
    } else {
      this.bodyContainer.x = (this.project.canvasWidth * 0.5) + rig.bodySwayX;
      this.bodyContainer.y = (this.project.canvasHeight * 0.72) + rig.bodyBobY + rig.bounceY * 0.25;

      this.headContainer.x = (this.project.canvasWidth * 0.5) + rig.bodySwayX * 0.8 + rig.headYaw * 14;
      this.headContainer.y =
        (this.project.canvasHeight * 0.46) +
        rig.bodyBobY * 1.15 +
        rig.bounceY * 0.35 +
        rig.headPitch * 8;
      this.headContainer.rotation = rig.headRoll;

      this.headBackContainer.x = this.headContainer.x;
      this.headBackContainer.y = this.headContainer.y;
      this.headBackContainer.rotation = this.headContainer.rotation;
    }

    // Velocity impulses from head/body motion into hair & earring springs
    const headVel = (rig.headYaw - this.prevHeadYaw) / Math.max(dt, 0.008);
    const bodyVel = (rig.bodySwayX - this.prevBodySway) / Math.max(dt, 0.008);
    this.prevHeadYaw = rig.headYaw;
    this.prevBodySway = rig.bodySwayX;

    const hasSplitMouth =
      this.findNodeByRole('mouth_open') !== undefined ||
      this.findNodeByRole('mouth_closed') !== undefined;
    const hasClosedMouth = this.findNodeByRole('mouth_closed') !== undefined;
    const hasClosedEyeL = this.findNodeByRole('eye_closed_l') !== undefined;
    const hasClosedEyeR = this.findNodeByRole('eye_closed_r') !== undefined;
    const hasHappyEyeL = this.findNodeByRole('eye_happy_l') !== undefined;
    const hasHappyEyeR = this.findNodeByRole('eye_happy_r') !== undefined;

    const cs = (this.project.canvasHeight || 1024) / 1024;

    for (const node of this.nodes.values()) {
      const cfg = node.config;
      node.wrapper.visible = cfg.visible;
      if (!cfg.visible) continue;

      let opacity = cfg.opacity;
      let ox = cfg.x;
      let oy = cfg.y;
      let rot = (cfg.rotation * Math.PI) / 180;
      let sx = cfg.scaleX;
      let sy = cfg.scaleY;

      // 2.5D Depth Parallax (disabled when warpRig locks overlays onto full_character)
      if (!warpRig) {
        const depthDelta = cfg.depth - 0.5;
        ox += rig.headYaw * depthDelta * 36;
        oy += rig.headPitch * depthDelta * 26;
      }

      // Role-specific procedural motion
      switch (cfg.role) {
        case 'floating': {
          const phase = cfg.zIndex * 1.3;
          const isHoveredStar =
            (rig.hoverZone === 'star_l' && cfg.id.includes('l')) ||
            (rig.hoverZone === 'star_r' && cfg.id.includes('r'));
          const hoverBoost = isHoveredStar ? 1.15 : 1.0;
          ox += (Math.cos(rig.time * 1.25 + phase) * 10 + rig.headYaw * 10) * cs;
          oy +=
            (Math.sin(rig.time * 2.0 + phase) * 18 + rig.bounceY * 0.25 - (isHoveredStar ? 10 : 0)) *
            cs;
          rot +=
            Math.sin(rig.time * (isHoveredStar ? 2.8 : 1.45) + phase) *
            (isHoveredStar ? 0.18 : 0.09);
          sx *= hoverBoost;
          sy *= hoverBoost;
          break;
        }
        case 'arm_l':
        case 'arm_r':
          oy += Math.sin(rig.breathPhase - 0.45) * 3.2 * anim.breathingAmp;
          break;
        case 'iris_l':
        case 'iris_r': {
          const gazeX = warpRig ? 5.2 * cs : 10;
          const gazeY = warpRig ? 3.4 * cs : 6.5;
          ox += rig.eyeX * gazeX;
          oy += rig.eyeY * gazeY;
          const hideForHappy =
            (cfg.role === 'iris_l' && hasHappyEyeL && rig.happyEyes > 0.45) ||
            (cfg.role === 'iris_r' && hasHappyEyeR && rig.happyEyes > 0.45);
          const isClosed = cfg.role === 'iris_l' ? rig.blinkL > 0.55 : rig.blinkR > 0.55;
          if (hideForHappy || ((cfg.role === 'iris_l' && hasClosedEyeL) || (cfg.role === 'iris_r' && hasClosedEyeR)) && isClosed) {
            opacity = 0;
          }
          break;
        }
        case 'eye_highlight_l':
        case 'eye_highlight_r': {
          const gazeX = warpRig ? 5.8 * cs : 11;
          const gazeY = warpRig ? 3.9 * cs : 7.2;
          ox += rig.eyeX * gazeX + rig.eyeBounce * 1.4 * cs;
          oy += rig.eyeY * gazeY - rig.eyeBounce * 2.8 * cs;
          const hideForHappy =
            (cfg.role === 'eye_highlight_l' && hasHappyEyeL && rig.happyEyes > 0.45) ||
            (cfg.role === 'eye_highlight_r' && hasHappyEyeR && rig.happyEyes > 0.45);
          const isClosed = cfg.role === 'eye_highlight_l' ? rig.blinkL > 0.55 : rig.blinkR > 0.55;
          if (isClosed || hideForHappy) opacity = 0;
          break;
        }
        case 'eye_white_l':
        case 'eyelid_l':
          if ((hasClosedEyeL && rig.blinkL > 0.6) || (hasHappyEyeL && rig.happyEyes > 0.55)) opacity = 0;
          break;
        case 'eye_white_r':
        case 'eyelid_r':
          if ((hasClosedEyeR && rig.blinkR > 0.6) || (hasHappyEyeR && rig.happyEyes > 0.55)) opacity = 0;
          break;
        case 'eye_closed_l': {
          const showClosed = Math.min(1, Math.max(0, (rig.blinkL - 0.3) / 0.35));
          opacity *= hasHappyEyeL ? showClosed * (1 - rig.happyEyes) : showClosed;
          break;
        }
        case 'eye_closed_r': {
          const showClosed = Math.min(1, Math.max(0, (rig.blinkR - 0.3) / 0.35));
          opacity *= hasHappyEyeR ? showClosed * (1 - rig.happyEyes) : showClosed;
          break;
        }
        case 'eye_happy_l':
        case 'eye_happy_r':
          opacity *= rig.happyEyes;
          break;
        case 'brow_l':
          oy += rig.browOffsetY;
          rot += rig.browTilt;
          break;
        case 'brow_r':
          oy += rig.browOffsetY;
          rot -= rig.browTilt;
          break;
        case 'blush':
          opacity *= rig.blushOpacity;
          break;
        case 'mouth_closed':
          if (hasSplitMouth) {
            opacity *= rig.mouthOpen < 0.16 && rig.mouthSmile < 0.55 ? 1 : 0;
          }
          break;
        case 'mouth_smile':
          if (hasSplitMouth) {
            const wantSmile = hasClosedMouth
              ? rig.mouthOpen < 0.16 && rig.mouthSmile >= 0.55
              : rig.mouthOpen < 0.16 && rig.expression === 'happy';
            opacity *= wantSmile ? 1 : 0;
          }
          break;
        case 'mouth_open':
          if (hasSplitMouth) {
            const showOpen = rig.mouthOpen >= 0.16 && rig.expression !== 'surprised';
            opacity *= showOpen ? 1 : 0;
            if (!warpRig) {
              sy *= 0.65 + rig.mouthOpen * 0.55;
            }
          }
          break;
        case 'mouth_surprised':
          if (hasSplitMouth) {
            opacity *= rig.expression === 'surprised' ? 1 : 0;
          }
          break;
      }

      // 3-Segment S-Curve Physics update
      let chainSamples: [number, number, number] = [0, 0, 0];
      let windOffset = 0;
      if (cfg.physics.enabled) {
        const rootImpulse = (-headVel * 0.015 - bodyVel * 0.0012) * dt * 60;
        chainSamples = node.springChain.step(dt, -rig.headRoll * 0.9, rootImpulse, {
          stiffness: cfg.physics.stiffness,
          damping: cfg.physics.damping,
        });
        windOffset = sampleOrganicWind(rig.time, cfg.zIndex * 0.37);
      }

      node.wrapper.alpha = Math.max(0, Math.min(1, opacity));
      node.wrapper.position.set(ox, oy);
      node.wrapper.rotation = rot;
      node.wrapper.scale.set(sx, sy);

      // Update mesh vertex buffer
      const posAttr = node.mesh.geometry.getAttribute('aPosition');
      const liveData = posAttr.buffer.data as Float32Array;
      deformMeshVertices(liveData, {
        layer: cfg,
        restPositions: node.restPositions,
        verticesX: Math.max(2, cfg.meshSegmentsX || 12),
        verticesY: Math.max(2, cfg.meshSegmentsY || 12),
        width: node.mesh.texture.width,
        height: node.mesh.texture.height,
        bounds: node.bounds,
        rig,
        chainSamples,
        windOffset,
        physicsAmp: anim.hairPhysicsAmp,
      });
      posAttr.buffer.update();
    }
  }

  private clearNodes(): void {
    for (const node of this.nodes.values()) {
      node.maskSprite?.destroy();
      node.wrapper.destroy({ children: true });
    }
    this.nodes.clear();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.lipSync.destroy();
    this.webcam.stop();
    this.app.ticker.remove(this.onTick, this);
    this.clearNodes();
    this.app.destroy(true, { children: true, texture: false });
  }
}
