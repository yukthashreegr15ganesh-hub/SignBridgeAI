import * as ort from 'onnxruntime-web/wasm';

const ONNX_MODEL_PATH = import.meta.env.VITE_ISL_ONNX_MODEL_PATH || '/models/signbridge_cnn.onnx';
const LABEL_MAPPING_PATH = import.meta.env.VITE_ISL_LABEL_MAPPING_PATH || '/models/label_mapping.json';

function softmax(arr) {
  let maxVal = -Infinity;
  for (let i = 0; i < arr.length; i += 1) {
    if (arr[i] > maxVal) maxVal = arr[i];
  }
  const exps = new Float32Array(arr.length);
  let sum = 0;
  for (let i = 0; i < arr.length; i += 1) {
    const e = Math.exp(arr[i] - maxVal);
    exps[i] = e;
    sum += e;
  }
  for (let i = 0; i < arr.length; i += 1) {
    exps[i] /= sum;
  }
  return exps;
}

class OnnxClassifierService {
  constructor() {
    this.session = null;
    this.classes = [];
    this.inputSize = 96;
    this.loadPromise = null;
    this.cropCanvas = null;
  }

  async ensureLoaded() {
    if (this.session && this.classes.length > 0) return;
    if (!this.loadPromise) {
      this.loadPromise = (async () => {
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.wasmPaths = {
          wasm: '/wasm/ort-wasm-simd-threaded.wasm',
        };
        const mapResp = await fetch(LABEL_MAPPING_PATH);
        if (!mapResp.ok) throw new Error(`Failed to fetch label mapping (${mapResp.status}).`);
        const mapping = await mapResp.json();
        this.classes = mapping.classes || [];
        this.inputSize = mapping.input_size || 96;

        this.session = await ort.InferenceSession.create(ONNX_MODEL_PATH, {
          executionProviders: ['wasm'],
        });
      })().catch((err) => {
        this.loadPromise = null;
        throw err;
      });
    }
    return this.loadPromise;
  }

  /**
   * Crop the hand ROI from a video or image element, resize to 96x96 RGB [-1, 1],
   * and run ONNX inference locally in the browser.
   */
  async classifySource(sourceElement, roiBox = null, confidenceThreshold = 0.55) {
    await this.ensureLoaded();

    const size = this.inputSize;
    if (!this.cropCanvas) {
      this.cropCanvas = document.createElement('canvas');
    }
    this.cropCanvas.width = size;
    this.cropCanvas.height = size;
    const ctx = this.cropCanvas.getContext('2d', { willReadFrequently: true });

    const srcW = sourceElement.videoWidth || sourceElement.naturalWidth || sourceElement.width;
    const srcH = sourceElement.videoHeight || sourceElement.naturalHeight || sourceElement.height;

    if (roiBox) {
      ctx.drawImage(
        sourceElement,
        roiBox.x,
        roiBox.y,
        roiBox.width,
        roiBox.height,
        0,
        0,
        size,
        size
      );
    } else {
      ctx.drawImage(sourceElement, 0, 0, srcW, srcH, 0, 0, size, size);
    }

    const { data } = ctx.getImageData(0, 0, size, size);
    const hw = size * size;
    const inputData = new Float32Array(3 * hw);

    for (let i = 0; i < hw; i += 1) {
      const p = i * 4;
      inputData[i] = (data[p] / 255.0 - 0.5) / 0.5;
      inputData[hw + i] = (data[p + 1] / 255.0 - 0.5) / 0.5;
      inputData[2 * hw + i] = (data[p + 2] / 255.0 - 0.5) / 0.5;
    }

    const tensor = new ort.Tensor('float32', inputData, [1, 3, size, size]);
    const results = await this.session.run({ input: tensor });
    const logits = results.logits.data;
    const probs = softmax(logits);

    const indexed = Array.from(probs, (p, idx) => ({
      label: this.classes[idx],
      confidence: Number(p.toFixed(4)),
    })).sort((a, b) => b.confidence - a.confidence);

    const best = indexed[0];
    const isUncertain = !best || best.confidence < confidenceThreshold;

    return {
      predictedLabel: isUncertain ? null : best.label,
      bestCandidate: best?.label || null,
      confidence: best?.confidence || 0,
      isUncertain,
      topPredictions: indexed.slice(0, 3),
    };
  }
}

export const onnxClassifierService = new OnnxClassifierService();
