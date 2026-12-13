import { useState } from 'react';
import { Image as ImageIcon, Plus, Upload } from 'lucide-react';
import { useSettings } from '../hooks/useSettings.jsx';
import { useTextBuilder } from '../hooks/useTextBuilder.jsx';
import { apiClient } from '../services/apiClient.js';
import {
  computeHandsBoundingBox,
  handLandmarkerService,
} from '../services/handLandmarkerService.js';
import ErrorAlert from '../components/ErrorAlert.jsx';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXT = /\.(jpe?g|png|webp)$/i;
const MAX_BYTES = 10 * 1024 * 1024;

export default function ImageRecognitionPage() {
  const { settings } = useSettings();
  const { appendLetter } = useTextBuilder();

  const [fileName, setFileName] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [handNote, setHandNote] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setResult(null);
    setHandNote('');

    if (!ALLOWED_TYPES.has(file.type) && !ALLOWED_EXT.test(file.name)) {
      setError('Invalid file format. Please upload JPG, JPEG, PNG, or WEBP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Image exceeds the 10 MB limit.');
      return;
    }

    setFileName(file.name);
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setLoading(true);

    try {
      // Check hand presence via MediaPipe when possible (note: cropped 100x100 dataset images may omit wrists)
      let uploadTarget = file;
      try {
        const img = await loadImg(url);
        const landmarker = await handLandmarkerService.getLandmarker({
          runningMode: 'IMAGE',
          numHands: 2,
          minConfidence: 0.35,
        });
        const mpRes = landmarker.detect(img);
        const count = mpRes?.landmarks?.length || 0;
        if (count > 0) {
          const roi = computeHandsBoundingBox(mpRes.landmarks, img.naturalWidth, img.naturalHeight);
          setHandNote(`MediaPipe detected ${count} hand${count > 1 ? 's' : ''} (cropped ROI analyzed).`);
          if (roi && Math.min(img.naturalWidth, img.naturalHeight) > 220) {
            uploadTarget = await cropToFile(img, roi, file.name);
          }
        } else {
          setHandNote(
            'MediaPipe did not isolate a full wrist/palm ROI; evaluating full frame via backend ONNX + contrast gate.'
          );
        }
      } catch {
        setHandNote('Running backend ONNX image inference.');
      }

      const apiRes = await apiClient.predictImage(uploadTarget, settings.confidenceThreshold);
      if (apiRes.status === 'no_usable_hand') {
        setError(apiRes.message || 'No usable hand was detected in the uploaded image.');
      }
      setResult(apiRes);
    } catch (err) {
      setError(err.message || 'Failed to classify uploaded image.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Image Recognition</h1>
        <p className="text-sm text-slate-600 mt-1">
          Upload an ISL hand sign photo (JPG, PNG, WEBP) to predict the alphabet letter A–Z.
        </p>
      </div>

      {error && <ErrorAlert title="Recognition Notice" message={error} />}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 card-surface p-5 space-y-4">
          <label className="flex flex-col items-center justify-center border-2 border-dashed border-sky-200 rounded-2xl p-6 bg-sky-50/40 hover:bg-sky-50 cursor-pointer text-center">
            <Upload className="w-7 h-7 text-sky-600 mb-2" />
            <span className="text-sm font-semibold text-slate-800">
              {fileName ? `Selected: ${fileName}` : 'Choose an ISL sign image'}
            </span>
            <span className="text-xs text-slate-500 mt-1">JPG, JPEG, PNG, or WEBP up to 10 MB</span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>

          <div className="rounded-xl border border-slate-200 bg-slate-50 min-h-[260px] flex items-center justify-center overflow-hidden p-3">
            {loading ? (
              <div className="text-center py-10">
                <div className="w-8 h-8 mx-auto rounded-full border-4 border-sky-100 border-t-sky-600 animate-spin" />
                <p className="text-sm text-slate-600 mt-3">Analyzing hand sign...</p>
              </div>
            ) : previewUrl ? (
              <img
                src={previewUrl}
                alt="Uploaded ISL preview"
                className="max-w-full max-h-[360px] rounded-lg object-contain"
              />
            ) : (
              <div className="text-center text-slate-400 space-y-2 py-12">
                <ImageIcon className="w-10 h-10 mx-auto text-slate-300" />
                <p className="text-sm">Uploaded image preview will appear here.</p>
              </div>
            )}
          </div>
          {handNote && <p className="text-xs text-slate-500">{handNote}</p>}
        </div>

        <div className="lg:col-span-6 space-y-4">
          <div className="card-surface p-6 gradient-soft-sky space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
              Prediction Result
            </p>
            {result ? (
              <>
                <div className="flex items-baseline justify-between">
                  <span className="text-5xl font-extrabold text-slate-900">
                    {result.predicted_label || (result.status === 'no_usable_hand' ? 'No Hand' : 'Uncertain')}
                  </span>
                  <div className="text-right">
                    <span className="block text-xs text-slate-500">Model Confidence</span>
                    <span className="text-xl font-bold text-teal-700">
                      {(result.confidence * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
                <p className="text-sm text-slate-700">{result.message}</p>

                {result.top_predictions?.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-semibold uppercase text-slate-500">Top Candidates</p>
                    {result.top_predictions.map((cand) => (
                      <div key={cand.label} className="flex items-center gap-3 text-sm">
                        <span className="w-6 font-bold text-slate-900">{cand.label}</span>
                        <div className="flex-1 h-2.5 rounded-full bg-white border border-sky-100 overflow-hidden">
                          <div
                            className="h-full bg-sky-500"
                            style={{ width: `${Math.round(cand.confidence * 100)}%` }}
                          />
                        </div>
                        <span className="w-14 text-right font-mono text-xs text-slate-600">
                          {(cand.confidence * 100).toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {result.predicted_label && (
                  <button
                    type="button"
                    onClick={() => appendLetter(result.predicted_label)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white gradient-cyan-btn"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add &apos;{result.predicted_label}&apos; to Text Builder
                  </button>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-600">
                Select an image to run ONNX ISL alphabet inference and inspect top-3 confidence
                scores.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function cropToFile(img, roi, name) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, roi.x, roi.y, roi.width, roi.height, 0, 0, 160, 160);
    canvas.toBlob(
      (blob) => resolve(new File([blob], name, { type: 'image/jpeg' })),
      'image/jpeg',
      0.92
    );
  });
}
