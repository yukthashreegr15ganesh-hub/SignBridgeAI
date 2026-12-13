# SignBridge AI

> **Sign Beyond Words.** — Real-time Indian Sign Language (ISL) static alphabet (`A`–`Z`) recognition powered by MediaPipe Hand Landmarker, a lightweight ONNX Depthwise-Separable Residual CNN (`416 KB`), FastAPI, and React.

---

## Overview

SignBridge AI recognizes `26` static Indian Sign Language (ISL) alphabet hand signs (`A`–`Z`), stabilizes live webcam predictions using consecutive-frame consensus and letter-confirmation cooldowns, converts recognized signs into editable spoken text (`SpeechSynthesis`), provides an attributed ISL Learning Centre, and persists recognition session history and analytics in SQLite via FastAPI.

### Key Features

- **100% Browser-Side Live Webcam Inference**: Runs MediaPipe Hand Landmarker + `SignBridgeCNN` (`signbridge_cnn.onnx`) via WebAssembly (`onnxruntime-web`) so continuous video frames never leave the browser.
- **Prediction Stability & Cooldown**: Distinguishes raw model softmax confidence from consecutive-frame stability (`M` of `N` frames above threshold) and enforces a configurable cooldown before appending letters to the Text Builder.
- **Unknown / Uncertain State**: Suppresses low-confidence predictions as `Unknown` rather than forcing false alphabet labels.
- **Image Upload Inference**: Supports local ONNX prediction with automatic backend `/api/v1/predict` fallback, validating file type, size, and hand presence (reporting an informative error for blank/unusable frames).
- **Text Builder & Speech**: Append detected or manual letters, add spaces, backspace, clear, copy text, and speak text via Web `SpeechSynthesis`.
- **Attributed ISL Learning Centre**: Displays all `26` supported signs (`A`–`Z`) with original reference photos from the `Apache-2.0` ISL dataset and clear static-vs-dynamic scope notices.
- **Session History & Analytics**: Saves confirmed detections and session summaries to SQLite via FastAPI and visualizes daily activity, letter frequencies, and confidence vs. stability metrics with Recharts.
- **Lightweight Production Footprint**: FastAPI uses `onnxruntime` CPU without PyTorch or MediaPipe server-side dependencies to stay well within Render Free's `512 MB` RAM ceiling.

---

## Dataset & Licensing

