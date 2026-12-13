const STORAGE_KEY = 'signbridge_ai_settings_v1';

export const DEFAULT_SETTINGS = {
  cameraDeviceId: '',
  confidenceThreshold: 0.55,
  requiredStabilityFrames: 5,
  cooldownMs: 1400,
  autoAppendConfirmed: true,
  showLandmarks: true,
  mirrorPreview: true,
  speechRate: 1.0,
};

export function loadSettings() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      cameraDeviceId: typeof parsed.cameraDeviceId === 'string' ? parsed.cameraDeviceId : '',
      confidenceThreshold: clamp(parsed.confidenceThreshold, 0.2, 0.95, 0.55),
      requiredStabilityFrames: Math.round(clamp(parsed.requiredStabilityFrames, 2, 15, 5)),
      cooldownMs: Math.round(clamp(parsed.cooldownMs, 400, 4000, 1400)),
      autoAppendConfirmed:
        typeof parsed.autoAppendConfirmed === 'boolean' ? parsed.autoAppendConfirmed : true,
      showLandmarks: typeof parsed.showLandmarks === 'boolean' ? parsed.showLandmarks : true,
      mirrorPreview: typeof parsed.mirrorPreview === 'boolean' ? parsed.mirrorPreview : true,
      speechRate: clamp(parsed.speechRate, 0.6, 1.6, 1.0),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(next) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function resetStoredSettings() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  return { ...DEFAULT_SETTINGS };
}

function clamp(val, min, max, fallback) {
  const n = Number(val);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}
