import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Activity, CheckCircle2, ShieldAlert, Target } from 'lucide-react';
import { apiClient } from '../services/apiClient.js';
import StatCard from '../components/StatCard.jsx';
import LoadingState from '../components/LoadingState.jsx';
import ErrorAlert from '../components/ErrorAlert.jsx';

export default function AnalyticsPage() {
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
      setError(err.message || 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Analytics</h1>
        <p className="text-sm text-slate-600 mt-1">
          ISL alphabet recognition frequency, daily activity, and measured model confidence vs
          stability heuristic scores.
        </p>
      </div>

      {error && <ErrorAlert title="Analytics Error" message={error} onRetry={load} />}

      {loading ? (
        <LoadingState message="Aggregating analytics..." />
      ) : data ? (
        <>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <StatCard title="Sessions" value={data.total_sessions} icon={Activity} accent="sky" />
            <StatCard
              title="Confirmed Letters"
              value={data.confirmed_predictions}
              subtitle={`Out of ${data.total_attempts} attempts`}
              icon={CheckCircle2}
              accent="teal"
            />
            <StatCard
              title="Uncertain Frames"
              value={data.uncertain_predictions}
              subtitle="Filtered below threshold"
              icon={ShieldAlert}
              accent="sky"
            />
            <StatCard
              title="Avg Model Confidence"
              value={
                data.avg_model_confidence != null
                  ? `${(data.avg_model_confidence * 100).toFixed(1)}%`
                  : '—'
              }
              subtitle={
                data.avg_stability_score != null
                  ? `Stability score: ${(data.avg_stability_score * 100).toFixed(0)}%`
                  : 'Softmax probability'
              }
              icon={Target}
              accent="teal"
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card-surface p-6">
              <h2 className="text-base font-bold text-slate-900 mb-4">Letter Recognition Counts</h2>
              {data.most_frequent_letters.length === 0 ? (
                <p className="text-sm text-slate-500 py-14 text-center">No letter counts yet.</p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.most_frequent_letters}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="letter" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0d9488" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="card-surface p-6">
              <h2 className="text-base font-bold text-slate-900 mb-4">Daily Recognition Trends</h2>
              {data.daily_activity.length === 0 ? (
                <p className="text-sm text-slate-500 py-14 text-center">No daily data yet.</p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={data.daily_activity}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="total_attempts"
                        name="Attempts"
                        stroke="#0284c7"
                        strokeWidth={2.5}
                      />
                      <Line
                        type="monotone"
                        dataKey="confirmed_predictions"
                        name="Confirmed"
                        stroke="#0d9488"
                        strokeWidth={2.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
