import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import DOMPurify from 'dompurify';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Flame,
  Lightbulb,
  Moon,
  Sparkles,
  Sun,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  DetailMateriLengkap,
  SoalUjiPemahaman,
  ThreeZoneMaterial,
  VariasiInti,
  VisualData,
} from '../types/material';
import { formatMarkdownMath } from '../lib/markdownUtils';

interface BarisTabelLegacy {
  nama_pola: string;
  simbol: string;
  contoh: string;
  cara_baca: string;
  aturan_salah: string;
  contoh_salah: string;
}

interface BarisTabelGeneric {
  kolom_1: string;
  kolom_2: string;
  kolom_3: string;
}

type BarisTabelGarisBesar = BarisTabelLegacy | BarisTabelGeneric;

function isGenericTabelRow(row: BarisTabelGarisBesar): row is BarisTabelGeneric {
  return 'kolom_1' in row || 'kolom_2' in row || 'kolom_3' in row;
}

interface TabelGarisBesar {
  judul?: string;
  catatan_atas_markdown?: string | null;
  label_kolom: {
    kolom_1: string;
    kolom_2: string;
    kolom_3: string;
  };
  baris: BarisTabelGarisBesar[];
  catatan_bawah_markdown?: string | null;
}

interface PreviewMaterialPayload extends ThreeZoneMaterial {
  ringkasan_kontras_cepat_markdown?: string | null;
  zona_1_peta_taktis: ThreeZoneMaterial['zona_1_peta_taktis'] & {
    tabel_garis_besar?: TabelGarisBesar | null;
    detail_materi_lengkap?: DetailMateriLengkap | null;
  };
}

const SvgVisualBlock = memo<{ visual?: VisualData | null; compact?: boolean }>(
  ({ visual, compact = false }) => {
    const sanitizedSvg = useMemo(() => {
      if (!visual || visual.tipe !== 'svg' || !visual.kode) return '';
      let code = visual.kode;
      if (typeof window !== 'undefined' && DOMPurify && typeof DOMPurify.sanitize === 'function') {
        try {
          code = DOMPurify.sanitize(code, {
            USE_PROFILES: { svg: true },
            ADD_ATTR: ['class', 'viewBox', 'viewbox', 'preserveAspectRatio'],
          });
        } catch {
          return '';
        }
      }
      const svgClass = 'w-full h-auto max-w-full mx-auto block';
      if (code.includes('<svg')) {
        code = code.replace(/<svg\b([^>]*)>/i, (_match, attrs) => {
          if (/class=['"][^'"]*['"]/i.test(attrs)) {
            return `<svg ${attrs.replace(/class=['"][^'"]*['"]/i, `class="${svgClass}"`)}>`;
          }
          return `<svg class="${svgClass}" ${attrs}>`;
        });
      }
      return code;
    }, [visual]);

    if (!visual || visual.tipe !== 'svg' || !sanitizedSvg) return null;

    return (
      <figure
        className={`w-full max-w-full overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900/90 ${
          compact ? 'p-2 my-2' : 'p-2.5 sm:p-4 my-3'
        }`}
      >
        <div
          className="w-full overflow-x-auto flex justify-center items-center [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: sanitizedSvg }}
        />
        {visual.caption && (
          <figcaption className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-400 text-center mt-2 leading-relaxed px-1">
            {visual.caption}
          </figcaption>
        )}
      </figure>
    );
  }
);
SvgVisualBlock.displayName = 'SvgVisualBlock';

const REMARK_PLUGINS = [remarkMath, remarkGfm];
const KATEX_REHYPE_PLUGINS = [[rehypeKatex, { output: 'html' }] as any];

const MARKDOWN_COMPONENTS = {
  table: ({ children, ...props }: React.ComponentPropsWithoutRef<'table'>) => (
    <div className="w-full overflow-x-auto my-4 max-w-full rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xs">
      <table
        className="w-full min-w-[520px] text-left border-collapse text-[14px] sm:text-[15.5px] leading-relaxed"
        {...props}
      >
        {children}
      </table>
    </div>
  ),
  thead: ({ children, ...props }: React.ComponentPropsWithoutRef<'thead'>) => (
    <thead
      className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 font-bold"
      {...props}
    >
      {children}
    </thead>
  ),
  tbody: ({ children, ...props }: React.ComponentPropsWithoutRef<'tbody'>) => (
    <tbody
      className="divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900"
      {...props}
    >
      {children}
    </tbody>
  ),
  tr: ({ children, ...props }: React.ComponentPropsWithoutRef<'tr'>) => (
    <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors" {...props}>
      {children}
    </tr>
  ),
  th: ({ children, ...props }: React.ComponentPropsWithoutRef<'th'>) => (
    <th
      className="py-2.5 px-3 font-bold text-slate-900 dark:text-slate-100 text-[13.5px] sm:text-[15px] align-top"
      {...props}
    >
      {children}
    </th>
  ),
  td: ({ children, ...props }: React.ComponentPropsWithoutRef<'td'>) => (
    <td
      className="py-2.5 px-3 text-slate-700 dark:text-slate-300 text-[13.5px] sm:text-[15px] leading-relaxed align-top"
      {...props}
    >
      {children}
    </td>
  ),
  h3: ({ children, ...props }: React.ComponentPropsWithoutRef<'h3'>) => (
    <h3
      className="text-[15.5px] sm:text-base font-extrabold text-slate-900 dark:text-white mt-1 mb-2"
      {...props}
    >
      {children}
    </h3>
  ),
  p: ({ children, ...props }: React.ComponentPropsWithoutRef<'p'>) => (
    <p
      className="mt-0 mb-3.5 last:mb-0 leading-[1.85] text-slate-800 dark:text-slate-200 text-[15px] sm:text-[15.5px] break-words [overflow-wrap:anywhere] max-w-full"
      {...props}
    >
      {children}
    </p>
  ),
  li: ({ children, ...props }: React.ComponentPropsWithoutRef<'li'>) => (
    <li
      className="leading-[1.85] text-slate-800 dark:text-slate-200 text-[15px] sm:text-[15.5px] break-words [overflow-wrap:anywhere] max-w-full my-1.5"
      {...props}
    >
      {children}
    </li>
  ),
  ul: ({ children, ...props }: React.ComponentPropsWithoutRef<'ul'>) => (
    <ul
      className="list-disc list-outside pl-5 my-2.5 space-y-2 text-slate-800 dark:text-slate-200 text-[15px] sm:text-[15.5px] break-words [overflow-wrap:anywhere] max-w-full"
      {...props}
    >
      {children}
    </ul>
  ),
  ol: ({ children, ...props }: React.ComponentPropsWithoutRef<'ol'>) => (
    <ol
      className="list-decimal list-outside pl-5 my-2.5 space-y-2 text-slate-800 dark:text-slate-200 text-[15px] sm:text-[15.5px] break-words [overflow-wrap:anywhere] max-w-full"
      {...props}
    >
      {children}
    </ol>
  ),
  strong: ({ children, ...props }: React.ComponentPropsWithoutRef<'strong'>) => (
    <strong className="font-bold text-slate-900 dark:text-white" {...props}>
      {children}
    </strong>
  ),
  em: ({ children, ...props }: React.ComponentPropsWithoutRef<'em'>) => (
    <em className="italic text-inherit" {...props}>
      {children}
    </em>
  ),
  code: ({ inline, className, children, ...props }: any) => {
    if (inline) {
      return (
        <code
          className="bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded font-mono text-[0.9em] break-words"
          {...props}
        >
          {children}
        </code>
      );
    }
    return (
      <code
        className={`bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded font-mono text-[0.88em] break-words ${className || ''}`}
        {...props}
      >
        {children}
      </code>
    );
  },
};

