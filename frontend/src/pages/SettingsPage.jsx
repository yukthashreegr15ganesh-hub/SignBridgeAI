import { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, RotateCcw } from 'lucide-react';
import { useSettings } from '../hooks/useSettings.jsx';

export default function SettingsPage() {
  const { settings, updateSettings, resetSettings } = useSettings();
  const [cameras, setCameras] = useState([]);
  const [notice, setNotice] = useState('');

  const loadCameras = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      setCameras(devices.filter((d) => d.kind === 'videoinput'));
    } catch {
      setCameras([]);
    }
  };

  useEffect(() => {
    loadCameras();
  }, []);

  const patch = (next) => {
    updateSettings(next);
    setNotice('Settings saved locally.');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Settings</h1>
          <p className="text-sm text-slate-600 mt-1">
            Configure camera selection, confidence threshold, consecutive-frame stability, cooldown,
            and speech synthesis speed.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetSettings();
            setNotice('Settings restored to defaults.');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="w-4 h-4" />
          Reset Settings
        </button>
      </div>

      {notice && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm text-teal-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-teal-600" />
          {notice}
        </div>
      )}

      <div className="card-surface p-6 space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="camera-device" className="text-sm font-bold text-slate-900">
              Webcam Device
            </label>
            <button
              type="button"
              onClick={loadCameras}
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>
          <select
            id="camera-device"
            value={settings.cameraDeviceId}
            onChange={(e) => patch({ cameraDeviceId: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm"
          >
            <option value="">Default Front Camera</option>
            {cameras.map((cam, idx) => (
              <option key={cam.deviceId || idx} value={cam.deviceId}>
                {cam.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <label htmlFor="conf-threshold" className="font-bold text-slate-900">
              Confidence Threshold (Uncertain Cutoff)
            </label>
            <span className="font-semibold text-sky-700">
              {Math.round(settings.confidenceThreshold * 100)}%
            </span>
          </div>
          <input
            id="conf-threshold"
            type="range"
            min="0.2"
            max="0.95"
            step="0.05"
            value={settings.confidenceThreshold}
            onChange={(e) => patch({ confidenceThreshold: Number(e.target.value) })}
            className="w-full accent-sky-600"
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <label htmlFor="stability-frames" className="font-bold text-slate-900">
              Consecutive Frames Required for Confirmation
            </label>
            <span className="font-semibold text-teal-700">{settings.requiredStabilityFrames}</span>
          </div>
          <input
            id="stability-frames"
            type="range"
            min="2"
            max="15"
            step="1"
            value={settings.requiredStabilityFrames}
            onChange={(e) => patch({ requiredStabilityFrames: Number(e.target.value) })}
            className="w-full accent-teal-600"
          />
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <label htmlFor="cooldown-ms" className="font-bold text-slate-900">
              Letter Confirmation Cooldown
            </label>
            <span className="font-semibold text-sky-700">
              {(settings.cooldownMs / 1000).toFixed(1)}s
            </span>
          </div>
          <input
            id="cooldown-ms"
            type="range"
            min="400"
            max="4000"
            step="200"
            value={settings.cooldownMs}
            onChange={(e) => patch({ cooldownMs: Number(e.target.value) })}
            className="w-full accent-sky-600"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-4 pt-2">
          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 cursor-pointer">
            <span className="text-sm font-bold text-slate-900">Auto-Append Letters</span>
            <input
              type="checkbox"
              checked={settings.autoAppendConfirmed}
              onChange={(e) => patch({ autoAppendConfirmed: e.target.checked })}
              className="w-5 h-5 accent-teal-600"
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 cursor-pointer">
            <span className="text-sm font-bold text-slate-900">Show Landmarks</span>
            <input
              type="checkbox"
              checked={settings.showLandmarks}
              onChange={(e) => patch({ showLandmarks: e.target.checked })}
              className="w-5 h-5 accent-sky-600"
            />
          </label>
          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 cursor-pointer">
            <span className="text-sm font-bold text-slate-900">Mirror Preview</span>
            <input
              type="checkbox"
              checked={settings.mirrorPreview}
              onChange={(e) => patch({ mirrorPreview: e.target.checked })}
              className="w-5 h-5 accent-sky-600"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