- **Dataset**: [ayeshatasnim-h/Indian-Sign-Language-dataset](https://github.com/ayeshatasnim-h/Indian-Sign-Language-dataset)
- **License**: `Apache-2.0`
- **Composition**: `12,637` raw JPEG images across `26` static ISL alphabet classes (`A`–`Z`); `13` exact MD5 duplicates removed → **`12,624` unique images**.
- **Leakage-Free Splits**: Near-duplicate augmented clusters per class grouped via `AgglomerativeClustering` and partitioned with `StratifiedGroupKFold(n_splits=7)` (`9,126` train / `1,633` val / `1,865` test).

Full dataset findings are documented in [docs/dataset_investigation.md](docs/dataset_investigation.md), and architecture details in [docs/architecture.md](docs/architecture.md).

---

## Model Performance (`1,865` Held-Out Test Images)

| Model | Test Accuracy | Macro Precision | Macro Recall | Macro F1 | Size / Speed |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Baseline**: `HOG-8x8 + RGB Grid + LogisticRegression` | `80.86%` | `78.68%` | `80.05%` | `78.44%` | Classical baseline |
| **Primary**: `SignBridgeCNN` (`[1, 3, 96, 96]` ONNX) | **`81.02%`** | **`79.46%`** | **`81.13%`** | **`78.85%`** | `106,330` params, `416.0 KB` ONNX, `0.721 ms/img` |

See [docs/model_evaluation.md](docs/model_evaluation.md) for the complete 26-class metrics table, MediaPipe landmark benchmark (`30.53%` detection coverage on `100x100` crops, `62.28%` subset MLP accuracy), and full `26x26` confusion matrix.

---

## Project Structure

```text
SignBridgeAI/
├── backend/
│   ├── app/
│   │   ├── api/routes/       # health, model_info, predict, sessions, analytics, learning
│   │   ├── core/             # Pydantic Settings & environment config
│   │   ├── database/         # SQLAlchemy SQLite engine & Base
│   │   ├── models/           # RecognitionSession ORM model
│   │   ├── schemas/          # Request/response Pydantic schemas
│   │   ├── services/         # ONNX inference, session analytics, ISL catalog
│   │   └── main.py           # FastAPI application entrypoint
│   ├── artifacts/            # signbridge_cnn.onnx, label_mapping.json, evaluation_report.json
│   ├── tests/                # Pytest test suite
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── public/
│   │   ├── isl_references/   # A.jpg - Z.jpg attributed ISL references
│   │   ├── models/           # signbridge_cnn.onnx, hand_landmarker.task, JSON metadata
│   │   └── wasm/             # MediaPipe Vision + ONNX Runtime Web WASM assets
│   ├── scripts/              # copy-assets.mjs
│   ├── src/
│   │   ├── __tests__/        # Vitest + React Testing Library suite
│   │   ├── components/       # Navbar, Footer, StatCard, LoadingState, ErrorAlert
│   │   ├── hooks/            # useSettings, useTextBuilder, useWebcamRecognition
│   │   ├── pages/            # 10 application pages
│   │   ├── services/         # apiClient, handLandmarkerService, onnxClassifierService, settingsStorage
│   │   └── utils/            # recognitionStability, textBuilderLogic, islCatalogFallback
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
├── ml/
│   ├── assets/               # hand_landmarker.task (not committed if large; downloaded in prep)
│   ├── prepare_dataset.py    # Deduplication, clustering, StratifiedGroupKFold splits
│   ├── extract_landmarks.py  # MediaPipe 2-hand landmark benchmark
│   ├── train_models.py       # Baseline + SignBridgeCNN training & ONNX export
│   └── requirements-ml.txt
├── docs/
│   ├── architecture.md
│   ├── dataset_investigation.md
│   └── model_evaluation.md
├── firebase.json
├── .firebaserc
└── render.yaml
```

---

## Local Setup & Running Instructions

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env -ErrorAction SilentlyContinue
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

- Health check: `http://127.0.0.1:8000/health`
- Swagger UI: `http://127.0.0.1:8000/docs`

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run copy-wasm
Copy-Item .env.example .env -ErrorAction SilentlyContinue
npm run dev
```

- Local App: `http://127.0.0.1:5173`

### 3. Reproducing Dataset Preparation & Model Training (Optional)

Model artifacts (`signbridge_cnn.onnx`, `label_mapping.json`, `evaluation_report.json`) and reference images are already generated. To re-run from scratch:

```powershell
# Download dataset archive into data/raw/ and create ML venv
cd ml
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-ml.txt
.\.venv\Scripts\python.exe prepare_dataset.py
.\.venv\Scripts\python.exe extract_landmarks.py
.\.venv\Scripts\python.exe train_models.py
```

---

## API Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Service status, ONNX model readiness, DB status, and process RSS MB (`memory_rss_mb`) |
| `GET` | `/api/v1/model-info` | Architecture metadata, split sizes, per-class metrics, and confusion matrix |
| `POST` | `/api/v1/predict` | Multipart image prediction using `SignBridgeCNN` ONNX + blank/invalid/uncertain handling |
| `GET` | `/api/v1/signs` | All 26 supported ISL static alphabet classes (`A`–`Z`) with descriptions and attributions |
| `GET` | `/api/v1/sessions` / `/api/v1/history` | List recorded recognition sessions (with optional search query) |
| `POST` | `/api/v1/sessions` | Save a confirmed recognition session |
| `GET` | `/api/v1/sessions/{session_id}` | Fetch single recognition session details |
| `DELETE` | `/api/v1/sessions/{session_id}` | Delete a recognition session |
| `GET` | `/api/v1/analytics` / `/api/v1/stats` | Aggregated attempts, confirmed predictions, letter frequencies, and daily activity |

---

## Testing & Production Build

```powershell
# Backend tests
cd backend
.\.venv\Scripts\pytest.exe -v

# Frontend unit & component tests + production bundle
cd ..\frontend
npm test
npm run build
```

---

## Deployment Preparation

- **Backend (`render.yaml`)**: Preconfigured for **Render Free** (`uvicorn app.main:app --host 0.0.0.0 --port $PORT`, lightweight `onnxruntime` CPU inference, persistent writable SQLite path configurable via `DATABASE_URL`).
- **Frontend (`firebase.json`, `.firebaserc`)**: Preconfigured for **Firebase Hosting Spark**, serving `frontend/dist` with SPA rewrites and required `wasm/`, `models/`, and `isl_references/` assets. Set `VITE_API_BASE_URL` to your deployed Render backend URL before building for production.

---

## Known Limitations

1. **Static Alphabet Only**: Recognizes isolated static hand shapes for English letters (`A`–`Z`) in ISL; does **not** perform continuous motion recognition, temporal word/sentence grammar translation, or regional two-word ISL vocabulary.
2. **Dataset Resolution & Visually Similar Letters**: The training corpus primarily consists of `100x100` crops under studio-like backgrounds, making fine finger overlaps (`N` vs. `M`/`R`, `O` vs. `C`) the top error sources (`N` recall `17.89%`, `F1 = 27.64%`).
3. **Domain Sensitivity**: Live webcam accuracy drops under harsh backlighting, motion blur, or cluttered backgrounds if the hand region is poorly centered.
4. **MediaPipe Coverage**: Two-hand overlapping ISL formations or cropped wrists can reduce MediaPipe hand landmark detection coverage even when the RGB appearance of the sign is recognizable.
