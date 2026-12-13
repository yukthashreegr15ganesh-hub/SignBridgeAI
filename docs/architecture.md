# SignBridge AI — System Architecture

## Hybrid Browser + Lightweight Backend Design

1. **Client-Side Live Webcam Pipeline (React + MediaPipe + ONNX Runtime Web)**
   - **Hand Detection & ROI Cropping**: `@mediapipe/tasks-vision` `HandLandmarker` tracks up to 2 hands in real time inside the browser. If 0 hands are detected, the UI displays `No Hand Detected` rather than guessing.
   - **Classification**: The combined 1-hand or 2-hand square ROI is cropped with 28% padding, resized to `96x96` RGB, normalized to `[-1, 1]`, and classified locally by `signbridge_cnn.onnx` via `onnxruntime-web` (WASM). No continuous video frames are sent to the server.
   - **Stability & Cooldown**: `recognitionStability.js` requires `N` consecutive matching frames above the confidence threshold plus a configurable cooldown period before confirming a letter into the `TextBuilder`.

2. **Lightweight FastAPI + SQLite + ONNX Backend (Render Free < 512 MB)**
   - Runs `onnxruntime` (CPU), `Pillow`, `NumPy`, `FastAPI`, and `SQLAlchemy` with **no PyTorch or TensorFlow runtime dependencies**, keeping memory footprint well under Render's 512 MB limit.
   - `POST /api/v1/predict` validates uploaded image bytes (`JPG/JPEG/PNG/WEBP`, max 10 MB), rejects blank/uniform frames (`no_usable_hand`), runs `SignBridgeCNN` ONNX inference, and applies uncertainty thresholding (`uncertain` vs `predicted`).
   - `POST /api/v1/sessions`, `GET /api/v1/history`, and `GET /api/v1/analytics` persist and aggregate recognition sessions in SQLite.