const INLINE_MARKDOWN_COMPONENTS = {
  p: ({ children }: any) => <span className="inline leading-[1.85]">{children}</span>,
  strong: ({ children }: any) => <strong className="font-bold text-inherit">{children}</strong>,
  em: ({ children }: any) => <em className="italic text-inherit">{children}</em>,
  code: ({ children }: any) => (
    <code className="bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded font-mono text-[0.9em]">
      {children}
    </code>
  ),
};

const MemoMarkdown = memo<{ text?: string }>(({ text }) => {
  if (!text) return null;
  return (
    <ReactMarkdown
      remarkPlugins={REMARK_PLUGINS}
      rehypePlugins={KATEX_REHYPE_PLUGINS}
      components={MARKDOWN_COMPONENTS}
    >
      {formatMarkdownMath(text)}
    </ReactMarkdown>
  );
});
MemoMarkdown.displayName = 'MemoMarkdown';

const MemoInlineMarkdown = memo<{ text?: string }>(({ text }) => {
  if (!text) return null;
  return (
    <ReactMarkdown
      remarkPlugins={REMARK_PLUGINS}
      rehypePlugins={KATEX_REHYPE_PLUGINS}
      components={INLINE_MARKDOWN_COMPONENTS}
    >
      {formatMarkdownMath(text, { inlineOnly: true })}
    </ReactMarkdown>
  );
});
MemoInlineMarkdown.displayName = 'MemoInlineMarkdown';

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

