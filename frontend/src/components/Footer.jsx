import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="border-t border-slate-200/80 bg-white mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">SignBridge AI</p>
          <p className="text-xs text-slate-500 mt-0.5">
            Sign Beyond Words. • Static Indian Sign Language (ISL) Alphabet Recognition (A–Z)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full border border-teal-100">
            <ShieldCheck className="w-3.5 h-3.5" />
            Webcam inference runs locally in browser via MediaPipe + ONNX Runtime Web
          </span>
          <Link to="/learning" className="hover:text-slate-800 hover:underline">
            ISL Learning Centre
          </Link>
          <Link to="/about" className="hover:text-slate-800 hover:underline">
            Model & Limitations
          </Link>
        </div>
      </div>
    </footer>
  );
}
