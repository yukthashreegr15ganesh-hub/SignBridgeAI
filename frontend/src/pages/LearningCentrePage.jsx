import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { apiClient } from '../services/apiClient.js';
import {
  ISL_CATALOG_FALLBACK,
  ISL_DATASET_LICENSE,
  ISL_DATASET_SOURCE,
} from '../utils/islCatalogFallback.js';
import LoadingState from '../components/LoadingState.jsx';

export default function LearningCentrePage() {
  const [signs, setSigns] = useState(ISL_CATALOG_FALLBACK);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [handFilter, setHandFilter] = useState('');
  const [sourceMeta, setSourceMeta] = useState({
    source: ISL_DATASET_SOURCE,
    license: ISL_DATASET_LICENSE,
  });

  useEffect(() => {
    let active = true;
    apiClient
      .getSigns()
      .then((res) => {
        if (active && Array.isArray(res?.items) && res.items.length > 0) {
          setSigns(res.items);
          setSourceMeta({ source: res.dataset_source, license: res.license });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = signs.filter((item) => {
    if (handFilter && item.hand_mode !== handFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return item.letter.toLowerCase().includes(q) || item.instruction.toLowerCase().includes(q);
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">ISL Learning Centre</h1>
          <p className="text-sm text-slate-600 mt-1">
            Authentic Indian Sign Language (ISL) static alphabet signs A–Z with one-hand/two-hand
            instructions and attributed reference photographs.
          </p>
          <p className="text-xs text-teal-700 mt-1">
            Reference images sourced from{' '}
            <a
              href={sourceMeta.source}
              target="_blank"
              rel="noreferrer"
              className="underline font-semibold"
            >
              Indian-Sign-Language-dataset
            </a>{' '}
            ({sourceMeta.license} License).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search letter or cue..."
              aria-label="Search ISL signs"
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-300"
            />
          </div>
          <select
            value={handFilter}
            onChange={(e) => setHandFilter(e.target.value)}
            aria-label="Filter by hand mode"
            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm"
          >
            <option value="">All Signs (26)</option>
            <option value="one_hand">One-Handed Signs</option>
            <option value="two_hands">Two-Handed Signs</option>
          </select>
        </div>
      </div>

      {loading ? (
        <LoadingState message="Loading ISL reference catalog..." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((item) => (
            <div key={item.letter} className="card-surface p-4 flex flex-col gap-3">
              <div className="aspect-square w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                <img
                  src={item.reference_image_url}
                  alt={`ISL alphabet sign ${item.letter}`}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-2xl font-extrabold text-slate-900">{item.letter}</span>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      item.hand_mode === 'one_hand'
                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                        : 'bg-teal-50 text-teal-700 border-teal-200'
                    }`}
                  >
                    {item.hand_mode === 'one_hand' ? '1 Hand' : '2 Hands'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {item.supported ? 'Supported' : 'Unsupported'}
                  </span>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed flex-1">{item.instruction}</p>
              <p className="text-[10px] text-slate-400">{item.attribution}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
