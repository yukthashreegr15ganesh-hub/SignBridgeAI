import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeHandsBoundingBox,
  drawLandmarkAndRoiOverlay,
  handLandmarkerService,
} from '../services/handLandmarkerService.js';
import { onnxClassifierService } from '../services/onnxClassifierService.js';
import { createStabilityState, stepStabilityTracker } from '../utils/recognitionStability.js';

/**
 * Browser-side ISL webcam recognition hook:
 * MediaPipe HandLandmarker detects 1-2 hands -> crops ROI -> ONNX Runtime Web classifies A-Z ->
 * consecutive-frame stability + cooldown prevents duplicate letter flooding.
 */
export function useWebcamRecognition(settings, onConfirmedLetter) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const landmarkerRef = useRef(null);
  const isRunningRef = useRef(false);
  const lastInferenceAtRef = useRef(0);
  const stabilityRef = useRef(createStabilityState());
  const sessionStatsRef = useRef(createEmptySessionStats());
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onConfirmedRef = useRef(onConfirmedLetter);
  onConfirmedRef.current = onConfirmedLetter;

  const [status, setStatus] = useState('idle'); // idle | loading | running | error
  const [errorMessage, setErrorMessage] = useState('');
  const [handDetected, setHandDetected] = useState(false);
  const [handsCount, setHandsCount] = useState(0);
  const [prediction, setPrediction] = useState({
    label: null,
    bestCandidate: null,
    confidence: 0,
    isUncertain: true,
    topPredictions: [],
    stabilityScore: 0,
    inCooldown: false,
    lastConfirmedLetter: null,
  });
  const [sessionSnapshot, setSessionSnapshot] = useState(createEmptySessionStats());

  const stopCamera = useCallback(() => {
    isRunningRef.current = false;
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    stabilityRef.current = createStabilityState();
    setHandDetected(false);
    setHandsCount(0);
    setStatus('idle');
  }, []);

  const resetSessionStats = useCallback(() => {
    const fresh = createEmptySessionStats();
    sessionStatsRef.current = fresh;
    setSessionSnapshot(fresh);
  }, []);

  const loop = useCallback(async () => {
    if (!isRunningRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const landmarker = landmarkerRef.current;
    const cfg = settingsRef.current;

    if (video && canvas && landmarker && video.readyState >= 2 && video.videoWidth > 0) {
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      const now = performance.now();
      // Throttle ONNX + MediaPipe cadence to ~10-12 inferences/sec so UI stays silky smooth
      if (now - lastInferenceAtRef.current >= 90) {
        lastInferenceAtRef.current = now;
        try {
          const mpRes = landmarker.detectForVideo(video, now);
          const landmarksList = mpRes?.landmarks || [];
          const count = landmarksList.length;
          setHandsCount(count);
          setHandDetected(count > 0);

          const roi = computeHandsBoundingBox(landmarksList, video.videoWidth, video.videoHeight);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            drawLandmarkAndRoiOverlay(ctx, canvas.width, canvas.height, landmarksList, roi, {
              showLandmarks: cfg.showLandmarks,
              isMirrored: cfg.mirrorPreview,
            });
          }

          if (count === 0) {
            const stepped = stepStabilityTracker(stabilityRef.current, {
              label: null,
              isUncertain: true,
              requiredFrames: cfg.requiredStabilityFrames,
              cooldownMs: cfg.cooldownMs,
              nowMs: Date.now(),
            });
            stabilityRef.current = stepped.nextState;
            setPrediction((prev) => ({
              ...prev,
              label: null,
              bestCandidate: null,
              confidence: 0,
              isUncertain: true,
              topPredictions: [],
              stabilityScore: 0,
              inCooldown: stepped.inCooldown,
            }));
          } else {
            const clsRes = await onnxClassifierService.classifySource(
              video,
              roi,
              cfg.confidenceThreshold
            );

            sessionStatsRef.current.totalAttempts += 1;
            if (clsRes.isUncertain) {
              sessionStatsRef.current.uncertainPredictions += 1;
            } else {
              sessionStatsRef.current.confidenceSum += clsRes.confidence;
              sessionStatsRef.current.confidenceSamples += 1;
            }

            const stepped = stepStabilityTracker(stabilityRef.current, {
              label: clsRes.predictedLabel,
              confidence: clsRes.confidence,
              isUncertain: clsRes.isUncertain,
              requiredFrames: cfg.requiredStabilityFrames,
              cooldownMs: cfg.cooldownMs,
              nowMs: Date.now(),
            });
            stabilityRef.current = stepped.nextState;

            if (stepped.shouldConfirm && stepped.confirmedLetter) {
              sessionStatsRef.current.confirmedPredictions += 1;
              sessionStatsRef.current.stabilitySum += stepped.stabilityScore;
              sessionStatsRef.current.stabilitySamples += 1;
              sessionStatsRef.current.letterCounts[stepped.confirmedLetter] =
                (sessionStatsRef.current.letterCounts[stepped.confirmedLetter] || 0) + 1;

              if (cfg.autoAppendConfirmed && onConfirmedRef.current) {
                onConfirmedRef.current(stepped.confirmedLetter);
              }
            }

            setSessionSnapshot({ ...sessionStatsRef.current });
            setPrediction({
              label: clsRes.predictedLabel,
              bestCandidate: clsRes.bestCandidate,
              confidence: clsRes.confidence,
              isUncertain: clsRes.isUncertain,
              topPredictions: clsRes.topPredictions,
              stabilityScore: stepped.stabilityScore,
              inCooldown: stepped.inCooldown,
              lastConfirmedLetter: stepped.nextState.lastConfirmedLabel,
            });
          }
        } catch (err) {
          setErrorMessage(`Inference error: ${err?.message || err}`);
          stopCamera();
          setStatus('error');
          return;
        }
      }
    }

    if (isRunningRef.current) {
      rafRef.current = requestAnimationFrame(loop);
    }
  }, [stopCamera]);

  const startCamera = useCallback(async () => {
    setErrorMessage('');
    setStatus('loading');

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setErrorMessage('Browser webcam access is unavailable (requires HTTPS or localhost).');
      return;
    }

    try {
      const cfg = settingsRef.current;
      const [landmarker] = await Promise.all([
        handLandmarkerService.getLandmarker({
          runningMode: 'VIDEO',
          numHands: 2,
          minConfidence: 0.45,
        }),
        onnxClassifierService.ensureLoaded(),
      ]);
      landmarkerRef.current = landmarker;

      const constraints = cfg.cameraDeviceId
        ? { deviceId: { exact: cfg.cameraDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
        : { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } };

      const stream = await navigator.mediaDevices.getUserMedia({ video: constraints, audio: false });
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const fresh = createEmptySessionStats();
      fresh.startedAtMs = Date.now();
      sessionStatsRef.current = fresh;
      setSessionSnapshot(fresh);
      stabilityRef.current = createStabilityState();

      isRunningRef.current = true;
      setStatus('running');
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopCamera();
      setStatus('error');
      const name = err?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setErrorMessage('Camera permission denied. Allow webcam access in browser settings and retry.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setErrorMessage('No webcam device detected on this machine.');
      } else {
        setErrorMessage(err?.message || 'Unable to start webcam or AI model.');
      }
    }
  }, [loop, stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  return {
    videoRef,
    canvasRef,
    status,
    errorMessage,
    handDetected,
    handsCount,
    prediction,
    sessionSnapshot,
    startCamera,
    stopCamera,
    resetSessionStats,
  };
}

function createEmptySessionStats() {
  return {
    startedAtMs: null,
    totalAttempts: 0,
    confirmedPredictions: 0,
    uncertainPredictions: 0,
    letterCounts: {},
    confidenceSum: 0,
    confidenceSamples: 0,
    stabilitySum: 0,
    stabilitySamples: 0,
  };
}

export function buildRecognitionSessionPayload(snapshot, builtText = '', source = 'webcam', notes = null) {
  const duration = snapshot.startedAtMs
    ? Math.max(1, Number(((Date.now() - snapshot.startedAtMs) / 1000).toFixed(1)))
    : 1;
  return {
    source,
    duration_seconds: duration,
    total_attempts: snapshot.totalAttempts,
    confirmed_predictions: snapshot.confirmedPredictions,
    uncertain_predictions: snapshot.uncertainPredictions,
    letter_counts: snapshot.letterCounts,
    built_text: builtText,
    avg_model_confidence:
      snapshot.confidenceSamples > 0
        ? Number((snapshot.confidenceSum / snapshot.confidenceSamples).toFixed(4))
        : null,
    avg_stability_score:
      snapshot.stabilitySamples > 0
        ? Number((snapshot.stabilitySum / snapshot.stabilitySamples).toFixed(4))
        : null,
    notes,
  };
}
