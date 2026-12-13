import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const WASM_PATH = import.meta.env.VITE_MEDIAPIPE_WASM_PATH || '/wasm';
const MODEL_PATH = import.meta.env.VITE_HAND_LANDMARKER_MODEL_PATH || '/models/hand_landmarker.task';

class HandLandmarkerService {
  constructor() {
    this.filesetPromise = null;
    this.instances = { VIDEO: null, IMAGE: null };
    this.loadingPromises = { VIDEO: null, IMAGE: null };
  }

  async getFileset() {
    if (!this.filesetPromise) {
      this.filesetPromise = FilesetResolver.forVisionTasks(WASM_PATH).catch((err) => {
        this.filesetPromise = null;
        throw new Error(`Failed to load MediaPipe WASM from ${WASM_PATH}: ${err?.message || err}`);
      });
    }
    return this.filesetPromise;
  }

  async getLandmarker({ runningMode = 'VIDEO', numHands = 2, minConfidence = 0.45 } = {}) {
    const mode = runningMode === 'IMAGE' ? 'IMAGE' : 'VIDEO';
    if (this.instances[mode]) {
      await this.instances[mode].setOptions({
        numHands,
        minHandDetectionConfidence: minConfidence,
        minHandPresenceConfidence: minConfidence,
        minTrackingConfidence: minConfidence,
      });
      return this.instances[mode];
    }
    if (!this.loadingPromises[mode]) {
      this.loadingPromises[mode] = (async () => {
        const vision = await this.getFileset();
        const landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'GPU' },
          runningMode: mode,
          numHands,
          minHandDetectionConfidence: minConfidence,
          minHandPresenceConfidence: minConfidence,
          minTrackingConfidence: minConfidence,
        }).catch(() =>
          HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: MODEL_PATH, delegate: 'CPU' },
            runningMode: mode,
            numHands,
            minHandDetectionConfidence: minConfidence,
            minHandPresenceConfidence: minConfidence,
            minTrackingConfidence: minConfidence,
          })
        );
        this.instances[mode] = landmarker;
        return landmarker;
      })().catch((err) => {
        this.loadingPromises[mode] = null;
        throw err;
      });
    }
    return this.loadingPromises[mode];
  }
}

export const handLandmarkerService = new HandLandmarkerService();

/**
 * Compute a square ROI bounding box in pixel coordinates covering all detected hands (1 or 2)
 * with padding so two-handed ISL signs are framed cleanly.
 */
export function computeHandsBoundingBox(landmarksList, frameWidth, frameHeight, paddingRatio = 0.28) {
  if (!landmarksList || landmarksList.length === 0) return null;

  let minX = 1;
  let minY = 1;
  let maxX = 0;
  let maxY = 0;

  for (const hand of landmarksList) {
    for (const lm of hand) {
      if (lm.x < minX) minX = lm.x;
      if (lm.y < minY) minY = lm.y;
      if (lm.x > maxX) maxX = lm.x;
      if (lm.y > maxY) maxY = lm.y;
    }
  }

  const boxW = (maxX - minX) * frameWidth;
  const boxH = (maxY - minY) * frameHeight;
  const side = Math.max(boxW, boxH, 48) * (1 + paddingRatio * 2);

  const cx = ((minX + maxX) / 2) * frameWidth;
  const cy = ((minY + maxY) / 2) * frameHeight;

  const x0 = Math.max(0, Math.round(cx - side / 2));
  const y0 = Math.max(0, Math.round(cy - side / 2));
  const x1 = Math.min(frameWidth, Math.round(cx + side / 2));
  const y1 = Math.min(frameHeight, Math.round(cy + side / 2));

  return {
    x: x0,
    y: y0,
    width: Math.max(16, x1 - x0),
    height: Math.max(16, y1 - y0),
  };
}

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export function drawLandmarkAndRoiOverlay(
  ctx,
  width,
  height,
  landmarksList,
  roiBox,
  { showLandmarks = true, isMirrored = true } = {}
) {
  ctx.clearRect(0, 0, width, height);
  if (!landmarksList || landmarksList.length === 0) return;

  const mapX = (nx) => (isMirrored ? (1 - nx) * width : nx * width);
  const mapY = (ny) => ny * height;

  if (roiBox) {
    const drawX = isMirrored ? width - (roiBox.x + roiBox.width) : roiBox.x;
    ctx.strokeStyle = '#0d9488';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(drawX, roiBox.y, roiBox.width, roiBox.height);
    ctx.setLineDash([]);
  }

  if (!showLandmarks) return;

  for (const lms of landmarksList) {
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.moveTo(mapX(lms[a].x), mapY(lms[a].y));
      ctx.lineTo(mapX(lms[b].x), mapY(lms[b].y));
    }
    ctx.stroke();

    for (let i = 0; i < lms.length; i += 1) {
      ctx.beginPath();
      ctx.arc(mapX(lms[i].x), mapY(lms[i].y), i % 4 === 0 && i > 0 ? 4.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#0284c7';
      ctx.stroke();
    }
  }
}
