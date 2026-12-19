import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Clock, FlaskConical, Printer, Smartphone } from 'lucide-react';

interface PreviewIndexSample {
  slug: string;
  title: string;
  subtes: string;
  format: string;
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
  const [schemaVersion, setSchemaVersion] = useState<string>('1.2.3');
  const [wave, setWave] = useState<string>('Gelombang 1');
  const [availability, setAvailability] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadIndex = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch('/content/preview_v3/index.json', { cache: 'no-store' });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const text = await res.text();
        if (!text.trim().startsWith('{')) {
          throw new Error('Format index.json tidak valid');
        }
        const data = JSON.parse(text) as PreviewIndexPayload;
        if (!active) return;

        const list = Array.isArray(data.samples) ? data.samples : [];
        setSamples(list);
        if (data.schema_version) setSchemaVersion(data.schema_version);
        if (data.wave) setWave(data.wave);

        const checks = await Promise.all(
          list.map(async (item) => {
            try {
              const r = await fetch(`/content/preview_v3/${item.slug}.json`, {
                cache: 'no-store',
              });
              if (!r.ok) return [item.slug, false] as const;
              const contentType = r.headers.get('content-type') || '';
              if (contentType.includes('application/json')) {
                return [item.slug, true] as const;
              }
              const body = await r.text();
              const isJson = body.trim().startsWith('{') || body.trim().startsWith('[');
              return [item.slug, isJson] as const;
            } catch {
              return [item.slug, false] as const;
            }
          })
        );

        if (!active) return;
        const map: Record<string, boolean> = {};
        for (const [slug, ok] of checks) {
          map[slug] = ok;
        }
        setAvailability(map);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? `Gagal memuat index sampel: ${err.message}`
              : 'Gagal memuat daftar sampel preview v3.'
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
    <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] font-sans px-3.5 py-6 sm:px-6">
      <div className="mx-auto max-w-2xl">
        {/* Top Badge */}
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-sky-300 font-mono">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            SANDBOX v{schemaVersion}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1]">
            <Smartphone className="h-3 w-3" aria-hidden="true" />
            360px
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-[#CBD5E1]">
            <Printer className="h-3 w-3" aria-hidden="true" />
            Cetak B&amp;W
          </span>
        </div>

        <header className="mb-6">
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
            Preview Materi UTBK-SNBT ({wave})
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[#CBD5E1]">
            Rute eksperimen tersembunyi (<code className="font-mono text-xs text-sky-300">noindex, nofollow</code>) untuk menguji tata letak, interaksi Langkah 4, tema gelap/terang, dan mode cetak hitam-putih tanpa memengaruhi halaman live.
          </p>
          {!loading && !errorMsg && (
            <p className="mt-2.5 text-xs font-mono text-slate-400">
              Status file JSON: <span className="text-emerald-400 font-semibold">{readyCount}</span> / {samples.length} tersedia
            </p>
          )}
        </header>

        {loading && (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-24 rounded-xl border border-slate-800 bg-[#111827] animate-pulse"
              />
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-[#F87171]">
            {errorMsg}
          </div>
        )}

        {!loading && !errorMsg && (
          <ul className="space-y-3" aria-label="Daftar sampel preview v3">
            {samples.map((sample, idx) => {
              const isReady = Boolean(availability[sample.slug]);
              return (
                <li key={sample.slug}>
                  <Link
                    to={`/preview-v3/${sample.slug}`}
                    className="group block min-h-[44px] rounded-xl border border-slate-800 bg-[#111827] p-4 transition-colors hover:border-sky-500/50 hover:bg-[#151f33] focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          <span className="font-mono text-[11px] font-bold text-slate-400">
                            0{idx + 1}
                          </span>
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-bold text-sky-300 border border-sky-500/25">
                            {sample.subtes}
                          </span>
                          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-amber-300 border border-amber-500/25">
                            Format {sample.format}
                          </span>
                        </div>
                        <h2 className="text-[15px] font-bold text-[#F8FAFC] leading-snug group-hover:text-sky-200 transition-colors">
                          {sample.title}
                        </h2>
                        <p className="mt-1 font-mono text-[11px] text-slate-400 break-all">
                          /preview-v3/{sample.slug}
                        </p>
                        {sample.description && (
                          <p className="mt-2 text-xs leading-relaxed text-[#CBD5E1]">
                            {sample.description}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        {isReady ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            Tersedia
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            Menunggu JSON
                          </span>
                        )}
                        <ArrowRight
                          className="h-4 w-4 text-slate-500 group-hover:text-sky-300 transition-colors"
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

        <footer className="mt-8 border-t border-slate-800/80 pt-4 text-[11px] leading-relaxed text-slate-400">
          Letakkan file JSON sampel di{' '}
          <code className="font-mono text-slate-300">public/content/preview_v3/&lt;slug&gt;.json</code>.
          Halaman ini akan otomatis mendeteksi status ketersediaan file.
        </footer>
      </div>
    </div>
  );
};

export default PreviewV3IndexPage;
