import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FlaskConical,
  Layers,
  ListChecks,
  Moon,
  Sun,
} from 'lucide-react';

interface PreviewIndexSample {
  kode?: string;
  slug: string;
  judul?: string;
  title?: string;
  subtes: string;
  bab?: string;
  jumlah_variasi?: number;
  jumlah_soal?: number;
  description?: string;
}

interface PreviewIndexPayload {
  schema_version?: string;
  wave?: string;
  samples: PreviewIndexSample[];
}

function useNoIndexMeta() {
  useEffect(() => {
    const existing = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null;
    const prevContent = existing ? existing.getAttribute('content') : null;
    let metaEl = existing;

    if (!metaEl) {
      metaEl = document.createElement('meta');
      metaEl.setAttribute('name', 'robots');
      document.head.appendChild(metaEl);
    }
    metaEl.setAttribute('content', 'noindex, nofollow');

    return () => {
      if (existing) {
        if (prevContent !== null) {
          existing.setAttribute('content', prevContent);
        } else {
          existing.removeAttribute('content');
        }
      } else if (metaEl && metaEl.parentNode) {
        metaEl.parentNode.removeChild(metaEl);
      }
    };
  }, []);
}

export const PreviewV3IndexPage: React.FC = () => {
  useNoIndexMeta();

  const [samples, setSamples] = useState<PreviewIndexSample[]>([]);
  const [wave, setWave] = useState<string>('Sampel Layout Utama');
  const [availability, setAvailability] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = 'Preview Materi 3 Zona (noindex) | SkolAce';
    }
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
    }
  };

  useEffect(() => {
    let active = true;
    const loadIndex = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch('/content/preview_v3/index.json', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (!text.trim().startsWith('{')) throw new Error('Format index.json tidak valid');
        const data = JSON.parse(text) as PreviewIndexPayload;
        if (!active) return;

        const list = Array.isArray(data.samples) ? data.samples : [];
        setSamples(list);
        if (data.wave) setWave(data.wave);

        const checks = await Promise.all(
          list.map(async (item) => {
            try {
              const r = await fetch(`/content/preview_v3/${item.slug}.json`, {
                cache: 'no-store',
              });
              if (!r.ok) return [item.slug, false] as const;
              const contentType = r.headers.get('content-type') || '';
              if (contentType.includes('application/json')) return [item.slug, true] as const;
              const body = await r.text();
              return [item.slug, body.trim().startsWith('{')] as const;
            } catch {
              return [item.slug, false] as const;
            }
          })
        );

        if (!active) return;
        const map: Record<string, boolean> = {};
        for (const [slug, ok] of checks) map[slug] = ok;
        setAvailability(map);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? `Gagal memuat index sampel: ${err.message}`
              : 'Gagal memuat daftar sampel preview.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadIndex();
    return () => {
      active = false;
    };
  }, []);

  const readyCount = Object.values(availability).filter(Boolean).length;

  return (
    <div
      className={`min-h-screen transition-colors font-sans ${
        isDark ? 'dark bg-[#070913] text-[#f8fafc]' : 'bg-[#F8FAFC] text-slate-800'
      }`}
    >
      {/* Top Sticky Bar Senada Reader Utama */}
      <header
        className={`sticky top-0 z-40 w-full backdrop-blur-md border-b shadow-2xs ${
          isDark
            ? 'bg-[#0c1224]/95 border-slate-800/80'
            : 'bg-[#F8FAFC]/95 border-slate-200/80'
        }`}
      >
        <div className="max-w-[760px] mx-auto px-4 sm:px-8 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold px-2.5 py-1 rounded-md bg-slate-800 dark:bg-slate-700 text-white shrink-0">
              <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
              PREVIEW V3
            </span>
            <span className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 truncate">
              {wave}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
            aria-label="Ganti tema terang/gelap"
          >
            {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDark ? 'Terang' : 'Gelap'}</span>
          </button>
        </div>
      </header>

      <main className="max-w-[760px] mx-auto px-4 sm:px-8 py-8 sm:py-10">
        <div className="space-y-2 mb-7">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold px-2.5 py-1 rounded-full bg-blue-100 dark:bg-blue-950/70 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-800">
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            Layout 3 Zona Utama • noindex, nofollow
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E293B] dark:text-white leading-tight">
            Preview Materi UTBK-SNBT
          </h1>
          <p className="text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
            Halaman pratinjau terisolasi memakai tata letak dan gaya visual reader materi utama SkolAce untuk mengecek keterbacaan tabel, variasi soal Bagian 1 &amp; Bagian 2, Ringkasan Kontras Cepat, serta Uji Pemahaman 5 opsi.
          </p>
          {!loading && !errorMsg && (
            <p className="pt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
              File JSON siap:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">{readyCount}</strong> /{' '}
              {samples.length} sampel
            </p>
          )}
        </div>

        {loading && (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-32 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] animate-pulse"
              />
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-800 dark:text-rose-200">
            {errorMsg}
          </div>
        )}

        {!loading && !errorMsg && (
          <ul className="space-y-4" aria-label="Daftar sampel materi preview v3">
            {samples.map((sample) => {
              const isReady = Boolean(availability[sample.slug]);
              const displayCode = sample.kode || sample.slug;
              const displayTitle = sample.judul || sample.title || sample.slug;

              return (
                <li key={sample.slug}>
                  <Link
                    to={`/preview-v3/${sample.slug}`}
                    className="group block rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs transition-all hover:border-blue-500/60 dark:hover:border-sky-500/60 hover:shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-slate-800 dark:bg-slate-700 text-white">
                            {displayCode}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-sky-100 dark:bg-sky-900/50 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800">
                            {sample.subtes}
                          </span>
                          {sample.bab && (
                            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {sample.bab}
                            </span>
                          )}
                        </div>

                        <h2 className="text-base sm:text-lg font-extrabold text-[#1E293B] dark:text-white leading-snug group-hover:text-blue-600 dark:group-hover:text-sky-300 transition-colors">
                          {displayTitle}
                        </h2>

                        {sample.description && (
                          <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                            {sample.description}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                            {sample.jumlah_variasi ?? 10} Variasi
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <ListChecks className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                            {sample.jumlah_soal ?? 3} Soal Sulit
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-3 shrink-0">
                        {isReady ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            Siap
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 px-2.5 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                            <Clock className="w-3 h-3" aria-hidden="true" />
                            Menunggu JSON
                          </span>
                        )}
                        <ArrowRight
                          className="w-4 h-4 text-slate-400 group-hover:text-blue-600 dark:group-hover:text-sky-300 transition-colors"
                          aria-hidden="true"
                        />
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <footer className="mt-8 border-t border-slate-200 dark:border-slate-800 pt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          Sumber JSON: <code className="font-mono text-slate-700 dark:text-slate-300">public/content/preview_v3/&lt;slug&gt;.json</code>. Tidak masuk ke sitemap atau menu navigasi utama.
        </footer>
      </main>
    </div>
  );
};

export default PreviewV3IndexPage;
