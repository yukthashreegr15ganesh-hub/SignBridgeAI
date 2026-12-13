import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Plus,
  Save,
  Settings as SettingsIcon,
  Volume2,
} from 'lucide-react';
import { useSettings } from '../hooks/useSettings.jsx';
import { useTextBuilder } from '../hooks/useTextBuilder.jsx';
import {
  buildRecognitionSessionPayload,
  useWebcamRecognition,
} from '../hooks/useWebcamRecognition.js';
import { apiClient } from '../services/apiClient.js';
import ErrorAlert from '../components/ErrorAlert.jsx';

export default function LiveStudioPage() {
  const { settings } = useSettings();
  const { text, appendLetter, backspace, addSpace, clearText, speakText } = useTextBuilder();
  const {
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
  } = useWebcamRecognition(settings, appendLetter);

  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  const handleManualConfirm = () => {
    const candidate = prediction.label || prediction.bestCandidate;
    if (candidate) appendLetter(candidate);
  };

  const handleSaveSession = async () => {
    setSaving(true);
    setSaveMessage('');
    setSaveError('');
    try {
      const payload = buildRecognitionSessionPayload(sessionSnapshot, text, 'webcam');
      const saved = await apiClient.createSession(payload);
      setSaveMessage(`Recognition session saved (${saved.id.slice(0, 8)}...).`);
      resetSessionStats();
    } catch (err) {
      setSaveError(err.message || 'Failed to save recognition session.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Live Recognition Studio
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time browser ISL A–Z recognition with MediaPipe hand ROI detection and ONNX CNN
            classification.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
              status === 'running'
                ? 'bg-teal-50 text-teal-700 border-teal-200'
                : status === 'loading'
                  ? 'bg-sky-50 text-sky-700 border-sky-200'
                  : status === 'error'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            {status === 'running'
              ? handDetected
                ? `Tracking ${handsCount} Hand${handsCount > 1 ? 's' : ''}`
                : 'No Hand Detected'
              : status === 'loading'
                ? 'Loading MediaPipe + ONNX...'
                : status === 'error'
                  ? 'Camera Error'
                  : 'Camera Idle'}
          </span>
          <Link
            to="/settings"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <SettingsIcon className="w-3.5 h-3.5" />
            Thresholds
          </Link>
        </div>
      </div>

      {errorMessage && (
        <ErrorAlert title="Webcam or Model Error" message={errorMessage} onRetry={startCamera} />
      )}
      {saveError && <ErrorAlert title="Save Failed" message={saveError} />}
      {saveMessage && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-600" />
          {saveMessage}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 card-surface p-4 space-y-4">
          <div className="relative min-h-[260px] sm:aspect-video w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${
                settings.mirrorPreview ? '-scale-x-100' : ''
              } ${status === 'running' ? 'block' : 'hidden'}`}
            />
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none object-cover"
            />
            {status !== 'running' && (
              <div className="text-center p-6 max-w-md space-y-3">
                <div className="w-14 h-14 mx-auto rounded-2xl gradient-soft-sky border border-sky-200 flex items-center justify-center text-sky-700">
                  <Camera className="w-7 h-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {status === 'loading' ? 'Loading AI Models...' : 'Start ISL Alphabet Studio'}
                </h2>
                <p className="text-sm text-slate-600">
                  Hold an ISL letter sign steady inside the frame. Letters confirm after{' '}
                  {settings.requiredStabilityFrames} consecutive stable frames with a{' '}
                  {(settings.cooldownMs / 1000).toFixed(1)}s cooldown.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {status !== 'running' ? (
                <button
                  type="button"
                  onClick={startCamera}
                  disabled={status === 'loading'}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white gradient-cyan-btn disabled:opacity-60"
                >
                  <Camera className="w-4 h-4" />
                  {status === 'loading' ? 'Starting...' : 'Start Camera'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700"
                >
                  <CameraOff className="w-4 h-4" />
                  Stop Camera
                </button>
              )}

              <button
                type="button"
                onClick={handleManualConfirm}
                disabled={status !== 'running' || !handDetected || !prediction.bestCandidate}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white border border-sky-200 text-sky-700 hover:bg-sky-50 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                Confirm Letter ({prediction.bestCandidate || '—'})
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveSession}
              disabled={saving || sessionSnapshot.totalAttempts === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-800 hover:border-teal-400 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Session'}
            </button>
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="card-surface p-5 gradient-soft-sky space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-700">
                Predicted ISL Alphabet
              </span>
              {prediction.inCooldown && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                  Cooldown active
                </span>
              )}
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-5xl font-extrabold text-slate-900">
                {!handDetected
                  ? '—'
                  : prediction.isUncertain
                    ? 'Uncertain'
                    : prediction.label}
              </span>
              <div className="text-right">
                <span className="block text-xs text-slate-500">Model Confidence</span>
                <span className="text-lg font-bold text-teal-700">
                  {(prediction.confidence * 100).toFixed(1)}%
                </span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>Frame Stability Heuristic</span>
                <span>{Math.round(prediction.stabilityScore * 100)}%</span>
              </div>
              <div className="h-2 rounded-full bg-white/80 border border-sky-100 overflow-hidden">
                <div
                  className="h-full bg-teal-500 transition-all duration-100"
                  style={{ width: `${Math.round(prediction.stabilityScore * 100)}%` }}
                />
              </div>
            </div>

            {prediction.topPredictions?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {prediction.topPredictions.map((item) => (
                  <span
                    key={item.label}
                    className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-white border border-sky-100 text-slate-700"
                  >
                    {item.label}: {(item.confidence * 100).toFixed(0)}%
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="card-surface p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Word Buffer</h2>
              <Link to="/text-builder" className="text-xs font-semibold text-sky-700 hover:underline">
                Full Text Builder →
              </Link>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 min-h-[56px] font-mono text-base text-slate-900 break-words">
              {text || <span className="text-slate-400">Confirmed letters appear here...</span>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={addSpace}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Space
              </button>
              <button
                type="button"
                onClick={backspace}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Backspace
              </button>
              <button
                type="button"
                onClick={clearText}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => speakText({ rate: settings.speechRate })}
                disabled={!text}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-teal-50 hover:bg-teal-100 text-teal-700 disabled:opacity-50"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Speak
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
