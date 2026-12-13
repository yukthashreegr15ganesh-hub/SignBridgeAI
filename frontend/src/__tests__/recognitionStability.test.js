import { describe, expect, it } from 'vitest';
import { createStabilityState, stepStabilityTracker } from '../utils/recognitionStability.js';

describe('recognitionStability and cooldown', () => {
  it('requires consecutive stable frames before confirming and enforces cooldown', () => {
    let state = createStabilityState();

    // Frame 1 and 2: building stability (required = 3)
    let step = stepStabilityTracker(state, {
      label: 'A',
      confidence: 0.91,
      isUncertain: false,
      requiredFrames: 3,
      cooldownMs: 1500,
      nowMs: 2000,
    });
    state = step.nextState;
    expect(step.shouldConfirm).toBe(false);
    expect(step.stabilityScore).toBeCloseTo(0.33, 1);

    step = stepStabilityTracker(state, {
      label: 'A',
      confidence: 0.92,
      isUncertain: false,
      requiredFrames: 3,
      cooldownMs: 1500,
      nowMs: 2100,
    });
    state = step.nextState;
    expect(step.shouldConfirm).toBe(false);

    // Frame 3: confirms 'A'
    step = stepStabilityTracker(state, {
      label: 'A',
      confidence: 0.94,
      isUncertain: false,
      requiredFrames: 3,
      cooldownMs: 1500,
      nowMs: 2200,
    });
    state = step.nextState;
    expect(step.shouldConfirm).toBe(true);
    expect(step.confirmedLetter).toBe('A');

    // Immediate next 3 frames within cooldown (< 1500ms) must NOT re-append 'A'
    for (const t of [2300, 2400, 2500]) {
      step = stepStabilityTracker(state, {
        label: 'A',
        confidence: 0.95,
        isUncertain: false,
        requiredFrames: 3,
        cooldownMs: 1500,
        nowMs: t,
      });
      state = step.nextState;
      expect(step.shouldConfirm).toBe(false);
      expect(step.inCooldown).toBe(true);
    }

    // After cooldown expires (>= 3700ms) and 3 stable frames, confirms again
    for (const t of [3800, 3900]) {
      step = stepStabilityTracker(state, {
        label: 'B',
        confidence: 0.89,
        isUncertain: false,
        requiredFrames: 3,
        cooldownMs: 1500,
        nowMs: t,
      });
      state = step.nextState;
      expect(step.shouldConfirm).toBe(false);
    }
    step = stepStabilityTracker(state, {
      label: 'B',
      confidence: 0.9,
      isUncertain: false,
      requiredFrames: 3,
      cooldownMs: 1500,
      nowMs: 4000,
    });
    expect(step.shouldConfirm).toBe(true);
    expect(step.confirmedLetter).toBe('B');
  });

  it('resets stability on uncertain or empty frames', () => {
    let state = createStabilityState();
    let step = stepStabilityTracker(state, {
      label: 'L',
      confidence: 0.88,
      isUncertain: false,
      requiredFrames: 3,
      cooldownMs: 1000,
      nowMs: 2000,
    });
    state = step.nextState;
    expect(state.consecutiveCount).toBe(1);

    step = stepStabilityTracker(state, {
      label: null,
      confidence: 0.2,
      isUncertain: true,
      requiredFrames: 3,
      cooldownMs: 1000,
      nowMs: 2100,
    });
    expect(step.stabilityScore).toBe(0);
    expect(step.nextState.consecutiveCount).toBe(0);
  });
});
