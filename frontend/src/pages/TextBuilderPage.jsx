import { useState } from 'react';
import { Check, Copy, Delete, Info, Space, Trash2, Volume2 } from 'lucide-react';
import { useTextBuilder } from '../hooks/useTextBuilder.jsx';
import { useSettings } from '../hooks/useSettings.jsx';

const ALPHABET = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));

export default function TextBuilderPage() {
  const { settings } = useSettings();
  const {
    text,
    setText,
    speechStatus,
    appendLetter,
    backspace,
    addSpace,
    clearText,
    copyText,
    speakText,
  } = useTextBuilder();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyText();
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Text Builder</h1>
        <p className="text-sm text-slate-600 mt-1">
          Assemble fingerspelled words from confirmed webcam signs or manual letter controls, copy
          text, and listen via browser speech synthesis.
        </p>
      </div>

      <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 flex items-start gap-3 text-sm text-sky-900">
        <Info className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
        <p>
          <strong>Important Scope Note:</strong> Individual alphabet sign recognition assists with
          fingerspelling words letter-by-letter; it does not automatically interpret full ISL
          grammar or continuous multi-word sentences.
        </p>
      </div>

      <div className="card-surface p-6 space-y-4">
        <label htmlFor="built-text-area" className="block text-xs font-bold uppercase text-slate-500">
          Generated Text
        </label>
        <textarea
          id="built-text-area"
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value.toUpperCase())}
          placeholder="Confirmed ISL letters or manually added characters will appear here..."
          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-300"
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={addSpace}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <Space className="w-4 h-4" />
            Add Space
          </button>
          <button
            type="button"
            onClick={backspace}
            disabled={!text}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <Delete className="w-4 h-4" />
            Remove Last
          </button>
          <button
            type="button"
            onClick={clearText}
            disabled={!text}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            Clear
          </button>
          <button
            type="button"
            onClick={handleCopy}
            disabled={!text}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-sky-50 border border-sky-200 text-sky-700 hover:bg-sky-100 disabled:opacity-50"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy Text'}
          </button>
          <button
            type="button"
            onClick={() => speakText({ rate: settings.speechRate })}
            disabled={!text}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold text-white gradient-cyan-btn disabled:opacity-50"
          >
            <Volume2 className="w-4 h-4" />
            Speak Aloud
          </button>
        </div>
        {speechStatus && <p className="text-xs text-slate-500">{speechStatus}</p>}
      </div>

      <div className="card-surface p-6 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Manual ISL Alphabet Pad (A–Z)</h2>
        <div className="grid grid-cols-7 sm:grid-cols-9 md:grid-cols-13 gap-2">
          {ALPHABET.map((letter) => (
            <button
              key={letter}
              type="button"
              onClick={() => appendLetter(letter)}
              className="py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-300 font-bold text-sm text-slate-800 transition-colors"
            >
              {letter}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
