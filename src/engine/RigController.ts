import type {
  AnimationSettings,
  ExpressionId,
  HoverZone,
  MotionId,
  RigState,
  WebcamFaceFrame,
} from '../types/avatar';
import { sampleOrganicBreath, SpringScalar } from './SpringPhysics';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function expLerp(current: number, target: number, rate: number, dt: number): number {
  const alpha = 1 - Math.exp(-rate * dt);
  return current + (target - current) * alpha;
}

interface ExpressionPreset {
  mouthSmile: number;
  blushOpacity: number;
  browOffsetY: number;
  browTilt: number;
  eyeSquint: number;
  headTiltBias: number;
  earBias: number;
}

const EXPRESSION_PRESETS: Record<ExpressionId, ExpressionPreset> = {
  idle: {
    mouthSmile: 0.2,
    blushOpacity: 0.25,
    browOffsetY: 0,
    browTilt: 0,
    eyeSquint: 0,
    headTiltBias: 0,
    earBias: 0,
  },
  happy: {
    mouthSmile: 1.0,
    blushOpacity: 0.65,
    browOffsetY: -6,
    browTilt: 0.04,
    eyeSquint: 0.22,
    headTiltBias: 0.055,
    earBias: 0.1,
  },
  surprised: {
    mouthSmile: 0,
    blushOpacity: 0.35,
    browOffsetY: -14,
    browTilt: -0.05,
    eyeSquint: -0.15,
    headTiltBias: -0.025,
    earBias: 0.16,
  },
  shy: {
    mouthSmile: 0.45,
    blushOpacity: 0.95,
    browOffsetY: 4,
    browTilt: 0.1,
    eyeSquint: 0.12,
    headTiltBias: -0.075,
    earBias: -0.18,
  },
  cool: {
    mouthSmile: 0.05,
    blushOpacity: 0.12,
    browOffsetY: 3,
    browTilt: -0.08,
    eyeSquint: 0.18,
    headTiltBias: 0.035,
    earBias: -0.05,
  },
};

const IDLE_MICRO_MOTIONS: MotionId[] = [
  'tilt_cute',
  'cheerful_greet',
  'curious_peek',
  'happy_sway',
];

export class RigController {
  private pointerX = 0;
  private pointerY = 0;
  private lastPointerMoveTime = 0;

  private headYawSpring = new SpringScalar(0);
  private headPitchSpring = new SpringScalar(0);
  private headRollSpring = new SpringScalar(0);
  private eyeXSpring = new SpringScalar(0);
  private eyeYSpring = new SpringScalar(0);
  private bounceSpring = new SpringScalar(0);
  private eyeBounceSpring = new SpringScalar(0);
  private earTwitchLSpring = new SpringScalar(0);
  private earTwitchRSpring = new SpringScalar(0);
  private bodyLeanSpring = new SpringScalar(0);
  private peekScaleSpring = new SpringScalar(1);
  private hopYSpring = new SpringScalar(0);
  private swayRotSpring = new SpringScalar(0);

  private blinkTimer = 2.2;
  private blinkProgress = -1; // -1 = open, 0..1 = blinking
  private doubleBlinkPending = false;
  private wasBlinking = false;

  private earTwitchTimer = 3.5;
  private idleChoreoTimer = 5.5;

  private activeMotion: MotionId | null = null;
  private motionTimer = 0;
  private motionDuration = 0;
  private expressionOverride: ExpressionId | null = null;

  readonly state: RigState = {
    time: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    eyeX: 0,
    eyeY: 0,
    blinkL: 0,
    blinkR: 0,
    winkR: 0,
    happyEyes: 0,
    eyeBounce: 0,
    earTwitchL: 0,
    earTwitchR: 0,
    jawDrop: 0,
    bodyLeanX: 0,
    bodyLeanRot: 0,
    peekScale: 1,
    hopY: 0,
    swayRot: 0,
    hoverZone: 'none',
    isPetting: false,
    mouthOpen: 0,
    mouthSmile: 0.2,
    mouthWide: 0,
    blushOpacity: 0.25,
    browOffsetY: 0,
    browTilt: 0,
    eyeSquint: 0,
    breathPhase: 0,
    bodySwayX: 0,
    bodyBobY: 0,
    bounceY: 0,
    expression: 'idle',
    activeMotion: null,
  };

  setPointer(normX: number, normY: number): void {
    this.pointerX = clamp(normX, -1, 1);
    this.pointerY = clamp(normY, -1, 1);
    this.lastPointerMoveTime = this.state.time;
  }

