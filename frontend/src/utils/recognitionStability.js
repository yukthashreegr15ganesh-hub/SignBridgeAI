/**
 * Pure state reducer for consecutive-frame stability and cooldown gating.
 * Separates measured model softmax confidence from our custom frame-stability score.
 */

export function createStabilityState() {
  return {
    candidateLabel: null,
    consecutiveCount: 0,
    lastConfirmedLabel: null,
    lastConfirmedAt: 0,
  };
}

export function stepStabilityTracker(
  prevState,
  {
    label = null,
    confidence = 0,
    isUncertain = true,
    requiredFrames = 5,
    cooldownMs = 1400,
    nowMs = Date.now(),
  }
) {
  if (!label || isUncertain) {
    return {
      nextState: {
        ...prevState,
        candidateLabel: null,
        consecutiveCount: 0,
      },
      stabilityScore: 0,
      shouldConfirm: false,
      inCooldown: nowMs - prevState.lastConfirmedAt < cooldownMs,
      cooldownRemainingMs: Math.max(0, cooldownMs - (nowMs - prevState.lastConfirmedAt)),
    };
  }

  const sameCandidate = prevState.candidateLabel === label;
  const consecutiveCount = sameCandidate ? prevState.consecutiveCount + 1 : 1;
  const stabilityScore = Math.min(1, Number((consecutiveCount / Math.max(1, requiredFrames)).toFixed(2)));
  const elapsedSinceLastConfirm = nowMs - prevState.lastConfirmedAt;
  const inCooldown = elapsedSinceLastConfirm < cooldownMs;

  const readyByStability = consecutiveCount >= requiredFrames;
  // Require cooldown to elapse before confirming the same letter again (or any rapid repeat)
  const shouldConfirm = readyByStability && !inCooldown;

  const nextState = {
    candidateLabel: label,
    consecutiveCount: shouldConfirm ? 0 : consecutiveCount,
    lastConfirmedLabel: shouldConfirm ? label : prevState.lastConfirmedLabel,
    lastConfirmedAt: shouldConfirm ? nowMs : prevState.lastConfirmedAt,
  };

  return {
    nextState,
    stabilityScore,
    shouldConfirm,
    confirmedLetter: shouldConfirm ? label : null,
    confirmedConfidence: shouldConfirm ? confidence : null,
    inCooldown,
    cooldownRemainingMs: Math.max(0, cooldownMs - elapsedSinceLastConfirm),
  };
}
