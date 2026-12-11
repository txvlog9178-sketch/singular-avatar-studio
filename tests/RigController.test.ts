import { describe, expect, it } from 'vitest';
import { RigController } from '../src/engine/RigController';
import { DEFAULT_ANIMATION_SETTINGS } from '../src/types/avatar';

describe('RigController', () => {
  it('tracks pointer coordinates smoothly within clamped bounds', () => {
    const rig = new RigController();
    rig.setPointer(1, -0.5);
    for (let i = 0; i < 60; i++) {
      rig.update(1 / 60, DEFAULT_ANIMATION_SETTINGS, 0);
    }
    expect(rig.state.eyeX).toBeGreaterThan(0.5);
    expect(rig.state.eyeY).toBeLessThan(-0.2);
    expect(rig.state.headYaw).toBeGreaterThan(0.15);
  });

  it('blends expression presets smoothly', () => {
    const rig = new RigController();
    rig.setExpression('shy');
    for (let i = 0; i < 45; i++) {
      rig.update(1 / 60, DEFAULT_ANIMATION_SETTINGS, 0);
    }
    expect(rig.state.blushOpacity).toBeGreaterThan(0.75);
    expect(rig.state.expression).toBe('shy');
  });

  it('triggers click motion and clears activeMotion after duration', () => {
    const rig = new RigController();
    rig.triggerMotion('headpat');
    expect(rig.state.activeMotion).toBe('headpat');

    for (let i = 0; i < 120; i++) {
      rig.update(1 / 60, DEFAULT_ANIMATION_SETTINGS, 0);
    }
    expect(rig.state.activeMotion).toBeNull();
  });

  it('drives mouthOpen from lipSyncLevel', () => {
    const rig = new RigController();
    for (let i = 0; i < 20; i++) {
      rig.update(1 / 60, DEFAULT_ANIMATION_SETTINGS, 0.85);
    }
    expect(rig.state.mouthOpen).toBeGreaterThan(0.6);
  });

  it('produces strong expressive motion for cute choreographed actions', () => {
    const rig = new RigController();
    rig.triggerMotion('tilt_cute');
    for (let i = 0; i < 55; i++) {
      rig.update(1 / 60, DEFAULT_ANIMATION_SETTINGS, 0);
    }
    expect(Math.abs(rig.state.headRoll)).toBeGreaterThan(0.15);

    rig.triggerMotion('curious_peek');
    for (let i = 0; i < 45; i++) {
      rig.update(1 / 60, DEFAULT_ANIMATION_SETTINGS, 0);
    }
    expect(rig.state.peekScale).toBeGreaterThan(1.05);

    rig.triggerMotion('excited_hop');
    for (let i = 0; i < 36; i++) {
      rig.update(1 / 60, DEFAULT_ANIMATION_SETTINGS, 0);
    }
    expect(rig.state.hopY).toBeLessThan(-25);
  });
});
