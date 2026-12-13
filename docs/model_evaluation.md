# SignBridge AI — Model Evaluation Report

## 1. Dataset & Leakage-Free Splits

- **Source**: [ayeshatasnim-h/Indian-Sign-Language-dataset](https://github.com/ayeshatasnim-h/Indian-Sign-Language-dataset)
- **License**: `Apache-2.0`
- **Raw Dataset**: `12,637` JPEG images across `26` static alphabet classes (`A`–`Z`, `486` per class and `487` in `J`), `0` corrupt files.
- **Deduplication & Clustering (`ml/prepare_dataset.py`)**:
  - Removed `13` exact MD5 duplicates (`7` in `X`, `6` in `V`), leaving **`12,624` unique images**.
  - Clustered visually near-identical augmented copies per class using `AgglomerativeClustering(metric="cosine", linkage="average", distance_threshold=0.015)`.
  - Split via `StratifiedGroupKFold(n_splits=7)` with **zero cluster or MD5 overlap** across splits:
    - **Train**: `9,126` images
    - **Validation**: `1,633` images
    - **Test (held-out)**: `1,865` images

---

## 2. MediaPipe Landmark Benchmark (`ml/extract_landmarks.py`)

Before committing to an architecture, all `12,624` unique dataset images were evaluated through `MediaPipe Hand Landmarker` (`hand_landmarker.task`, upscaled to `256x256` with `24px` white padding, minimum detection confidence `0.35`):

- **Overall hand detection rate**: `3,854 / 12,624` (**30.53%**)
- **Detected subset sizes**: `3,239` train+val samples / `615` test samples
- **Baseline `MLPClassifier` on 131-dim normalized 2-hand landmarks (detected subset only)**:
  - **Test Accuracy (on detected subset)**: `62.28%`
  - **Macro F1 (on detected subset)**: `52.85%`

**Why hybrid ROI + CNN won**: Many images in the `100x100` dataset lack visible wrists, are heavily pixelated/cropped, or overlap both hands in close two-hand ISL formations (e.g., `X` 14.4% detection, `O` 18.1%, `W` 18.1%). Training the primary classifier directly on normalized RGB crops (`[1, 3, 96, 96]`) guarantees **100% dataset coverage**, while browser-side MediaPipe Hand Landmarker provides hand-presence gating, optional tight ROI cropping, and skeletal visualization in the Live Recognition Studio and Image Recognition pages.

---

## 3. Model Comparison (Held-Out Test Set: 1,865 Images)

| Model | Input Representation | Parameters / Size | Test Accuracy | Macro Precision | Macro Recall | Macro F1 | Weighted F1 |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Baseline**: Spatial Gradient Histogram (`HOG-8x8`) + RGB Grid + `LogisticRegression` | Hand-crafted `HOG-8x8` + color grid | Classical linear model | `80.86%` | `78.68%` | `80.05%` | `78.44%` | `80.74%` |
| **Primary**: `SignBridgeCNN` (Depthwise-Separable Residual CNN) | Normalized `[1, 3, 96, 96]` RGB | `106,330` params / `425,937` bytes (`416.0 KB` ONNX) | **`81.02%`** | **`79.46%`** | **`81.13%`** | **`78.85%`** | **`80.52%`** |

### Training & Inference Highlights
- **Training epochs**: `16` epochs completed (`SignBridgeCNN`).
- **Best validation checkpoint**: Epoch `14` (`val_accuracy = 73.97%`, `train_accuracy = 95.85%`, `train_loss = 0.5982`).
- **ONNX CPU latency**: **`0.721 ms / image`** (`onnxruntime`).
- **Memory footprint**: Suitable for both Render Free (`512 MB` RAM limit) without PyTorch in production and browser WASM (`onnxruntime-web`).

---

## 4. Per-Class Test Performance (`SignBridgeCNN`, N = 1,865)

| Class | Precision | Recall | F1-Score | Baseline F1 | Test Support | MediaPipe Detection Rate |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `A` | 98.75% | 84.95% | 91.33% | 87.96% | 93 | 194/486 (39.9%) |
| `B` | 98.11% | 85.25% | 91.23% | 68.63% | 61 | 175/486 (36.0%) |
| `C` | 79.12% | 97.30% | 87.27% | 92.41% | 74 | 179/486 (36.8%) |
| `D` | 85.48% | 74.65% | 79.70% | 80.50% | 71 | 164/486 (33.7%) |
| `E` | 70.18% | 100.00% | 82.47% | 85.71% | 80 | 198/486 (40.7%) |
| `F` | 83.33% | 71.43% | 76.92% | 73.68% | 56 | 119/486 (24.5%) |
| `G` | 68.57% | 100.00% | 81.36% | 73.02% | 24 | 167/486 (34.4%) |
| `H` | 84.62% | 80.49% | 82.50% | 71.60% | 41 | 119/486 (24.5%) |
| `I` | 53.85% | 100.00% | 70.00% | 73.47% | 21 | 147/486 (30.2%) |
| `J` | 71.88% | 71.88% | 71.88% | 74.38% | 64 | 140/487 (28.7%) |
| `K` | 86.52% | 86.52% | 86.52% | 86.21% | 89 | 226/486 (46.5%) |
| `L` | 97.47% | 89.53% | 93.33% | 97.14% | 86 | 175/486 (36.0%) |
| `M` | 36.67% | 71.74% | 48.53% | 60.18% | 46 | 129/486 (26.5%) |
| `N` | 60.71% | 17.89% | 27.64% | 67.78% | 95 | 133/486 (27.4%) |
| `O` | 73.33% | 58.93% | 65.35% | 68.00% | 56 | 88/486 (18.1%) |
| `P` | 78.65% | 72.92% | 75.68% | 89.73% | 96 | 178/486 (36.6%) |
| `Q` | 64.29% | 75.00% | 69.23% | 62.92% | 36 | 135/486 (27.8%) |
| `R` | 64.38% | 73.44% | 68.61% | 81.74% | 64 | 167/486 (34.4%) |
| `S` | 100.00% | 83.33% | 90.91% | 69.70% | 72 | 150/486 (30.9%) |
| `T` | 90.24% | 99.11% | 94.47% | 81.00% | 112 | 203/486 (41.8%) |
| `U` | 89.66% | 92.04% | 90.83% | 90.61% | 113 | 114/486 (23.5%) |
| `V` | 91.38% | 70.67% | 79.70% | 59.20% | 75 | 118/480 (24.6%) |
| `W` | 99.04% | 97.17% | 98.10% | 90.20% | 106 | 88/486 (18.1%) |
| `X` | 76.62% | 85.51% | 80.82% | 75.00% | 69 | 69/479 (14.4%) |
| `Y` | 73.33% | 84.62% | 78.57% | 84.68% | 52 | 136/486 (28.0%) |
| `Z` | 89.72% | 84.96% | 87.27% | 94.01% | 113 | 143/486 (29.4%) |

---

## 5. Top Confusion Pairs & Error Analysis

The largest off-diagonal confusions on the held-out test set are:

- True `N` → Predicted `M`: `49` samples (visually similar two-hand multi-finger placement on the opposite palm in low-resolution `100x100` crops)
- True `N` → Predicted `R`: `16` samples
- True `F` → Predicted `E`: `15` samples
- True `O` → Predicted `C`: `14` samples (curved single-hand aperture closely resembles `C` under rotated viewpoints)
- True `V` → Predicted `U`: `10` samples
- True `S` → Predicted `G`: `9` samples
- True `Q` → Predicted `T`: `9` samples
- True `D` → Predicted `P`: `9` samples
- True `A` → Predicted `X`: `9` samples
- True `R` → Predicted `J`: `8` samples
- True `N` → Predicted `J`: `8` samples
- True `H` → Predicted `M`: `8` samples

---

## 6. Full 26x26 Test Confusion Matrix (`SignBridgeCNN`)

Rows represent **True Labels** (`A`–`Z`); columns represent **Predicted Labels** (`A`–`Z`).

```text
T\P   A   B   C   D   E   F   G   H   I   J   K   L   M   N   O   P   Q   R   S   T   U   V   W   X   Y   Z
 A   79   1   1   0   0   3   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   9   0   0
 B    0  52   0   0   4   0   0   0   0   0   0   0   0   0   5   0   0   0   0   0   0   0   0   0   0   0
 C    0   0  72   2   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0
 D    0   0   0  53   0   0   0   0   0   0   0   0   0   0   0   9   0   0   0   0   1   0   0   0   7   1
 E    0   0   0   0  80   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0
 F    0   0   0   0  15  40   0   0   0   1   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0
 G    0   0   0   0   0   0  24   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0
 H    0   0   0   0   0   0   0  33   0   0   0   0   8   0   0   0   0   0   0   0   0   0   0   0   0   0
 I    0   0   0   0   0   0   0   0  21   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0
 J    0   0   0   0   6   0   0   0   6  46   0   0   0   0   0   0   0   6   0   0   0   0   0   0   0   0
 K    0   0   0   0   0   0   0   0   0   0  77   0   0   0   0   2   2   3   0   0   0   0   0   5   0   0
 L    0   0   4   0   0   0   0   0   0   0   2  77   0   0   0   1   0   0   0   0   1   1   0   0   0   0
 M    0   0   0   0   0   0   0   4   0   0   0   0  33   7   0   0   0   0   0   0   0   0   0   0   0   2
 N    0   0   0   0   1   0   1   2   0   8   0   0  49  17   0   0   0  16   0   0   0   0   0   0   1   0
 O    0   0  14   0   0   0   0   0   0   0   3   0   0   0  33   0   6   0   0   0   0   0   0   0   0   0
 P    0   0   0   1   6   0   0   0   0   0   6   0   0   0   2  70   7   1   0   0   0   0   0   3   0   0
 Q    0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0  27   0   0   9   0   0   0   0   0   0
 R    0   0   0   0   1   0   0   0   4   8   0   0   0   4   0   0   0  47   0   0   0   0   0   0   0   0
 S    0   0   0   0   0   1   9   0   2   0   0   0   0   0   0   0   0   0  60   0   0   0   0   0   0   0
 T    0   0   0   0   1   0   0   0   0   0   0   0   0   0   0   0   0   0   0 111   0   0   0   0   0   0
 U    0   0   0   0   0   0   0   0   0   0   0   0   0   0   4   0   0   0   0   0 104   1   0   0   0   4
 V    0   0   0   0   0   0   0   0   0   0   0   2   0   0   1   0   0   0   0   3  10  53   0   0   6   0
 W    0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0 103   1   0   2
 X    1   0   0   0   0   4   0   0   0   1   0   0   0   0   0   0   0   0   0   0   0   3   1  59   0   0
 Y    0   0   0   0   0   0   0   0   6   0   0   0   0   0   0   0   0   0   0   0   0   0   0   0  44   2
 Z    0   0   0   6   0   0   1   0   0   0   1   0   0   0   0   7   0   0   0   0   0   0   0   0   2  96
```