export const PreviewV3Page: React.FC = () => {
  useNoIndexMeta();
  const { slug = '' } = useParams<{ slug: string }>();

  const [material, setMaterial] = useState<PreviewMaterialPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    return document.documentElement.classList.contains('dark');
  });
  const [fontScale, setFontScale] = useState<number>(1.0);

  // Interactive 3-zone state
  const [activeVariasiIndex, setActiveVariasiIndex] = useState<number>(0);
  const [readTabs, setReadTabs] = useState<Set<number>>(new Set());
  const [variasiAnswers, setVariasiAnswers] = useState<Record<number, number>>({});
  const [revealedVariasi, setRevealedVariasi] = useState<Record<number, boolean>>({});
  const [examHookAnswer, setExamHookAnswer] = useState<number | null>(null);
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});
  const [openPembahasan, setOpenPembahasan] = useState<Record<number, boolean>>({});

  useEffect(() => {
    let active = true;
    const loadMaterial = async () => {
      setLoading(true);
      setErrorMsg(null);
      setActiveVariasiIndex(0);
      setReadTabs(new Set());
      setVariasiAnswers({});
      setRevealedVariasi({});
      setExamHookAnswer(null);
      setUserAnswers({});
      setOpenPembahasan({});

      try {
        const res = await fetch(`/content/preview_v3/${slug}.json`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (!text.trim().startsWith('{')) throw new Error('File JSON tidak ditemukan atau tidak valid');
        const parsed = JSON.parse(text) as PreviewMaterialPayload;
        if (!active) return;
        setMaterial(parsed);
        if (typeof document !== 'undefined') {
          document.title = `Preview ${parsed.kode_subbab} — ${parsed.judul_subbab} | SkolAce`;
        }
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? `Gagal memuat materi preview "${slug}": ${err.message}`
              : `Gagal memuat materi preview "${slug}".`
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    if (slug) loadMaterial();
    return () => {
      active = false;
    };
  }, [slug]);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
    }
  };

  const handleFontScaleChange = (next: number) => {
    setFontScale(Math.min(1.3, Math.max(0.85, Number(next.toFixed(2)))));
  };

  const renderMarkdown = useCallback((text?: string) => (text ? <MemoMarkdown text={text} /> : null), []);
  const renderInlineMarkdown = useCallback(
    (text?: string) => (text ? <MemoInlineMarkdown text={text} /> : null),
    []
  );

  const variasiList: VariasiInti[] = material?.zona_2_variasi_inti || [];
  const soalList: SoalUjiPemahaman[] = material?.zona_3_uji_pemahaman || [];

  const bagian1Items = useMemo(
    () =>
      variasiList
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => (item.nomor_variasi ?? 0) <= 5),
    [variasiList]
  );
  const bagian2Items = useMemo(
    () =>
      variasiList
        .map((item, idx) => ({ item, idx }))
        .filter(({ item }) => (item.nomor_variasi ?? 0) >= 6),
    [variasiList]
  );

  const activeVariasi = variasiList[activeVariasiIndex];

  const handleSelectTab = (idx: number) => {
    setActiveVariasiIndex(idx);
  };

  const handleSelectVariasiAnswer = (variasiIdx: number, optionIdx: number) => {
    setVariasiAnswers((prev) => ({ ...prev, [variasiIdx]: optionIdx }));
    setRevealedVariasi((prev) => ({ ...prev, [variasiIdx]: true }));
    setReadTabs((prev) => new Set([...prev, variasiIdx]));
  };

  const handleRevealVariasiDirect = (variasiIdx: number) => {
    setRevealedVariasi((prev) => ({ ...prev, [variasiIdx]: true }));
    setReadTabs((prev) => new Set([...prev, variasiIdx]));
  };

  const progressPercentage = useMemo(() => {
    const totalTabs = Math.max(1, variasiList.length);
    const totalSoal = Math.max(1, soalList.length);
    let score = 10;
    if (examHookAnswer !== null) score += 15;
    score += Math.round((readTabs.size / totalTabs) * 55);
    const answeredCount = soalList.filter((s) => Boolean(userAnswers[s.nomor_soal])).length;
    score += Math.round(Math.min(1, answeredCount / totalSoal) * 20);
    return Math.min(100, Math.max(10, score));
  }, [examHookAnswer, readTabs.size, variasiList.length, soalList, userAnswers]);

  const handleSelectQuizAnswer = (nomorSoal: number, key: string) => {
    setUserAnswers((prev) => ({ ...prev, [nomorSoal]: key }));
    setOpenPembahasan((prev) => ({ ...prev, [nomorSoal]: true }));
  };

  const togglePembahasan = (nomorSoal: number) => {
    setOpenPembahasan((prev) => ({ ...prev, [nomorSoal]: !prev[nomorSoal] }));
  };

  const controlPillClass =
    'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200';

  const isActiveTricky = (activeVariasi?.nomor_variasi ?? activeVariasiIndex + 1) >= 6;
  const activeVariasiAnswer = variasiAnswers[activeVariasiIndex];
  const isActiveVariasiRevealed = Boolean(revealedVariasi[activeVariasiIndex]);
  const activeTebakCepat = activeVariasi?.tebak_cepat;
  const frekuensiLabel = material?.zona_1_peta_taktis?.frekuensi_utbk
    ? material.zona_1_peta_taktis.frekuensi_utbk.replace(/\s*\([^)]*\)\s*/g, '').trim()
    : '';

  return (
    <div
      className={`min-h-screen pb-14 transition-colors font-sans ${
        isDark ? 'dark bg-[#070913] text-[#f8fafc]' : 'bg-[#F8FAFC] text-slate-800'
      }`}
    >
      {/* STICKY HEADER — Disalin langsung dari PdfMaterialReader.tsx */}
      <header
        className={`sticky top-0 z-50 w-full backdrop-blur-md border-b shadow-2xs ${
          isDark
            ? 'bg-[#0c1224]/95 border-slate-800/80'
            : 'bg-[#F8FAFC]/95 border-slate-200/80'
        }`}
      >
        <div className="max-w-[760px] mx-auto px-3 sm:px-8 py-2.5 flex items-center justify-between gap-1.5 sm:gap-4">
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
            <Link
              to="/preview-v3"
              className="inline-flex items-center gap-1 p-1 sm:px-2 sm:py-1 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition shrink-0 text-xs font-semibold"
              title="Kembali ke Daftar Preview"
              aria-label="Kembali ke Daftar Preview"
            >
              <ChevronLeft className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="hidden sm:inline">Preview</span>
            </Link>

            <span className="font-mono text-[11px] sm:text-xs font-semibold tracking-wide px-1.5 sm:px-2.5 py-1 rounded-md shrink-0 uppercase bg-slate-800 dark:bg-slate-700 text-white">
              {material?.kode_subbab || slug}
            </span>

            {material?.judul_subbab && (
              <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 truncate hidden md:inline max-w-[210px]">
                {material.judul_subbab}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Progress */}
            <div className="flex items-center gap-1 sm:gap-2">
              <span className="font-mono text-[11px] sm:text-xs font-bold text-slate-600 dark:text-slate-300 min-w-[28px] text-right">
                {progressPercentage}%
              </span>
              <div className="hidden sm:block w-16 h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-700">
                <div
                  className="h-full transition-all duration-500 ease-out rounded-full bg-[#3B82F6]"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>

            {/* Pengatur Ukuran Font */}
            <div className={`flex items-center rounded-xl p-0.5 border shadow-2xs ${controlPillClass}`}>
              <button
                type="button"
                onClick={() => handleFontScaleChange(fontScale - 0.1)}
                disabled={fontScale <= 0.85}
                className="px-1 sm:px-1.5 py-1 text-[11px] font-black hover:bg-white/60 dark:hover:bg-slate-700 rounded-lg disabled:opacity-30 transition cursor-pointer"
                aria-label="Perkecil Ukuran Teks"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => handleFontScaleChange(1.0)}
                className="px-1 sm:px-1.5 py-1 text-[10px] sm:text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                aria-label="Reset Ukuran Normal"
              >
                {Math.round(fontScale * 100)}%
              </button>
              <button
                type="button"
                onClick={() => handleFontScaleChange(fontScale + 0.1)}
                disabled={fontScale >= 1.3}
                className="px-1 sm:px-1.5 py-1 text-[11px] font-black hover:bg-white/60 dark:hover:bg-slate-700 rounded-lg disabled:opacity-30 transition cursor-pointer"
                aria-label="Perbesar Ukuran Teks"
              >
                A+
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className={`p-1.5 rounded-xl border transition cursor-pointer ${controlPillClass}`}
              aria-label="Ganti tema terang/gelap"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </header>

      <main className="py-6 sm:py-8 w-full">
        {loading && (
          <div className="max-w-[760px] mx-auto px-4 sm:px-8">
            <div className="py-20 text-center bg-white dark:bg-[#0F172A] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="inline-block w-8 h-8 border-4 border-blue-600 dark:border-sky-400 border-t-transparent rounded-full animate-spin mb-3" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                Memuat materi preview...
              </p>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="max-w-[760px] mx-auto px-4 sm:px-8">
            <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-5 text-sm text-rose-800 dark:text-rose-200 space-y-3">
              <p>{errorMsg}</p>
              <Link
                to="/preview-v3"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 text-white text-xs font-bold hover:bg-slate-700 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                Kembali ke /preview-v3
              </Link>
            </div>
          </div>
        )}

        {!loading && !errorMsg && material && (
          <article
            className="w-full max-w-[760px] mx-auto space-y-8 sm:space-y-10 pb-16 px-3 sm:px-8 reader-scalable-content transition-all"
            style={
              {
                '--reader-font-scale': fontScale,
                fontSize: `calc(0.96875rem * ${fontScale})`,
              } as React.CSSProperties
            }
          >
            {/* =================================================================
                ZONA 1: PETA TAKTIS SUB-BAB
                ================================================================= */}
            <section aria-labelledby="subbab-title" className="space-y-5 sm:space-y-6">
              <div className="space-y-2.5 px-0.5 sm:px-0">
                <nav
                  aria-label="Breadcrumb"
                  className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400"
                >
                  <span>{material.subtes}</span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                  <span className="text-slate-700 dark:text-slate-300 font-semibold">
                    {material.bab}
                  </span>
                </nav>

                <h1
                  id="subbab-title"
                  className="text-xl sm:text-2xl font-extrabold text-[#1E293B] dark:text-white leading-tight tracking-tight"
                >
                  {material.judul_subbab}
                </h1>

                {frekuensiLabel && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="inline-flex items-center gap-1.5 text-xs sm:text-[13px] font-medium px-3 py-1 rounded-full border shadow-2xs bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                      <Flame className="w-4 h-4 text-amber-500 fill-amber-500 shrink-0" />
                      <span>Frekuensi UTBK:</span>
                      <strong className="font-bold text-slate-900 dark:text-white">
                        {frekuensiLabel}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              {/* 1. PEMANTIK LOGIKA (EXAM HOOK) */}
              {material.zona_1_peta_taktis?.exam_hook && (
                <div className="rounded-2xl border p-3.5 sm:p-6 shadow-xs space-y-4 max-w-full overflow-x-clip bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      <span className="w-2 h-2 rounded-full animate-pulse bg-[#3B82F6]" />
                      Pemantik Logika
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500 font-medium font-mono">
                      Tebak Dulu
                    </span>
                  </div>

                  <div className="rounded-2xl border border-l-4 p-3.5 sm:p-5 max-w-full overflow-x-clip bg-slate-50/90 dark:bg-slate-800/50 border-slate-200/90 dark:border-slate-800 border-l-slate-400 dark:border-l-slate-600/70">
                    <div className="text-[15px] sm:text-[15.5px] text-slate-800 dark:text-slate-100 leading-[1.85] max-w-full">
                      {renderMarkdown(material.zona_1_peta_taktis.exam_hook.pertanyaan_pemantik)}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    {material.zona_1_peta_taktis.exam_hook.opsi_cepat.map((opsi, idx) => {
                      const isSelected = examHookAnswer === idx;
                      const isCorrect =
                        idx === material.zona_1_peta_taktis.exam_hook?.jawaban_benar_index;

                      let buttonClass =
                        'border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500';
                      if (isSelected) {
                        buttonClass = isCorrect
                          ? 'border-2 border-[#10B981] bg-[#ECFDF5] dark:bg-emerald-950/75 text-emerald-950 dark:text-emerald-100 shadow-2xs'
                          : 'border-2 border-[#F59E0B] bg-[#FFFBEB] dark:bg-amber-950/75 text-amber-950 dark:text-amber-100 shadow-2xs';
                      }

                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setExamHookAnswer(idx)}
                          className={`w-full py-3 px-4 rounded-xl font-semibold text-sm sm:text-[15px] transition-all cursor-pointer text-left ${buttonClass}`}
                        >
                          {renderInlineMarkdown(opsi)}
                        </button>
                      );
                    })}
                  </div>

                  {examHookAnswer !== null && (
                    <div
                      className={`rounded-xl p-4 border-l-4 text-[15px] leading-relaxed ${
                        examHookAnswer ===
                        material.zona_1_peta_taktis.exam_hook.jawaban_benar_index
                          ? 'bg-[#ECFDF5] dark:bg-emerald-950/50 border-l-[#10B981] text-emerald-950 dark:text-emerald-100'
                          : 'bg-[#FFFBEB] dark:bg-amber-950/50 border-l-[#F59E0B] text-amber-950 dark:text-amber-100'
                      }`}
                    >
                      <div className="font-bold mb-1 flex items-center gap-1.5">
                        {examHookAnswer ===
                        material.zona_1_peta_taktis.exam_hook.jawaban_benar_index ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                            <span>Tepat Sekali!</span>
                          </>
                        ) : (
                          <>
                            <Lightbulb className="w-4 h-4 text-[#F59E0B]" />
                            <span>Penjelasan Kilat:</span>
                          </>
                        )}
                      </div>
                      <div className="max-w-full leading-[1.85]">
                        {renderMarkdown(material.zona_1_peta_taktis.exam_hook.penjelasan_kilat)}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Pemisah Estetik */}
              <div className="relative flex items-center justify-center my-6 select-none">
                <div className="w-full border-t border-dashed border-slate-300 dark:border-slate-800" />
                <div className="absolute px-3.5 py-1 rounded-full text-xs font-extrabold border flex items-center gap-1.5 shadow-2xs bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-800">
                  <span>📘 Gambaran Garis Besar</span>
                </div>
              </div>

              {/* 2. KARTU KONSEP INTI + TABEL GARIS BESAR (FORMAT 2 BARIS PER SEL) */}
              {(material.zona_1_peta_taktis?.tabel_garis_besar ||
                material.zona_1_peta_taktis?.konsep_inti_markdown) && (
                <div className="rounded-2xl border border-l-4 p-3.5 sm:p-6 space-y-3.5 max-w-full overflow-x-clip shadow-xs bg-[#EFF6FF] dark:bg-blue-950/25 border-[#3B82F6]/40 dark:border-blue-900/50 border-l-blue-600 dark:border-l-blue-800/70">
                  <div className="flex items-center gap-2">
                    <span className="text-lg" aria-hidden="true">📘</span>
                    <h2 className="text-[17px] sm:text-lg font-extrabold text-blue-950 dark:text-blue-100">
                      {material.zona_1_peta_taktis.tabel_garis_besar?.judul ||
                        'Gambaran Garis Besar'}
                    </h2>
                  </div>

                  {material.zona_1_peta_taktis.tabel_garis_besar ? (
                    <div className="space-y-3.5 max-w-full">
                      {material.zona_1_peta_taktis.tabel_garis_besar.catatan_atas_markdown && (
                        <div className="text-[13.5px] sm:text-[14.5px] leading-relaxed text-slate-700 dark:text-slate-300 max-w-full">
                          {renderMarkdown(
                            material.zona_1_peta_taktis.tabel_garis_besar.catatan_atas_markdown
                          )}
                        </div>
                      )}

                      <div className="w-full overflow-x-auto max-w-full rounded-xl border border-blue-200/80 dark:border-slate-700/80 shadow-2xs bg-white dark:bg-slate-900">
                        <table className="w-full min-w-[560px] text-left border-collapse text-[14px] sm:text-[15px] leading-relaxed">
                          <thead className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
                            <tr>
                              <th className="py-2.5 px-3 font-bold text-[13.5px] sm:text-[14.5px] w-[38%]">
                                {material.zona_1_peta_taktis.tabel_garis_besar.label_kolom.kolom_1}
                              </th>
                              <th className="py-2.5 px-3 font-bold text-[13.5px] sm:text-[14.5px] w-[24%]">
                                {material.zona_1_peta_taktis.tabel_garis_besar.label_kolom.kolom_2}
                              </th>
                              <th className="py-2.5 px-3 font-bold text-[13.5px] sm:text-[14.5px] w-[38%]">
                                {material.zona_1_peta_taktis.tabel_garis_besar.label_kolom.kolom_3}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {material.zona_1_peta_taktis.tabel_garis_besar.baris.map(
                              (row, rowIdx) =>
                                isGenericTabelRow(row) ? (
                                  <tr
                                    key={rowIdx}
                                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                                  >
                                    <td className="py-3 px-3 align-top text-[13.5px] sm:text-[14.5px] text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                                      {renderInlineMarkdown(row.kolom_1)}
                                    </td>
                                    <td className="py-3 px-3 align-top text-[13.5px] sm:text-[14.5px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                                      {renderInlineMarkdown(row.kolom_2)}
                                    </td>
                                    <td className="py-3 px-3 align-top text-[13.5px] sm:text-[14.5px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                                      {renderInlineMarkdown(row.kolom_3)}
                                    </td>
                                  </tr>
                                ) : (
                                  <tr
                                    key={rowIdx}
                                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                                  >
                                    <td className="py-3 px-3 align-top">
                                      <div className="space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-1.5 leading-snug">
                                          <span className="font-extrabold text-slate-900 dark:text-white text-[14px] sm:text-[15px]">
                                            {row.nama_pola}
                                          </span>
                                          <code className="bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800/70 px-1.5 py-0.5 rounded font-mono text-[12px] font-semibold">
                                            {row.simbol}
                                          </code>
                                        </div>
                                        <div className="text-[13.5px] sm:text-[14.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                                          {renderInlineMarkdown(row.contoh)}
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3 align-top text-[13.5px] sm:text-[14.5px] text-slate-700 dark:text-slate-300 leading-relaxed">
                                      {renderInlineMarkdown(row.cara_baca)}
                                    </td>
                                    <td className="py-3 px-3 align-top">
                                      <div className="space-y-1.5">
                                        <div className="text-[13.5px] sm:text-[14.5px] font-semibold text-slate-800 dark:text-slate-200 leading-relaxed">
                                          {renderInlineMarkdown(row.aturan_salah)}
                                        </div>
                                        <div className="rounded-lg bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-900/60 px-2.5 py-1.5 text-[13px] sm:text-[14px] text-amber-950 dark:text-amber-100 leading-relaxed">
                                          <span className="font-bold text-rose-700 dark:text-rose-300 mr-1">
                                            Salah:
                                          </span>
                                          {renderInlineMarkdown(row.contoh_salah)}
                                        </div>
                                      </div>
                                    </td>
                                  </tr>
                                )
                            )}
                          </tbody>
                        </table>
                      </div>

                      {material.zona_1_peta_taktis.tabel_garis_besar.catatan_bawah_markdown && (
                        <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-blue-200/70 dark:border-slate-700/80 px-3.5 py-2.5 text-[13.5px] sm:text-[14.5px] leading-relaxed text-slate-800 dark:text-slate-200 max-w-full">
                          {renderMarkdown(
                            material.zona_1_peta_taktis.tabel_garis_besar.catatan_bawah_markdown
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-[15px] sm:text-[15.5px] leading-[1.85] text-slate-900 dark:text-slate-100 max-w-full">
                      {renderMarkdown(material.zona_1_peta_taktis.konsep_inti_markdown)}
                    </div>
                  )}
                </div>
              )}

              {/* 2B. STIMULUS UTAMA BERSAMA (OPSIONAL) */}
              {material.zona_1_peta_taktis?.stimulus_utama_bersama && (
                <div className="rounded-2xl border border-l-4 p-3.5 sm:p-6 space-y-2.5 max-w-full overflow-x-clip shadow-xs bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 border-l-indigo-500">
                  <div className="text-xs font-mono font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Stimulus Utama Bersama
                  </div>
                  <div className="text-[15px] sm:text-[15.5px] leading-[1.85] text-slate-800 dark:text-slate-200 max-w-full">
                    {renderMarkdown(material.zona_1_peta_taktis.stimulus_utama_bersama)}
                  </div>
                </div>
              )}

              {/* 2C. VISUAL SVG ZONA 1 (OPSIONAL) */}
              {material.zona_1_peta_taktis?.visual?.tipe === 'svg' &&
                material.zona_1_peta_taktis.visual.kode && (
                  <div className="max-w-full">
                    <SvgVisualBlock visual={material.zona_1_peta_taktis.visual} />
                  </div>
                )}

              {/* 2D. DETAIL MATERI LENGKAP (TABEL LACI / ACCORDION PER KELOMPOK) */}
              {material.zona_1_peta_taktis?.detail_materi_lengkap &&
                material.zona_1_peta_taktis.detail_materi_lengkap.kelompok?.length > 0 && (
                  <div className="rounded-2xl border p-3.5 sm:p-6 space-y-4 max-w-full overflow-x-clip shadow-xs bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800">
                    <div className="space-y-1">
                      <h2 className="text-[17px] sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                        {material.zona_1_peta_taktis.detail_materi_lengkap.judul_blok}
                      </h2>
                      {material.zona_1_peta_taktis.detail_materi_lengkap.subjudul_ringkas && (
                        <p className="text-[13.5px] sm:text-[14.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {material.zona_1_peta_taktis.detail_materi_lengkap.subjudul_ringkas}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3">
                      {material.zona_1_peta_taktis.detail_materi_lengkap.kelompok.map(
                        (kelompok, gIdx) => {
                          const labels =
                            material.zona_1_peta_taktis.detail_materi_lengkap!.label_kolom;
                          return (
                            <details
                              key={`${slug}-${gIdx}-${kelompok.nama_kelompok}`}
                              open={Boolean(kelompok.buka_default)}
                              className="group rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/35 overflow-hidden"
                            >
                              <summary className="list-none cursor-pointer px-3.5 sm:px-4 py-3 flex items-start justify-between gap-3 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors select-none">
                                <div className="space-y-0.5 min-w-0">
                                  <div className="font-bold text-[14.5px] sm:text-[15.5px] text-slate-900 dark:text-white leading-snug">
                                    {kelompok.nama_kelompok}
                                  </div>
                                  {kelompok.ringkasan_kelompok && (
                                    <div className="text-[12.5px] sm:text-[13.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
                                      {kelompok.ringkasan_kelompok}
                                    </div>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 shrink-0 pt-0.5">
                                  <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                                    {kelompok.butir?.length || 0} poin
                                  </span>
                                  <ChevronDown className="w-4 h-4 text-slate-500 transition-transform duration-200 group-open:rotate-180" />
                                </div>
                              </summary>

                              <div className="border-t border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-slate-900">
                                <div className="w-full overflow-x-auto max-w-full">
                                  <table className="w-full min-w-[560px] text-left border-collapse text-[13.5px] sm:text-[14.5px] leading-relaxed">
                                    <thead className="bg-slate-100/90 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100">
                                      <tr>
                                        <th className="py-2.5 px-3 font-bold w-[34%]">
                                          {labels.kolom_1}
                                        </th>
                                        <th className="py-2.5 px-3 font-bold w-[35%]">
                                          {labels.kolom_2}
                                        </th>
                                        <th className="py-2.5 px-3 font-bold w-[31%]">
                                          {labels.kolom_3}
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                                      {kelompok.butir?.map((butir, bIdx) => (
                                        <tr
                                          key={bIdx}
                                          className="hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                                        >
                                          <td className="py-3 px-3 align-top space-y-1">
                                            <div className="font-bold text-slate-900 dark:text-white leading-snug">
                                              {renderInlineMarkdown(butir.judul_poin)}
                                            </div>
                                            {butir.penjelasan_singkat && (
                                              <div className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                                {renderInlineMarkdown(butir.penjelasan_singkat)}
                                              </div>
                                            )}
                                            {butir.visual?.tipe === 'svg' && butir.visual.kode && (
                                              <SvgVisualBlock visual={butir.visual} compact />
                                            )}
                                          </td>
                                          <td className="py-3 px-3 align-top text-slate-700 dark:text-slate-300 leading-relaxed">
                                            {renderInlineMarkdown(butir.contoh_penerapan)}
                                          </td>
                                          <td className="py-3 px-3 align-top text-slate-700 dark:text-slate-300 leading-relaxed">
                                            {renderInlineMarkdown(butir.jebakan_atau_catatan)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </details>
                          );
                        }
                      )}
                    </div>
                  </div>
                )}

              {/* 3. RADAR JEBAKAN UTBK */}
              {material.zona_1_peta_taktis?.radar_jebakan_utbk?.length > 0 && (
                <div className="rounded-2xl border border-l-4 p-3.5 sm:p-6 space-y-3.5 max-w-full overflow-x-clip shadow-xs bg-[#FFFBEB] dark:bg-amber-950/20 border-[#F59E0B]/45 dark:border-amber-900/45 border-l-[#F59E0B] dark:border-l-amber-700/60">
                  <div className="flex items-center gap-2">
                    <span className="text-lg" aria-hidden="true">⚠️</span>
                    <h2 className="text-[17px] sm:text-lg font-extrabold text-amber-950 dark:text-amber-100">
                      Radar Jebakan UTBK
                    </h2>
                  </div>

                  <ol className="space-y-3 text-[15px] sm:text-[15.5px] max-w-full">
                    {material.zona_1_peta_taktis.radar_jebakan_utbk.map((trap, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 sm:gap-3 max-w-full">
                        <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-amber-300 dark:bg-amber-900/80 text-amber-950 dark:text-amber-100 mt-1 shrink-0 shadow-2xs">
                          0{idx + 1}
                        </span>
                        <div className="text-slate-900 dark:text-slate-100 leading-[1.85] flex-1 min-w-0 max-w-full">
                          {renderInlineMarkdown(trap)}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </section>

            {/* PEMBATAS ZONA 1 -> ZONA 2 */}
            <div className="relative flex items-center justify-center my-8 select-none">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
              <div className="absolute px-3.5 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider border shadow-2xs bg-[#F8FAFC] dark:bg-[#0D1426] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800">
                Zona 2 • Variasi Pola Soal
              </div>
            </div>

            {/* =================================================================
                ZONA 2: VARIASI POLA SOAL (BAGIAN 1: 1–5 | BAGIAN 2: 6–10)
                ================================================================= */}
            {variasiList.length > 0 && (
              <section aria-labelledby="zona2-title" className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-0.5 sm:px-0">
                  <h2
                    id="zona2-title"
                    className="text-[17px] sm:text-xl font-extrabold text-[#1E293B] dark:text-white"
                  >
                    Eksplorasi {variasiList.length} Variasi Pola Soal
                  </h2>
                  <span className="inline-flex items-center self-start sm:self-auto font-mono text-xs font-semibold px-3 py-1 rounded-full border bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300/60 dark:border-slate-700">
                    {readTabs.size}/{variasiList.length} Selesai
                  </span>
                </div>

                {/* Navigasi Variasi Padat 2 Baris Horizontal (rapi di 360px) */}
                <div className="rounded-2xl border p-2 sm:p-3 space-y-2 bg-slate-100/90 dark:bg-[#0B1222] border-slate-200/90 dark:border-slate-800">
                  {bagian1Items.length > 0 && (
                    <div className="flex items-center gap-2">
                      <div className="w-[54px] sm:w-[66px] shrink-0 leading-tight text-sky-800 dark:text-sky-300 select-none">
                        <div className="font-extrabold uppercase tracking-tight" style={{ fontSize: '10.5px' }}>
                          Bagian 1
                        </div>
                        <div className="font-semibold opacity-85" style={{ fontSize: '10.5px' }}>
                          Umum
                        </div>
                      </div>
                      <div
                        role="tablist"
                        aria-label="Bagian 1 Variasi Umum UTBK"
                        className="grid grid-cols-5 gap-1 sm:gap-1.5 flex-1 min-w-0"
                      >
                        {bagian1Items.map(({ item, idx }) => {
                          const isActive = activeVariasiIndex === idx;
                          const isRead = readTabs.has(idx);
                          return (
                            <button
                              key={item.nomor_variasi || idx}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              onClick={() => handleSelectTab(idx)}
                              className={`h-8 sm:h-9 px-1 rounded-lg sm:rounded-xl font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1 border whitespace-nowrap ${
                                isActive
                                  ? 'bg-sky-600 text-white border-sky-600 shadow-xs font-extrabold'
                                  : 'bg-white dark:bg-slate-800/75 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-sky-400'
                              }`}
                              style={{ fontSize: '12px' }}
                            >
                              {isRead && (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    isActive ? 'bg-white' : 'bg-[#10B981]'
                                  }`}
                                />
                              )}
                              <span>V{item.nomor_variasi}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {bagian2Items.length > 0 && (
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                      <div className="w-[54px] sm:w-[66px] shrink-0 leading-tight text-rose-700 dark:text-rose-300 select-none">
                        <div className="font-extrabold uppercase tracking-tight" style={{ fontSize: '10.5px' }}>
                          Bagian 2
                        </div>
                        <div className="font-semibold opacity-85" style={{ fontSize: '10.5px' }}>
                          Sulit
                        </div>
                      </div>
                      <div
                        role="tablist"
                        aria-label="Bagian 2 Variasi Sulit dan Tricky"
                        className="grid grid-cols-5 gap-1 sm:gap-1.5 flex-1 min-w-0"
                      >
                        {bagian2Items.map(({ item, idx }) => {
                          const isActive = activeVariasiIndex === idx;
                          const isRead = readTabs.has(idx);
                          return (
                            <button
                              key={item.nomor_variasi || idx}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              onClick={() => handleSelectTab(idx)}
                              className={`h-8 sm:h-9 px-1 rounded-lg sm:rounded-xl font-bold transition-all cursor-pointer inline-flex items-center justify-center gap-1 border whitespace-nowrap ${
                                isActive
                                  ? 'bg-rose-600 text-white border-rose-600 shadow-xs font-extrabold'
                                  : 'bg-white dark:bg-slate-800/75 border-rose-200/80 dark:border-rose-900/60 text-rose-800 dark:text-rose-200 hover:border-rose-400'
                              }`}
                              style={{ fontSize: '12px' }}
                            >
                              {isRead && (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    isActive ? 'bg-white' : 'bg-[#10B981]'
                                  }`}
                                />
                              )}
                              <span>V{item.nomor_variasi}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Kartu Variasi Aktif */}
                {activeVariasi && (
                  <div
                    className={`rounded-2xl border border-t-2 shadow-xs overflow-x-clip max-w-full bg-white dark:bg-[#0F172A] border-slate-200/90 dark:border-slate-800 ${
                      isActiveTricky ? 'border-t-rose-500' : 'border-t-sky-500/80'
                    }`}
                  >
                    <div role="tabpanel" className="p-3.5 sm:p-6 space-y-5 max-w-full overflow-x-clip">
                      <div className="space-y-2 border-b pb-4 border-slate-200/90 dark:border-slate-800">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`font-mono text-xs font-extrabold px-2.5 py-1 rounded border ${
                              isActiveTricky
                                ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-900 dark:text-rose-200 border-rose-300/80 dark:border-rose-800'
                                : 'bg-sky-100 dark:bg-sky-900/50 text-sky-900 dark:text-sky-200 border-sky-300/80 dark:border-sky-800/50'
                            }`}
                          >
                            Variasi {activeVariasi.nomor_variasi || activeVariasiIndex + 1}
                          </span>
                          <span
                            className={`font-mono text-[11px] px-2.5 py-1 rounded font-bold border ${
                              isActiveTricky
                                ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800'
                                : 'bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-900/60'
                            }`}
                          >
                            {isActiveTricky ? 'Bagian 2 • Sulit' : 'Bagian 1 • Umum'}
                          </span>
                        </div>
                        <h3 className="text-[17px] sm:text-lg font-extrabold text-slate-950 dark:text-white leading-snug">
                          {renderInlineMarkdown(activeVariasi.nama_variasi)}
                        </h3>
                      </div>

                      {activeVariasi.stimulus_mini && (
                        <blockquote className="p-3.5 sm:p-4 rounded-xl border border-l-4 text-[15px] sm:text-[15.5px] leading-[1.85] max-w-full bg-slate-50 dark:bg-[#141E36] border-slate-200/80 dark:border-slate-800 border-l-slate-400 dark:border-l-slate-600/70 text-[#1E293B] dark:text-slate-200">
                          {renderMarkdown(activeVariasi.stimulus_mini)}
                        </blockquote>
                      )}

                      {activeVariasi.visual?.tipe === 'svg' && activeVariasi.visual.kode && (
                        <SvgVisualBlock visual={activeVariasi.visual} />
                      )}

                      {/* Opsi Tebak Cepat (Active Recall) */}
                      {activeTebakCepat && activeTebakCepat.opsi?.length > 0 && (
                        <div className="space-y-3 pt-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  isActiveTricky ? 'bg-rose-500' : 'bg-sky-500'
                                }`}
                              />
                              Tebak Cepat
                            </span>
                            {activeVariasiAnswer !== undefined && (
                              <span
                                className={`inline-flex items-center gap-1 font-mono text-xs font-bold px-2.5 py-0.5 rounded-full ${
                                  activeVariasiAnswer === activeTebakCepat.jawaban_benar_index
                                    ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 border border-emerald-400/50'
                                    : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-400/50'
                                }`}
                              >
                                {activeVariasiAnswer === activeTebakCepat.jawaban_benar_index ? (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" />
                                    <span>Benar!</span>
                                  </>
                                ) : (
                                  <>
                                    <XCircle className="w-3.5 h-3.5 text-rose-500" />
                                    <span>Kurang Tepat</span>
                                  </>
                                )}
                              </span>
                            )}
                          </div>

                          <div className="space-y-2">
                            {activeTebakCepat.opsi.map((opsi, optIdx) => {
                              const isSelected = activeVariasiAnswer === optIdx;
                              const isCorrectOpt = optIdx === activeTebakCepat.jawaban_benar_index;
                              const hasAnswered = activeVariasiAnswer !== undefined;

                              let btnClass =
                                'border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-500';
                              if (isSelected) {
                                btnClass = isCorrectOpt
                                  ? 'border-2 border-[#10B981] bg-[#ECFDF5] dark:bg-emerald-950/75 text-emerald-950 dark:text-emerald-100 shadow-2xs'
                                  : 'border-2 border-rose-400 dark:border-rose-500 bg-rose-50 dark:bg-rose-950/70 text-rose-950 dark:text-rose-100 shadow-2xs';
                              } else if ((hasAnswered || isActiveVariasiRevealed) && isCorrectOpt) {
                                btnClass =
                                  'border-2 border-emerald-400/80 bg-emerald-50/60 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-100';
                              }

                              return (
                                <button
                                  key={optIdx}
                                  type="button"
                                  onClick={() => handleSelectVariasiAnswer(activeVariasiIndex, optIdx)}
                                  className={`w-full py-2.5 px-3.5 sm:px-4 rounded-xl font-semibold text-sm sm:text-[15px] transition-all cursor-pointer text-left leading-snug ${btnClass}`}
                                >
                                  {renderInlineMarkdown(opsi)}
                                </button>
                              );
                            })}
                          </div>

                          {!isActiveVariasiRevealed && (
                            <div className="pt-0.5 text-center sm:text-left">
                              <button
                                type="button"
                                onClick={() => handleRevealVariasiDirect(activeVariasiIndex)}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 underline underline-offset-4 cursor-pointer transition-colors"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Lihat pembahasan langsung</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Fallback jika tidak ada tebak_cepat & belum dibuka */}
                      {(!activeTebakCepat || !activeTebakCepat.opsi?.length) &&
                        !isActiveVariasiRevealed && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() => handleRevealVariasiDirect(activeVariasiIndex)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer transition"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat pembahasan</span>
                            </button>
                          </div>
                        )}

                      {/* Bedah Pola & Kunci Pembeda — Tersembunyi hingga dijawab / diklik */}
                      {isActiveVariasiRevealed && (
                        <>
                          {activeVariasi.bedah_pola_markdown && (
                            <div className="space-y-2.5 pt-4 border-t border-slate-100 dark:border-slate-800/90 max-w-full">
                              <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Bedah Pola &amp; Pembahasan
                              </h4>
                              <div className="text-[15px] sm:text-[15.5px] leading-[1.85] text-slate-800 dark:text-slate-200 max-w-full">
                                {renderMarkdown(activeVariasi.bedah_pola_markdown)}
                              </div>
                            </div>
                          )}

                          {activeVariasi.kunci_pembeda && (
                            <div className="rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/20 border border-[#10B981]/45 dark:border-emerald-900/45 border-l-4 border-l-[#10B981] dark:border-l-emerald-700/60 p-3.5 sm:p-4 text-[15px] sm:text-[15.5px] leading-[1.85] text-emerald-950 dark:text-emerald-100 space-y-1.5 max-w-full overflow-x-clip">
                              <div className="font-bold flex items-center gap-1.5 text-emerald-900 dark:text-emerald-200">
                                <Sparkles className="w-4 h-4 text-[#10B981] shrink-0" />
                                <span>Kunci Pembeda &amp; Jebakan:</span>
                              </div>
                              <div className="max-w-full leading-[1.85]">
                                {renderMarkdown(activeVariasi.kunci_pembeda)}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* Footer Navigasi Antar-Variasi */}
                    <div className="border-t px-3.5 sm:px-6 py-4 flex items-center justify-between gap-3 bg-slate-50/90 dark:bg-[#0B1222] border-slate-200/80 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => handleSelectTab(Math.max(0, activeVariasiIndex - 1))}
                        disabled={activeVariasiIndex === 0}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Sebelumnya</span>
                      </button>

                      <span className="font-mono text-xs font-bold text-slate-500 dark:text-slate-400">
                        {activeVariasiIndex + 1} / {variasiList.length}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          handleSelectTab(Math.min(variasiList.length - 1, activeVariasiIndex + 1))
                        }
                        disabled={activeVariasiIndex === variasiList.length - 1}
                        className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer bg-slate-800 dark:bg-slate-700 text-white hover:bg-slate-700 dark:hover:bg-slate-600"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}

                {/* BLOK RINGKASAN KONTRAS CEPAT */}
                {material.ringkasan_kontras_cepat_markdown && (
                  <div className="rounded-2xl border border-l-4 p-3.5 sm:p-6 space-y-3 max-w-full overflow-x-clip shadow-xs bg-indigo-50/75 dark:bg-indigo-950/25 border-indigo-200/80 dark:border-indigo-900/50 border-l-indigo-600 dark:border-l-indigo-500">
                    <div className="flex items-center gap-2">
                      <Zap className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <h3 className="text-[16px] sm:text-[17px] font-extrabold text-indigo-950 dark:text-indigo-100">
                        Ringkasan Kontras Cepat
                      </h3>
                    </div>
                    <div className="max-w-full overflow-x-auto text-[14.5px] sm:text-[15.5px] leading-[1.8] text-slate-900 dark:text-slate-100">
                      {renderMarkdown(material.ringkasan_kontras_cepat_markdown)}
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* PEMBATAS ZONA 2 -> ZONA 3 */}
            <div className="relative flex items-center justify-center my-8 select-none">
              <div className="w-full border-t border-slate-200 dark:border-slate-800" />
              <div className="absolute px-3.5 py-1 rounded-full text-xs font-mono font-bold uppercase tracking-wider border shadow-2xs bg-[#F8FAFC] dark:bg-[#0D1426] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800">
                Zona 3 • Uji Pemahaman
              </div>
            </div>

            {/* =================================================================
                ZONA 3: UJI PEMAHAMAN (3 SOAL SULIT, 5 OPSI A–E)
                ================================================================= */}
            {soalList.length > 0 && (
              <section aria-labelledby="zona3-title" className="space-y-6">
                <div className="px-0.5 sm:px-0">
                  <span className="font-mono text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Zona 3 • Active Recall
                  </span>
                  <h2
                    id="zona3-title"
                    className="text-[17px] sm:text-xl font-extrabold text-[#1E293B] dark:text-white mt-0.5"
                  >
                    Uji Pemahaman ({soalList.length} Soal Sulit — 5 Opsi UTBK)
                  </h2>
                </div>

                <div className="space-y-5 sm:space-y-6">
                  {soalList.map((soal) => {
                    const nomor = soal.nomor_soal;
                    const selectedAnswer = userAnswers[nomor];
                    const isAnswered = Boolean(selectedAnswer);
                    const isOpen = openPembahasan[nomor] ?? false;
                    const isCorrect =
                      isAnswered &&
                      selectedAnswer.trim().toUpperCase() ===
                        soal.kunci_jawaban.trim().toUpperCase();

                    return (
                      <div
                        key={nomor}
                        className="rounded-2xl border p-3.5 sm:p-6 shadow-xs space-y-4 sm:space-y-5 max-w-full overflow-x-clip bg-white dark:bg-[#0F172A] border-slate-200/90 dark:border-slate-800"
                      >
                        <div className="flex items-center justify-between gap-2 border-b pb-3 border-slate-200/80 dark:border-slate-800">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-extrabold px-2.5 py-1 rounded border bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700">
                              Soal {nomor}
                            </span>
                            {soal.tipe_soal_utbk && (
                              <span className="font-mono text-xs px-2 py-0.5 rounded font-bold border bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-200 border-blue-200 dark:border-blue-800">
                                {soal.tipe_soal_utbk}
                              </span>
                            )}
                          </div>

                          {isAnswered && (
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-xs font-bold px-2.5 py-1 rounded-full ${
                                isCorrect
                                  ? 'bg-emerald-100 dark:bg-emerald-950/85 text-emerald-800 dark:text-emerald-200 border border-emerald-400/50'
                                  : 'bg-amber-100 dark:bg-amber-950/85 text-amber-800 dark:text-amber-200 border border-amber-400/50'
                              }`}
                            >
                              {isCorrect ? '✓ Tepat' : '💡 Analisis'}
                            </span>
                          )}
                        </div>

                        <div className="text-[15.5px] sm:text-[16px] leading-[1.85] text-slate-800 dark:text-slate-100 max-w-full">
                          {renderMarkdown(soal.pertanyaan_markdown)}
                        </div>

                        {soal.visual?.tipe === 'svg' && soal.visual.kode && (
                          <SvgVisualBlock visual={soal.visual} />
                        )}

                        <div className="space-y-2.5 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                          {soal.opsi_jawaban.map((opsiText, optIdx) => {
                            const keyMatch = opsiText.match(/^([A-Ea-e])\.\s*(.*)/);
                            const optionKey = keyMatch
                              ? keyMatch[1].toUpperCase()
                              : String.fromCharCode(65 + optIdx);
                            const cleanText = keyMatch ? keyMatch[2] : opsiText;

                            const isSelected = selectedAnswer === optionKey;
                            const isThisKeyCorrect =
                              optionKey === soal.kunci_jawaban.trim().toUpperCase();

                            let optClass =
                              'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-slate-400 dark:hover:border-slate-500 text-slate-800 dark:text-slate-200';
                            let badgeClass =
                              'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300';

                            if (isSelected) {
                              if (isThisKeyCorrect) {
                                optClass =
                                  'border-2 border-[#10B981] bg-[#ECFDF5] dark:bg-emerald-950/80 text-emerald-950 dark:text-emerald-100 shadow-2xs';
                                badgeClass = 'bg-[#10B981] text-white';
                              } else {
                                optClass =
                                  'border-2 border-rose-400 dark:border-rose-600 bg-rose-50 dark:bg-rose-950/60 text-rose-950 dark:text-rose-100 shadow-2xs';
                                badgeClass = 'bg-rose-500 text-white';
                              }
                            } else if (selectedAnswer && isThisKeyCorrect) {
                              optClass =
                                'border-2 border-emerald-400/80 bg-emerald-50/50 dark:bg-emerald-950/45 text-emerald-950 dark:text-emerald-100';
                              badgeClass = 'bg-[#10B981] text-white';
                            }

                            return (
                              <button
                                key={optIdx}
                                type="button"
                                onClick={() => handleSelectQuizAnswer(nomor, optionKey)}
                                className={`w-full text-left p-3 sm:p-3.5 rounded-xl transition-all cursor-pointer flex items-start gap-2.5 sm:gap-3 ${optClass}`}
                              >
                                <span
                                  className={`w-7 h-7 rounded-lg font-mono font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 ${badgeClass}`}
                                >
                                  {optionKey}
                                </span>
                                <span className="text-[14.5px] sm:text-[15.5px] leading-relaxed flex-1 min-w-0 break-words">
                                  {renderInlineMarkdown(cleanText)}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {soal.bedah_cepat_markdown && (
                          <div className="pt-2">
                            <button
                              type="button"
                              onClick={() => togglePembahasan(nomor)}
                              className="flex items-center justify-between w-full p-3.5 rounded-xl border text-sm font-bold transition cursor-pointer bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200"
                            >
                              <span className="flex items-center gap-2">
                                <Lightbulb className="w-4 h-4 text-amber-500" />
                                <span>Pembahasan &amp; Analisis Pengecoh</span>
                              </span>
                              {isOpen ? (
                                <ChevronUp className="w-4 h-4 text-slate-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-slate-500" />
                              )}
                            </button>

                            {isOpen && (
                              <div className="mt-2 p-3.5 sm:p-4 rounded-xl border text-[15px] sm:text-[15.5px] leading-[1.85] max-w-full overflow-x-clip bg-slate-50 dark:bg-slate-800/40 border-slate-200/90 dark:border-slate-700/80 text-slate-800 dark:text-slate-200">
                                <div className="font-bold text-slate-900 dark:text-white mb-2">
                                  Kunci Jawaban:{' '}
                                  <span className="font-mono text-[#10B981]">
                                    {soal.kunci_jawaban}
                                  </span>
                                </div>
                                <div className="max-w-full leading-[1.85]">
                                  {renderMarkdown(soal.bedah_cepat_markdown)}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Footer kembali */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <Link
                to="/preview-v3"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 transition"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Kembali ke Daftar Preview</span>
              </Link>
            </div>
          </article>
        )}
      </main>
    </div>
  );
};

export default PreviewV3Page;
