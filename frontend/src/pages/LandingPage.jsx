import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Camera,
  Cpu,
  Hand,
  Image as ImageIcon,
  ShieldCheck,
  Type,
} from 'lucide-react';
import { ISL_CATALOG_FALLBACK } from '../utils/islCatalogFallback.js';

const FEATURES = [
  {
    icon: Hand,
    title: 'Authentic ISL A–Z Coverage',
    description:
      'Trained on 12,624 deduplicated Indian Sign Language alphabet images covering both one-handed and two-handed static signs.',
  },
  {
    icon: Cpu,
    title: 'Hybrid MediaPipe + ONNX Engine',
    description:
      'MediaPipe locates 1 or 2 hands in real time, crops the signing region, and runs our compact ONNX CNN locally in WebAssembly.',
  },
  {
    icon: Type,
    title: 'Stability-Gated Text Builder',
    description:
      'Consecutive-frame stability and cooldown gating prevent duplicate letter flooding, with copy and browser Speech Synthesis.',
  },
  {
    icon: BookOpen,
    title: 'ISL Learning Centre',
    description:
      'Browse attributed reference photos and hand-shape instructions for every letter from A to Z.',
  },
  {
    icon: ImageIcon,
    title: 'Static Image Recognition',
    description:
      'Upload JPG, PNG, or WEBP photos for top-3 ISL predictions with hand-presence validation and uncertainty gating.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy-First & Lightweight',
    description:
      'Continuous webcam frames never leave your browser; FastAPI stores only summarized session telemetry.',
  },
];

export default function LandingPage() {
  return (
    <div className="space-y-20">
      <section className="gradient-soft-sky border-b border-sky-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-sky-200 text-xs font-semibold text-sky-700 shadow-sm">
                Indian Sign Language (ISL) Alphabet Recognition • A–Z
              </span>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
                SignBridge AI.{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-600 to-teal-600">
                  Sign Beyond Words.
                </span>
              </h1>

              <p className="text-lg text-slate-600 max-w-2xl leading-relaxed">
                Recognize Indian Sign Language alphabet hand signs in real time, assemble spelled
                words in the Text Builder with browser speech synthesis, and explore attributed A–Z
                reference signs.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/studio"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white gradient-cyan-btn shadow-soft"
                >
                  <Camera className="w-4 h-4" />
                  Start Live Recognition
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/learning"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:border-sky-300 hover:text-sky-700"
                >
                  <BookOpen className="w-4 h-4" />
                  Learning Centre
                </Link>
                <Link
                  to="/upload"
                  className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl text-sm font-semibold text-slate-700 bg-white/80 border border-slate-200 hover:bg-white"
                >
                  Upload Image
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="card-surface p-6 bg-white/95 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-700">
                    Scope & Transparency
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                    Static A–Z Signs
                  </span>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Trained specifically on Indian Sign Language (ISL) static alphabet hand signs—not
                  American Sign Language (ASL). Supports fingerspelling words letter-by-letter;
                  does not claim dynamic motion sign or full ISL grammar translation.
                </p>
                <div className="grid grid-cols-6 gap-2 pt-1">
                  {ISL_CATALOG_FALLBACK.slice(0, 6).map((item) => (
                    <div key={item.letter} className="text-center">
                      <img
                        src={item.reference_image_url}
                        alt={`ISL sign ${item.letter}`}
                        className="w-full aspect-square object-cover rounded-lg border border-slate-200"
                      />
                      <span className="text-xs font-bold text-slate-700 block mt-1">
                        {item.letter}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Real Machine Learning, Honest Scope
          </h2>
          <p className="mt-2 text-slate-600">
            Every prediction is computed by an ONNX model trained on Apache-2.0 ISL data with
            leakage-free splits and explicit uncertainty thresholds.
          </p>
        </div>

        <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div key={title} className="card-surface p-6 space-y-3 hover:shadow-soft transition-shadow">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-50 to-teal-50 border border-sky-100 flex items-center justify-center text-sky-700">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
