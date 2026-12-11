export interface SpringParams {
  stiffness: number;
  damping: number;
}

/**
 * Second-order damped harmonic oscillator with sub-stepping so large frame
 * deltas (e.g. tab switches) remain numerically stable.
 */
export class SpringScalar {
  value: number;
  velocity: number;
  target: number;

  constructor(initial = 0) {
    this.value = initial;
    this.velocity = 0;
    this.target = initial;
  }

  impulse(deltaVelocity: number): void {
    this.velocity += deltaVelocity;
  }

  reset(value = 0): void {
    this.value = value;
    this.velocity = 0;
    this.target = value;
  }

  step(dt: number, params: SpringParams): number {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    if (clampedDt <= 0) return this.value;

    const subSteps = clampedDt > 0.018 ? 3 : 2;
    const h = clampedDt / subSteps;

    for (let i = 0; i < subSteps; i++) {
      const force = (this.target - this.value) * params.stiffness;
      const dampingForce = this.velocity * params.damping;
      const accel = force - dampingForce;
      this.velocity += accel * h;
      this.value += this.velocity * h;
    }

    return this.value;
  }
}

/**
 * 3-segment coupled damped spring chain (root -> mid -> tip) for true S-curve
 * Live2D-style wave lag on hair, bangs, ribbons, and tails.
 */
export class SpringChain3 {
  readonly nodes: [SpringScalar, SpringScalar, SpringScalar] = [
    new SpringScalar(0),
    new SpringScalar(0),
    new SpringScalar(0),
  ];

  impulse(deltaVelocity: number): void {
    this.nodes[0].impulse(deltaVelocity * 0.55);
    this.nodes[1].impulse(deltaVelocity * 0.85);
    this.nodes[2].impulse(deltaVelocity * 1.15);
  }

  reset(value = 0): void {
    this.nodes[0].reset(value);
    this.nodes[1].reset(value);
    this.nodes[2].reset(value);
  }

  step(
    dt: number,
    rootTarget: number,
    rootVelocityImpulse: number,
    params: SpringParams,
  ): [number, number, number] {
    this.nodes[0].target = rootTarget;
    this.nodes[0].impulse(rootVelocityImpulse * 0.6);
    const s0 = this.nodes[0].step(dt, {
      stiffness: params.stiffness * 1.15,
      damping: params.damping * 1.05,
    });

    this.nodes[1].target = s0 * 1.18;
    this.nodes[1].impulse(rootVelocityImpulse * 0.85);
    const s1 = this.nodes[1].step(dt, {
      stiffness: params.stiffness * 0.88,
      damping: params.damping * 0.92,
    });

    this.nodes[2].target = s1 * 1.22;
    this.nodes[2].impulse(rootVelocityImpulse * 1.05);
    const s2 = this.nodes[2].step(dt, {
      stiffness: params.stiffness * 0.68,
      damping: params.damping * 0.82,
    });

    return [s0, s1, s2];
  }

  get values(): [number, number, number] {
    return [this.nodes[0].value, this.nodes[1].value, this.nodes[2].value];
  }
}

/**
 * Evaluates a smooth cubic-like wave along normalized bone length t in [0, 1]
 * from 3 coupled spring samples [s0, s1, s2].
 */
export function sampleChainWave(t: number, samples: [number, number, number]): number {
  const u = Math.max(0, Math.min(1, t));
  const [s0, s1, s2] = samples;
  if (u <= 0.3333) {
    const k = u / 0.3333;
    return s0 * (k * k * (3 - 2 * k));
  }
  if (u <= 0.6666) {
    const k = (u - 0.3333) / 0.3333;
    const smooth = k * k * (3 - 2 * k);
    return s0 + (s1 - s0) * smooth;
  }
  const k = (u - 0.6666) / 0.3334;
  const smooth = k * k * (3 - 2 * k);
  return s1 + (s2 - s1) * smooth;
}

/**
 * Asymmetric organic breathing curve: ~38% inhale, brief crest pause, ~62% smooth exhale.
 * Returns normalized value in [-1, 1].
 */
export function sampleOrganicBreath(phase: number): number {
  const twoPi = Math.PI * 2;
  const cycle = ((phase % twoPi) + twoPi) % twoPi / twoPi; // 0..1
  if (cycle < 0.38) {
    const t = cycle / 0.38;
    return -Math.cos(t * Math.PI); // -1 -> +1
  }
  const t = (cycle - 0.38) / 0.62;
  // Slightly held crest followed by gentle exhale
  const eased = Math.pow(t, 1.15);
  return Math.cos(eased * Math.PI); // +1 -> -1
}

/**
 * Dual-frequency organic breeze generator for subtle living hair & accessory motion.
 */
export function sampleOrganicWind(time: number, phaseOffset = 0): number {
  const t = time + phaseOffset;
  return (
    Math.sin(t * 1.35) * 0.55 +
    Math.sin(t * 2.73 + 1.1) * 0.3 +
    Math.cos(t * 0.61 + 2.4) * 0.25
  );
}
