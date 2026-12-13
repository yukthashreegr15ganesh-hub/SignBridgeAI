import { useCallback, useEffect, useState } from 'react';
import { Eye, Search, Trash2, X } from 'lucide-react';
import { apiClient } from '../services/apiClient.js';
import LoadingState from '../components/LoadingState.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';

export default function HistoryPage() {
  const [sessions, setSessions] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiClient.getSessions({
        search: search.trim() || undefined,
        source: sourceFilter || undefined,
        limit: 100,
      });
      setSessions(data.items || []);
      setTotal(data.total || 0);
    } catch (err) {
      setError(err.message || 'Failed to load recognition history.');
    } finally {
      setLoading(false);
    }
  }, [search, sourceFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = async (id) => {
    try {
      await apiClient.deleteSession(id);
      if (selected?.id === id) setSelected(null);
      await load();
    } catch (err) {
      setError(err.message || 'Failed to delete session.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Recognition History</h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect saved recognition sessions and generated text ({total} total).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search text or letters..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-300"
            />
          </div>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
          >
            <option value="">All Sources</option>
            <option value="webcam">Webcam Studio</option>
            <option value="image_upload">Image Recognition</option>
            <option value="text_builder">Text Builder</option>
          </select>
        </div>
      </div>

      {error && <ErrorAlert title="History Error" message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Loading recognition history..." />
      ) : sessions.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          No recognition sessions saved yet.
        </div>
      ) : (
        <div className="card-surface overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Source</th>
                  <th className="py-3 px-4">Attempts</th>
                  <th className="py-3 px-4">Confirmed</th>
                  <th className="py-3 px-4">Built Text</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                      {new Date(s.created_at).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-100">
                        {s.source}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">{s.total_attempts}</td>
                    <td className="py-3.5 px-4 font-semibold text-teal-700">
                      {s.confirmed_predictions}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-800 max-w-[200px] truncate">
                      {s.built_text || '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setSelected(s)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(s.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Session Details</h2>
                <p className="text-xs font-mono text-slate-500">{selected.id}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
                aria-label="Close session details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-slate-50 rounded-xl p-3">
                <span className="text-xs text-slate-500">Measured Confidence</span>
                <p className="font-bold text-slate-900">
                  {selected.avg_model_confidence != null
                    ? `${(selected.avg_model_confidence * 100).toFixed(1)}%`
                    : '—'}
                </p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <span className="text-xs text-slate-500">Frame Stability Score</span>
                <p className="font-bold text-slate-900">
                  {selected.avg_stability_score != null
                    ? `${(selected.avg_stability_score * 100).toFixed(0)}%`
                    : '—'}
                </p>
              </div>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 mb-1">Built Text</p>
              <p className="rounded-xl bg-slate-50 border border-slate-200 p-3 font-mono text-sm">
                {selected.built_text || '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-slate-500 mb-1.5">Letter Counts</p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(selected.letter_counts || {}).map(([k, v]) => (
                  <span
                    key={k}
                    className="px-3 py-1 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200"
                  >
                    {k}: {v}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
