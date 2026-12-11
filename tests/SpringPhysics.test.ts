import { describe, expect, it } from 'vitest';
import {
  sampleChainWave,
  sampleOrganicBreath,
  sampleOrganicWind,
  SpringChain3,
  SpringScalar,
} from '../src/engine/SpringPhysics';

describe('SpringScalar', () => {
  it('converges smoothly toward target', () => {
    const spring = new SpringScalar(0);
    spring.target = 1;
    for (let i = 0; i < 180; i++) {
      spring.step(1 / 60, { stiffness: 120, damping: 14 });
    }
    expect(spring.value).toBeCloseTo(1, 2);
    expect(Math.abs(spring.velocity)).toBeLessThan(0.05);
  });

  it('responds to impulse and decays back to zero', () => {
    const spring = new SpringScalar(0);
    spring.impulse(5);
    const peak = spring.step(0.016, { stiffness: 110, damping: 10 });
    expect(peak).toBeGreaterThan(0);

    for (let i = 0; i < 240; i++) {
      spring.step(1 / 60, { stiffness: 110, damping: 10 });
    }
    expect(spring.value).toBeCloseTo(0, 2);
  });

  it('stays numerically stable under large frame delta', () => {
    const spring = new SpringScalar(0);
    spring.target = 0.5;
    for (let i = 0; i < 10; i++) {
      const val = spring.step(2.5, { stiffness: 180, damping: 8 });
      expect(Number.isFinite(val)).toBe(true);
      expect(Math.abs(val)).toBeLessThan(2);
    }
  });

  it('samples bounded organic wind', () => {
    for (let t = 0; t < 20; t += 0.3) {
      const w = sampleOrganicWind(t);
      expect(w).toBeGreaterThanOrEqual(-1.2);
      expect(w).toBeLessThanOrEqual(1.2);
    }
  });
});

describe('SpringChain3 & sampleOrganicBreath', () => {
  it('propagates root motion down the 3-segment chain with lag and tip amplification', () => {
    const chain = new SpringChain3();
    for (let i = 0; i < 12; i++) {
      chain.step(1 / 60, 0.4, 0.2, { stiffness: 110, damping: 10 });
    }
    const [s0, s1, s2] = chain.values;
    expect(s0).toBeGreaterThan(0);
    expect(s1).toBeGreaterThan(0);
    expect(s2).toBeGreaterThan(0);

    // Let settle toward rootTarget=0.4 (s1 -> 1.18*s0, s2 -> 1.22*s1)
    for (let i = 0; i < 240; i++) {
      chain.step(1 / 60, 0.4, 0, { stiffness: 110, damping: 12 });
    }
    const settled = chain.values;
    expect(settled[0]).toBeCloseTo(0.4, 2);
    expect(settled[2]).toBeGreaterThan(settled[1]);
  });

  it('interpolates chain wave smoothly from 0 at root to tip sample', () => {
    const samples: [number, number, number] = [0.2, 0.5, 0.9];
    expect(sampleChainWave(0, samples)).toBeCloseTo(0, 4);
    expect(sampleChainWave(0.3333, samples)).toBeCloseTo(0.2, 3);
    expect(sampleChainWave(0.6666, samples)).toBeCloseTo(0.5, 3);
    expect(sampleChainWave(1, samples)).toBeCloseTo(0.9, 3);
  });

  it('samples bounded asymmetric organic breathing curve', () => {
    let minVal = 99;
    let maxVal = -99;
    for (let p = 0; p < Math.PI * 4; p += 0.05) {
      const b = sampleOrganicBreath(p);
      expect(b).toBeGreaterThanOrEqual(-1.001);
      expect(b).toBeLessThanOrEqual(1.001);
      if (b < minVal) minVal = b;
      if (b > maxVal) maxVal = b;
    }
    expect(minVal).toBeLessThan(-0.95);
    expect(maxVal).toBeGreaterThan(0.95);
  });
});
