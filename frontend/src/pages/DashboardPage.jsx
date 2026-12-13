import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Award, Camera, CheckCircle2, History, Target } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiClient } from '../services/apiClient.js';
import StatCard from '../components/StatCard.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiClient.getAnalytics();
      setData(res);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-600 mt-1">
            Overview of ISL recognition attempts, confirmed letters, and session activity.
          </p>
        </div>
        <Link
          to="/studio"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white gradient-cyan-btn shadow-sm"
        >
          <Camera className="w-4 h-4" />
          Open Live Studio
        </Link>
      </div>

      {error && <ErrorAlert title="Unable to load dashboard" message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Loading dashboard telemetry..." />
      ) : data ? (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard
              title="Total Recognition Attempts"
              value={data.total_attempts.toLocaleString()}
              subtitle={`${data.uncertain_predictions} uncertain frames gated`}
              icon={Activity}
              accent="sky"
            />
            <StatCard
              title="Confirmed Predictions"
              value={data.confirmed_predictions.toLocaleString()}
              subtitle={`Across ${data.total_sessions} saved sessions`}
              icon={CheckCircle2}
              accent="teal"
            />
            <StatCard
              title="Most Frequent Letter"
              value={data.most_frequent_letters?.[0]?.letter || 'None yet'}
              subtitle={
                data.most_frequent_letters?.[0]
                  ? `${data.most_frequent_letters[0].count} confirmed`
                  : 'Save a session to populate'
              }
              icon={Award}
              accent="sky"
            />
            <StatCard
              title="Measured Model Confidence"
              value={
                data.avg_model_confidence != null
                  ? `${(data.avg_model_confidence * 100).toFixed(1)}%`
                  : '—'
              }
              subtitle={
                data.avg_stability_score != null
                  ? `Stability score: ${(data.avg_stability_score * 100).toFixed(0)}% (distinct heuristic)`
                  : 'Softmax probability average'
              }
              icon={Target}
              accent="teal"
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card-surface p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">Most Frequent Letters</h2>
                <Link to="/analytics" className="text-xs font-semibold text-sky-700 hover:underline">
                  Detailed Analytics →
                </Link>
              </div>
              {data.most_frequent_letters.length === 0 ? (
                <p className="text-sm text-slate-500 py-14 text-center">
                  No confirmed letter counts recorded yet.
                </p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.most_frequent_letters.slice(0, 10)}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="letter" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0284c7" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card-surface p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-bold text-slate-900">Daily Recognition Trends</h2>
                <span className="text-xs text-slate-500">Attempts vs confirmed predictions</span>
              </div>
              {data.daily_activity.length === 0 ? (
                <p className="text-sm text-slate-500 py-14 text-center">
                  Daily trends will appear after sessions are saved.
                </p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.daily_activity}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="total_attempts"
                        name="Attempts"
                        stroke="#0284c7"
                        fill="#e0f2fe"
                      />
                      <Area
                        type="monotone"
                        dataKey="confirmed_predictions"
                        name="Confirmed"
                        stroke="#0d9488"
                        fill="#ccfbf1"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="card-surface p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-sky-600" />
                Recent Recognition History
              </h2>
              <Link to="/history" className="text-xs font-semibold text-sky-700 hover:underline">
                View All History →
              </Link>
            </div>
            {data.recent_sessions.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No saved recognition sessions yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2 pr-4">Timestamp</th>
                      <th className="py-2 pr-4">Source</th>
                      <th className="py-2 pr-4">Attempts</th>
                      <th className="py-2 pr-4">Confirmed</th>
                      <th className="py-2">Built Text</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recent_sessions.map((s) => (
                      <tr key={s.id}>
                        <td className="py-3 pr-4 whitespace-nowrap text-slate-700">
                          {new Date(s.created_at).toLocaleString()}
                        </td>
                        <td className="py-3 pr-4">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-100">
                            {s.source}
                          </span>
                        </td>
                        <td className="py-3 pr-4">{s.total_attempts}</td>
                        <td className="py-3 pr-4 font-semibold text-teal-700">
                          {s.confirmed_predictions}
                        </td>
                        <td className="py-3 font-mono text-slate-800">{s.built_text || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
