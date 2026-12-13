import { useEffect, useState } from 'react';
import { apiClient } from '../services/apiClient.js';
import LoadingState from '../components/LoadingState.jsx';

export default function AboutModelPage() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiClient
      .getModelInfo()
      .then((res) => {
        if (active) setInfo(res);
      })
      .catch(async () => {
        try {
          const resp = await fetch('/models/evaluation_report.json');
          if (resp.ok && active) {
            const rep = await resp.json();
            setInfo({
              model_name: rep.model_name,
              model_version: rep.model_version,
              dataset_source: rep.dataset_source,
              dataset_license: rep.dataset_license,
              num_classes: rep.num_classes,
              parameter_count: rep.parameter_count,
              onnx_file_size_bytes: rep.onnx_file_size_bytes,
              avg_inference_ms_per_image: rep.avg_inference_ms_per_image,
              memory_rss_mb: null,
              evaluation: rep,
            });
          }
        } catch {
          // Ignore
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingState message="Loading model evaluation report..." />;

  const ev = info?.evaluation;
  const primary = ev?.primary_model_test_metrics;
  const baseline = ev?.baseline_model;
  const mpBench = ev?.mediapipe_landmark_benchmark;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="rounded-3xl gradient-soft-sky border border-sky-100 p-8">
        <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
          Model Transparency & Evaluation
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
          About the SignBridge AI Model
        </h1>
        <p className="text-sm sm:text-base text-slate-700 mt-3 leading-relaxed">
          Trained exclusively on static Indian Sign Language (ISL) alphabet images (A–Z) under
          Apache-2.0, with leakage-free group splitting across augmented image clusters.
        </p>
      </div>

      {info && primary && (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="card-surface p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Test Accuracy</p>
              <p className="text-3xl font-extrabold text-sky-700 mt-1">
                {(primary.accuracy * 100).toFixed(2)}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                On {ev.split_counts?.test || '—'} unseen test images
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Macro F1-Score</p>
              <p className="text-3xl font-extrabold text-teal-700 mt-1">
                {(primary.macro_f1 * 100).toFixed(2)}%
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Weighted F1: {(primary.weighted_f1 * 100).toFixed(2)}%
              </p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">Baseline Accuracy</p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">
                {baseline ? `${(baseline.test_metrics.accuracy * 100).toFixed(2)}%` : '—'}
              </p>
              <p className="text-xs text-slate-500 mt-1">Gradient HOG + LogisticRegression</p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold uppercase text-slate-500">ONNX Footprint</p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">
                {(info.onnx_file_size_bytes / 1024).toFixed(0)} KB
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {info.parameter_count?.toLocaleString()} params •{' '}
                {info.memory_rss_mb ? `${info.memory_rss_mb} MB API RSS` : 'Render 512MB ready'}
              </p>
            </div>
          </div>

          {mpBench && (
            <div className="card-surface p-6 space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Why Hybrid MediaPipe + ONNX CNN Was Chosen
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Benchmarking MediaPipe Hand Landmarker across all {mpBench.total_images} unique ISL
                dataset images yielded a{' '}
                <strong>{(mpBench.detection_rate * 100).toFixed(1)}%</strong> hand detection rate
                due to low-resolution (100×100) crops and two-hand overlap. On the detected subset (
                {mpBench.detected_test_samples} test samples), a Landmark MLP reached{' '}
                <strong>
                  {(mpBench.landmark_mlp_test_accuracy_on_detected_subset * 100).toFixed(2)}%
                </strong>{' '}
                accuracy. To cover 100% of all 26 ISL classes cleanly, SignBridge AI uses MediaPipe
                in the browser for live hand ROI cropping/gating and our compact ONNX CNN for A–Z
                classification.
              </p>
            </div>
          )}

          <div className="card-surface p-6 space-y-3">
            <h2 className="text-base font-bold text-slate-900">Per-Class Test Performance (A–Z)</h2>
            <div className="overflow-x-auto max-h-96">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 sticky top-0">
                  <tr>
                    <th className="py-2 px-3">Letter</th>
                    <th className="py-2 px-3">Precision</th>
                    <th className="py-2 px-3">Recall</th>
                    <th className="py-2 px-3">F1-Score</th>
                    <th className="py-2 px-3">Test Support</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {primary.per_class.map((row) => (
                    <tr key={row.label}>
                      <td className="py-2 px-3 font-bold text-sky-700">{row.label}</td>
                      <td className="py-2 px-3">{(row.precision * 100).toFixed(1)}%</td>
                      <td className="py-2 px-3">{(row.recall * 100).toFixed(1)}%</td>
                      <td className="py-2 px-3 font-semibold text-teal-700">
                        {(row.f1_score * 100).toFixed(1)}%
                      </td>
                      <td className="py-2 px-3 text-slate-500">{row.support}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <div className="card-surface p-6 space-y-2">
        <h2 className="text-base font-bold text-slate-900">Known Limitations</h2>
        <ul className="list-disc pl-5 text-sm text-slate-600 space-y-1.5">
          <li>
            Static alphabet signs only (`A–Z`): the source dataset has no temporal video sequences, so
            dynamic motion signs and sentence-level ISL grammar are not supported.
          </li>
          <li>
            Background & lighting domain shift: dataset photos were captured by a limited set of
            contributors; cluttered webcam backgrounds or poor lighting can reduce confidence and
            trigger the Uncertain state.
          </li>
          <li>
            ISL vs ASL distinction: SignBridge AI is trained on Indian Sign Language (many two-handed
            signs) and will not recognize American Sign Language signs accurately.
          </li>
        </ul>
      </div>
    </div>
  );
}