  setHoverZone(zone: HoverZone): void {
    if (this.state.hoverZone !== zone && zone === 'head') {
      this.earTwitchLSpring.impulse(1.8);
      this.earTwitchRSpring.impulse(-1.8);
    }
    this.state.hoverZone = zone;
  }

  setPetting(active: boolean): void {
    if (active && !this.state.isPetting) {
      this.bounceSpring.impulse(90);
      this.earTwitchLSpring.impulse(-1.9);
      this.earTwitchRSpring.impulse(1.9);
    }
    this.state.isPetting = active;
  }

  setExpression(expression: ExpressionId): void {
    this.state.expression = expression;
    this.expressionOverride = null;
  }

  triggerMotion(motion: MotionId): void {
    if (motion === 'blink') {
      this.blinkProgress = 0;
      return;
    }

    this.activeMotion = motion;
    this.state.activeMotion = motion;
    this.motionTimer = 0;
    this.expressionOverride = null;

    switch (motion) {
      case 'headpat':
        this.motionDuration = 1.5;
        this.bounceSpring.impulse(140);
        this.headRollSpring.impulse(0.32);
        this.earTwitchLSpring.impulse(-2.1);
        this.earTwitchRSpring.impulse(2.1);
        this.expressionOverride = 'happy';
        break;
      case 'poke':
        this.motionDuration = 1.4;
        this.headYawSpring.impulse(-0.85);
        this.headRollSpring.impulse(-0.36);
        this.earTwitchLSpring.impulse(-2.4);
        this.expressionOverride = 'shy';
        break;
      case 'tap':
        this.motionDuration = 1.15;
        this.bounceSpring.impulse(-180);
        this.headPitchSpring.impulse(-0.4);
        this.earTwitchLSpring.impulse(2.6);
        this.earTwitchRSpring.impulse(2.6);
        this.expressionOverride = 'surprised';
        break;
      case 'nod':
        this.motionDuration = 0.9;
        this.headPitchSpring.impulse(0.95);
        break;
      case 'bounce':
        this.motionDuration = 1.0;
        this.bounceSpring.impulse(-260);
        this.eyeBounceSpring.impulse(2.0);
        this.expressionOverride = 'happy';
        break;
      case 'tilt_cute':
        this.motionDuration = 2.0;
        this.earTwitchLSpring.impulse(2.2);
        this.earTwitchRSpring.impulse(-1.6);
        break;
      case 'happy_sway':
        this.motionDuration = 2.4;
        this.expressionOverride = 'happy';
        break;
      case 'curious_peek':
        this.motionDuration = 2.1;
        this.earTwitchLSpring.impulse(2.4);
        this.earTwitchRSpring.impulse(2.4);
        break;
      case 'shy_fidget':
        this.motionDuration = 2.2;
        this.expressionOverride = 'shy';
        break;
      case 'excited_hop':
        this.motionDuration = 1.4;
        this.eyeBounceSpring.impulse(2.4);
        this.earTwitchLSpring.impulse(2.8);
        this.earTwitchRSpring.impulse(2.8);
        this.expressionOverride = 'surprised';
        break;
      case 'cheerful_greet':
        this.motionDuration = 1.6;
        this.earTwitchLSpring.impulse(2.2);
        this.earTwitchRSpring.impulse(2.2);
        this.expressionOverride = 'happy';
        break;
    }
  }

  reset(): void {
    this.pointerX = 0;
    this.pointerY = 0;
    this.headYawSpring.reset(0);
    this.headPitchSpring.reset(0);
    this.headRollSpring.reset(0);
    this.eyeXSpring.reset(0);
    this.eyeYSpring.reset(0);
    this.bounceSpring.reset(0);
    this.eyeBounceSpring.reset(0);
    this.earTwitchLSpring.reset(0);
    this.earTwitchRSpring.reset(0);
    this.bodyLeanSpring.reset(0);
    this.peekScaleSpring.reset(1);
    this.hopYSpring.reset(0);
    this.swayRotSpring.reset(0);
    this.activeMotion = null;
    this.expressionOverride = null;
    this.state.activeMotion = null;
    this.state.hoverZone = 'none';
    this.state.isPetting = false;
    this.state.happyEyes = 0;
    this.state.winkR = 0;
    this.state.peekScale = 1;
    this.state.hopY = 0;
    this.state.swayRot = 0;
    this.state.expression = 'idle';
  }

  update(
    dt: number,
    settings: AnimationSettings,
    lipSyncLevel = 0,
    webcamFrame: WebcamFaceFrame | null = null,
  ): RigState {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (!settings.enabled) {
      return this.state;
    }

    const speed = Math.max(0.1, settings.speed);
    const animDt = safeDt * speed;
    this.state.time += animDt;
    const t = this.state.time;

    // 1. Active Motion Timeline & Idle Living Micro-Choreography
    if (this.activeMotion) {
      this.motionTimer += safeDt;
      if (this.motionTimer >= this.motionDuration) {
        this.activeMotion = null;
        this.state.activeMotion = null;
        this.expressionOverride = null;
      }
    } else if (!webcamFrame && !this.state.isPetting) {
      this.idleChoreoTimer -= animDt;
      if (this.idleChoreoTimer <= 0) {
        this.idleChoreoTimer = 5.5 + Math.random() * 4.0;
        const pick = IDLE_MICRO_MOTIONS[Math.floor(Math.random() * IDLE_MICRO_MOTIONS.length)];
        this.triggerMotion(pick);
      }
    }

    const effectiveExpr = this.state.isPetting
      ? 'happy'
      : (this.expressionOverride ?? this.state.expression);
    const preset = EXPRESSION_PRESETS[effectiveExpr];

    // Evaluate multi-beat choreographed motion offsets
    let choreoYaw = 0;
    let choreoPitch = 0;
    let choreoRoll = 0;
    let choreoEyeX = 0;
    let choreoEyeY = 0;
    let choreoPeek = 1;
    let choreoHop = 0;
    let choreoSway = 0;
    let choreoWinkR = 0;

    if (this.activeMotion && this.motionDuration > 0) {
      const p = clamp(this.motionTimer / this.motionDuration, 0, 1);
      const env = Math.sin(p * Math.PI); // 0 -> 1 -> 0 smooth arc

      switch (this.activeMotion) {
        case 'tilt_cute': {
          const hold = Math.sin(clamp((p - 0.08) / 0.84, 0, 1) * Math.PI);
          choreoRoll = 0.24 * hold; // ~14° cute head tilt!
          choreoPitch = -0.1 * hold;
          choreoYaw = 0.14 * hold;
          choreoSway = 0.055 * hold;
          choreoEyeX = -0.25 * hold;
          choreoEyeY = -0.22 * hold;
          choreoWinkR = p > 0.22 && p < 0.78 ? Math.sin(((p - 0.22) / 0.56) * Math.PI) * 0.95 : 0;
          break;
        }
        case 'happy_sway': {
          const wave = Math.sin(p * Math.PI * 4) * env;
          choreoSway = wave * 0.085;
          choreoRoll = wave * 0.16;
          choreoYaw = wave * 0.22;
          choreoHop = -Math.abs(wave) * 14;
          break;
        }
        case 'curious_peek': {
          const hold = Math.sin(clamp((p - 0.05) / 0.9, 0, 1) * Math.PI);
          choreoPeek = 1 + 0.1 * hold;
          choreoRoll = -0.16 * hold;
          choreoPitch = 0.08 * hold;
          choreoYaw = -0.1 * hold;
          choreoSway = -0.04 * hold;
          break;
        }
        case 'shy_fidget': {
          const wiggle = Math.sin(p * Math.PI * 3) * env;
          choreoRoll = -0.14 * env + wiggle * 0.06;
          choreoYaw = -0.22 * env;
          choreoPitch = 0.15 * env;
          choreoSway = wiggle * 0.05;
          choreoEyeX = 0.4 * env;
          choreoEyeY = 0.35 * env;
          break;
        }
        case 'excited_hop': {
          if (p < 0.18) {
            const dip = Math.sin((p / 0.18) * Math.PI * 0.5);
            choreoHop = 20 * dip;
            choreoPitch = 0.12 * dip;
          } else if (p < 0.65) {
            const arc = Math.sin(((p - 0.18) / 0.47) * Math.PI);
            choreoHop = -82 * arc;
            choreoPitch = -0.14 * arc;
            choreoRoll = 0.12 * arc;
          } else {
            const settle = Math.sin(((p - 0.65) / 0.35) * Math.PI);
            choreoHop = 12 * settle;
          }
          break;
        }
        case 'cheerful_greet': {
          const dblNod = Math.sin(p * Math.PI * 4) * env;
          choreoPitch = dblNod * 0.22;
          choreoRoll = 0.08 * env;
          choreoHop = -Math.abs(dblNod) * 16;
          choreoSway = 0.03 * env;
          break;
        }
      }
    }

    // 2. Organic Asymmetric Breathing & Idle Body Sway
    this.state.breathPhase = t * 1.55;
    const breathCurve = sampleOrganicBreath(this.state.breathPhase);
    this.state.bodyBobY = breathCurve * 5.2 * settings.breathingAmp;
    this.state.bodySwayX = Math.sin(t * 0.8) * 5.5 * settings.breathingAmp;

    // 3. Head & Eye Tracking (Webcam override or Mouse + Idle Saccades + Choreography)
    if (webcamFrame) {
      this.headYawSpring.target = webcamFrame.headYaw * settings.headTurnRange;
      this.headPitchSpring.target = webcamFrame.headPitch * settings.headTurnRange;
      this.headRollSpring.target =
        webcamFrame.headRoll * settings.headTurnRange + preset.headTiltBias;
      this.eyeXSpring.target = webcamFrame.eyeX * settings.eyeTrackRange;
      this.eyeYSpring.target = webcamFrame.eyeY * settings.eyeTrackRange;
      this.bodyLeanSpring.target = webcamFrame.headYaw * 1.25;
    } else {
      const timeSincePointer = t - this.lastPointerMoveTime;
      const idleLookX = Math.sin(t * 0.65) * 0.22 + Math.sin(t * 1.55) * 0.09;
      const idleLookY = Math.cos(t * 0.48) * 0.14;

      const usePointer = settings.mouseFollow && timeSincePointer < 6.0;
      const targetLookX = usePointer ? this.pointerX : idleLookX;
      const targetLookY = usePointer ? this.pointerY : idleLookY;

      const hoverPitchBias = this.state.hoverZone === 'head' ? -0.1 : this.state.isPetting ? 0.08 : 0;
      this.headYawSpring.target = targetLookX * 0.55 * settings.headTurnRange + choreoYaw;
      this.headPitchSpring.target =
        targetLookY * 0.4 * settings.headTurnRange + hoverPitchBias + choreoPitch;
      this.headRollSpring.target =
        targetLookX * 0.16 * settings.headTurnRange + preset.headTiltBias + choreoRoll;

      this.eyeXSpring.target = clamp(targetLookX * settings.eyeTrackRange + choreoEyeX, -1.1, 1.1);
      this.eyeYSpring.target = clamp(targetLookY * settings.eyeTrackRange + choreoEyeY, -1.1, 1.1);
      this.bodyLeanSpring.target = (usePointer ? targetLookX * settings.headTurnRange : 0);
    }

    this.peekScaleSpring.target = choreoPeek;
    this.hopYSpring.target = choreoHop;
    this.swayRotSpring.target = choreoSway;

    this.state.headYaw = this.headYawSpring.step(safeDt, { stiffness: 74, damping: 11 });
    this.state.headPitch = this.headPitchSpring.step(safeDt, { stiffness: 78, damping: 11 });
    this.state.headRoll = this.headRollSpring.step(safeDt, { stiffness: 62, damping: 10 });
    this.state.eyeX = this.eyeXSpring.step(safeDt, { stiffness: 180, damping: 16 });
    this.state.eyeY = this.eyeYSpring.step(safeDt, { stiffness: 180, damping: 16 });
    this.state.bounceY = this.bounceSpring.step(safeDt, { stiffness: 145, damping: 11 });
    const leanVal = this.bodyLeanSpring.step(safeDt, { stiffness: 48, damping: 9.5 });
    this.state.bodyLeanX = leanVal * 32;
    this.state.bodyLeanRot = leanVal * 0.08;
    this.state.peekScale = this.peekScaleSpring.step(safeDt, { stiffness: 65, damping: 11 });
    this.state.hopY = this.hopYSpring.step(safeDt, { stiffness: 190, damping: 13 });
    this.state.swayRot = this.swayRotSpring.step(safeDt, { stiffness: 75, damping: 10 });

    // 4. Natural Blinking + Cute Wink + Jelly Eye Reopen Bounce
    let blinkL = 0;
    let blinkR = 0;

    if (webcamFrame) {
      blinkL = webcamFrame.blinkL;
      blinkR = webcamFrame.blinkR;
    } else {
      if (settings.autoBlink && this.blinkProgress < 0) {
        this.blinkTimer -= animDt * Math.max(0.2, settings.blinkRate);
        if (this.blinkTimer <= 0) {
          this.blinkProgress = 0;
          this.doubleBlinkPending = Math.random() < 0.2;
        }
      }

      if (this.blinkProgress >= 0) {
        this.blinkProgress += safeDt * 5.6;
        if (this.blinkProgress >= 1) {
          if (this.doubleBlinkPending) {
            this.doubleBlinkPending = false;
            this.blinkProgress = 0;
          } else {
            this.blinkProgress = -1;
            this.blinkTimer = 2.2 + Math.random() * 2.6;
          }
        } else {
          const b =
            this.blinkProgress < 0.36
              ? this.blinkProgress / 0.36
              : 1 - (this.blinkProgress - 0.36) / 0.64;
          const curved = Math.sin(clamp(b, 0, 1) * Math.PI * 0.5);
          blinkL = curved;
          blinkR = curved;
        }
      }
    }

    const isBlinkingNow = blinkL > 0.55 || blinkR > 0.55;
    if (this.wasBlinking && !isBlinkingNow) {
      this.eyeBounceSpring.impulse(2.8);
    }
    this.wasBlinking = isBlinkingNow;
    this.state.eyeBounce = this.eyeBounceSpring.step(safeDt, { stiffness: 220, damping: 10 });

    const motionSquint = this.activeMotion === 'headpat' ? 0.32 : 0;
    this.state.winkR = expLerp(this.state.winkR, choreoWinkR, 18, safeDt);
    this.state.blinkL = clamp(blinkL + motionSquint * 0.45, 0, 1);
    this.state.blinkR = clamp(Math.max(blinkR, this.state.winkR) + motionSquint * 0.45, 0, 1);

    const targetHappyEyes =
      this.state.isPetting ||
      this.activeMotion === 'headpat' ||
      this.activeMotion === 'happy_sway' ||
      this.activeMotion === 'cheerful_greet'
        ? 1.0
        : effectiveExpr === 'happy'
          ? 0.92
          : 0;
    this.state.happyEyes = expLerp(this.state.happyEyes, targetHappyEyes, 12, safeDt);

    // 5. Playful Cat-Ear Twitch
    this.earTwitchTimer -= animDt;
    if (this.earTwitchTimer <= 0) {
      this.earTwitchTimer = 3.2 + Math.random() * 4.5;
      if (Math.random() < 0.5) {
        this.earTwitchLSpring.impulse(2.2);
      } else {
        this.earTwitchRSpring.impulse(-2.2);
      }
    }
    this.earTwitchLSpring.target = preset.earBias;
    this.earTwitchRSpring.target = -preset.earBias;
    this.state.earTwitchL = this.earTwitchLSpring.step(safeDt, { stiffness: 180, damping: 9 });
    this.state.earTwitchR = this.earTwitchRSpring.step(safeDt, { stiffness: 180, damping: 9 });

    // 6. Expression & Lip-Sync Blending
    const targetSmile = webcamFrame
      ? Math.max(preset.mouthSmile, webcamFrame.mouthSmile)
      : preset.mouthSmile;
    const targetBrowY = webcamFrame
      ? preset.browOffsetY - webcamFrame.browLift * 10
      : preset.browOffsetY;

    this.state.mouthSmile = expLerp(this.state.mouthSmile, targetSmile, 10, safeDt);
    this.state.blushOpacity = expLerp(this.state.blushOpacity, preset.blushOpacity, 8, safeDt);
    this.state.browOffsetY = expLerp(this.state.browOffsetY, targetBrowY, 10, safeDt);
    this.state.browTilt = expLerp(this.state.browTilt, preset.browTilt, 10, safeDt);
    this.state.eyeSquint = expLerp(this.state.eyeSquint, preset.eyeSquint, 10, safeDt);

    const rawMouth = webcamFrame ? Math.max(lipSyncLevel, webcamFrame.mouthOpen) : lipSyncLevel;
    const targetMouthOpen =
      effectiveExpr === 'surprised' ? Math.max(0.7, rawMouth) : clamp(rawMouth, 0, 1);
    this.state.mouthOpen = expLerp(this.state.mouthOpen, targetMouthOpen, 22, safeDt);
    this.state.mouthWide = expLerp(
      this.state.mouthWide,
      webcamFrame ? webcamFrame.mouthWide : this.state.mouthOpen * 0.25,
      18,
      safeDt,
    );
    this.state.jawDrop = this.state.mouthOpen * 3.5;

    return this.state;
  }
}
