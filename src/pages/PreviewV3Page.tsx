import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Eye,
  Lightbulb,
  Moon,
  Printer,
  RotateCcw,
  Sun,
  XCircle,
  Zap,
} from 'lucide-react';
import { normalizeMarkdownText } from '../lib/markdownUtils';
import { VisualRenderer } from '../components/content/VisualRenderer';
import type { VisualData } from '../types/material';

/* -------------------------------------------------------------------------- */
/*                                    Types                                   */
/* -------------------------------------------------------------------------- */

interface PemantikData {
  pertanyaan: string;
  opsi: string[];
  jawaban_benar_index: number;
  penjelasan_kilat: string;
}

interface IntiData {
  judul?: string;
  ringkasan_markdown: string;
  radar_jebakan?: string[];
  visual?: VisualData | null;
}

interface Diff1BItem {
  id?: string;
  label?: string;
  tidak_baku: string;
  baku: string;
  catatan?: string;
  prioritas?: boolean;
  ref_label?: string;
}

interface Diff1BGugus {
  id?: string;
  nama_gugus: string;
  ringkasan?: string;
  mode?: string;
  butir: Diff1BItem[];
}

interface SubFormat1BData {
  judul?: string;
  prioritas_items?: Diff1BItem[];
  gugus: Diff1BGugus[];
}

type XRayMode = 'polos' | 'bukti' | 'transisi' | 'parafrasa';

interface XRaySegment {
  text: string;
  tag?: 'bukti' | 'transisi' | 'parafrasa';
  tag_id?: string; // e.g. "B1", "T1", "P1"
  ref_aria?: string; // e.g. "[they → R1]"
}

interface XRayParagraph {
  id?: string;
  label?: string;
  segments: XRaySegment[];
}

interface SubFormat4AData {
  judul?: string;
  teks_label?: string;
  paragraphs: XRayParagraph[];
}

interface CompletionStep {
  prompt: string;
  jawaban_kunci: string;
  catatan?: string;
}

interface VariasiItem {
  nomor: number;
  kode?: string;
  nama: string;
  stimulus?: string;
  langkah_analisis?: string[];
  bedah_markdown?: string;
  completion_step?: CompletionStep | null;
  visual?: VisualData | null;
}

interface QuestionOption {
  key: string;
  label: string;
}

type QuestionTypeV3 =
  | 'PG_5'
  | 'SKALA_KEPASTIAN_5'
  | 'ISIAN_SINGKAT'
  | 'MATRIKS_LBE_4'
  | string;

interface SoalV3 {
  id?: string;
  nomor: number;
  tipe: QuestionTypeV3;
  level?: string;
  variasi_teruji?: string;
  pertanyaan_markdown: string;
  stimulus_markdown?: string;
  opsi?: QuestionOption[];
  kunci: string;
  pembahasan_markdown: string;
  visual?: VisualData | null;
  input_mode?: 'sentence_num' | 'text' | 'number' | string;
  jumlah_kalimat?: number;
  placeholder?: string;
  instruksi_input?: string;
  matrix_labels?: [string, string, string, string];
}

interface PreviewV3Data {
  schema_version?: string;
  slug: string;
  title: string;
  subtes: string;
  format: string;
  estimasi_menit?: number;
  langkah_1_pemantik?: PemantikData | null;
  langkah_2_inti?: IntiData | null;
  subformat_1b?: SubFormat1BData | null;
  subformat_4a?: SubFormat4AData | null;
  langkah_3_variasi?: VariasiItem[];
  langkah_4_uji_pemahaman?: SoalV3[];
}

/* -------------------------------------------------------------------------- */
/*                                  Constants                                 */
/* -------------------------------------------------------------------------- */

const REMARK_PLUGINS = [remarkMath, remarkGfm];
const KATEX_REHYPE_PLUGINS = [[rehypeKatex, { output: 'html' }] as any];

const SENTENCE_NUM_REGEX = /^(?:kalimat\s*)?(\d{1,2})[.)]?$/i;

const INPUT_MECHANICS_HINTS: Record<string, string> = {
  PG_5: 'Pilih 1 opsi (A–E), tentukan keyakinan (Yakin/Ragu), lalu buka pembahasan.',
  SKALA_KEPASTIAN_5:
    'Pilih 1 dari 5 tingkat kepastian kebenaran simpulan berdasarkan informasi soal.',
  ISIAN_SINGKAT:
    'Ketik jawaban singkat pada 1 kotak input (untuk nomor kalimat, boleh tulis "3" atau "Kalimat 3").',
  MATRIKS_LBE_4: 'Pilih 1 dari 4 kombinasi pada kisi 2×2.',
};

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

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

/**
 * Adds aria-label wrappers around special notation tokens:
 * `Ø`, `[they → R1]` (or `[word → ref]`), `✓`, and `✕`.
 */
function renderAccessibleTokens(text: string): React.ReactNode {
  if (!text) return null;
  const pattern = /(\[[^\]→]+→[^\]]+\]|Ø|✓|✕)/g;
  const parts = text.split(pattern);
  if (parts.length === 1) return text;

  return parts.map((part, idx) => {
    if (part === 'Ø') {
      return (
        <span key={idx} role="img" aria-label="Kosong atau tidak ada padanan">
          Ø
        </span>
      );
    }
    if (part === '✓') {
      return (
        <span key={idx} role="img" aria-label="Benar">
          ✓
        </span>
      );
    }
    if (part === '✕') {
      return (
        <span key={idx} role="img" aria-label="Salah">
          ✕
        </span>
      );
    }
    if (part.startsWith('[') && part.includes('→') && part.endsWith(']')) {
      const inner = part.slice(1, -1);
      const [from, to] = inner.split('→').map((s) => s.trim());
      return (
        <span
          key={idx}
          className="font-mono text-[0.9em]"
          aria-label={`Rujukan ${from} merujuk ke ${to}`}
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseSentenceNum(raw: string, maxSentences?: number): {
  valid: boolean;
  value: number | null;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: false, value: null, error: 'Masukkan nomor kalimat.' };
  const match = trimmed.match(SENTENCE_NUM_REGEX);
  if (!match) {
    return {
      valid: false,
      value: null,
      error: 'Format tidak valid. Contoh: 3 atau Kalimat 3.',
    };
  }
  const num = parseInt(match[1], 10);
  if (Number.isNaN(num)) {
    return { valid: false, value: null, error: 'Harus berupa angka bulat.' };
  }
  const upper = typeof maxSentences === 'number' && maxSentences >= 0 ? maxSentences : 99;
  if (num < 0 || num > upper) {
    return {
      valid: false,
      value: null,
      error: `Angka harus dalam rentang 0 sampai ${upper}.`,
    };
  }
  return { valid: true, value: num };
}

/* -------------------------------------------------------------------------- */
/*                              Scoped Markdown                               */
/* -------------------------------------------------------------------------- */

const V3Markdown: React.FC<{ content?: string | null; className?: string }> = ({
  content,
  className = '',
}) => {
  const normalized = useMemo(() => normalizeMarkdownText(content), [content]);
  if (!normalized) return null;

  return (
    <div className={`v3-markdown text-[15px] leading-relaxed ${className}`}>
      <ReactMarkdown
        remarkPlugins={REMARK_PLUGINS}
        rehypePlugins={KATEX_REHYPE_PLUGINS}
        components={{
          p: ({ children }) => <p className="mb-2.5 last:mb-0">{children}</p>,
          ul: ({ children }) => <ul className="list-disc pl-5 mb-2.5 space-y-1.5">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pl-5 mb-2.5 space-y-1.5">{children}</ol>,
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2.5 border-l-2 pl-3 italic opacity-90">{children}</blockquote>
          ),
          code: ({ children, className: codeClass }) => (
            <code
              className={`font-mono text-[0.88em] px-1 py-0.5 rounded bg-slate-500/15 ${
                codeClass || ''
              }`}
            >
              {children}
            </code>
          ),
          table: ({ children }) => (
            <div className="my-3 w-full overflow-x-auto rounded-lg border v3-border">
              <table className="w-full text-left border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 font-bold border-b v3-border v3-surface-alt">{children}</th>
          ),
          td: ({ children }) => <td className="px-3 py-2 border-b v3-border">{children}</td>,
        }}
      >
        {normalized}
      </ReactMarkdown>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                          Sub-Component: Visual Wrap                        */
/* -------------------------------------------------------------------------- */

const V3VisualWrap: React.FC<{ visual?: VisualData | null }> = ({ visual }) => {
  if (!visual || !visual.kode) return null;
  return (
    <div className="v3-visual-wrap my-3 rounded-xl border v3-border p-2.5 overflow-x-auto">
      <VisualRenderer visual={visual} showZoomButton={false} />
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*                              Main Page Component                           */
/* -------------------------------------------------------------------------- */

export const PreviewV3Page: React.FC = () => {
  useNoIndexMeta();
  const { slug = '' } = useParams<{ slug: string }>();

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [data, setData] = useState<PreviewV3Data | null>(null);
  const [missingFile, setMissingFile] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Test-first shortcut state
  const [testFirstActive, setTestFirstActive] = useState<boolean>(false);
  const langkah4Ref = useRef<HTMLElement | null>(null);

  // Langkah 1 Pemantik state
  const [pemantikChoice, setPemantikChoice] = useState<number | null>(null);

  // Langkah 3 Completion steps reveal state
  const [revealedSteps, setRevealedSteps] = useState<Record<number, boolean>>({});

  // Sub-format 1B state
  const [tab1B, setTab1B] = useState<'prioritas' | 'semua'>('prioritas');

  // Sub-format 4A X-Ray state (max 1 active highlight block)
  const [xrayMode, setXrayMode] = useState<XRayMode>('polos');

  // Langkah 4 question states
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [confidence, setConfidence] = useState<Record<string, 'yakin' | 'ragu'>>({});
  const [submitted, setSubmitted] = useState<Record<string, boolean>>({});
  const [inputErrors, setInputErrors] = useState<Record<string, string>>({});

  // Auto-open all <details> during print
  const rootRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const savedOpenStates: Array<{ el: HTMLDetailsElement; wasOpen: boolean }> = [];
    const onBeforePrint = () => {
      savedOpenStates.length = 0;
      const root = rootRef.current;
      if (!root) return;
      root.querySelectorAll('details').forEach((el) => {
        savedOpenStates.push({ el, wasOpen: el.open });
        el.open = true;
      });
    };
    const onAfterPrint = () => {
      savedOpenStates.forEach(({ el, wasOpen }) => {
        el.open = wasOpen;
      });
      savedOpenStates.length = 0;
    };

    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, []);

  // Load sample JSON
  useEffect(() => {
    let active = true;
    const loadSample = async () => {
      setLoading(true);
      setMissingFile(false);
      setErrorMsg(null);
      setData(null);
      setPemantikChoice(null);
      setRevealedSteps({});
      setAnswers({});
      setConfidence({});
      setSubmitted({});
      setInputErrors({});
      setTestFirstActive(false);
      setTab1B('prioritas');
      setXrayMode('polos');

      try {
        const res = await fetch(`/content/preview_v3/${slug}.json`, { cache: 'no-store' });
        if (!res.ok) {
          if (active) setMissingFile(true);
          return;
        }
        const text = await res.text();
        if (!text.trim().startsWith('{')) {
          if (active) setMissingFile(true);
          return;
        }
        const parsed = JSON.parse(text) as PreviewV3Data;
        if (active) {
          setData(parsed);
        }
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error
              ? `Gagal membaca JSON sampel: ${err.message}`
              : 'Gagal membaca file sampel.'
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    if (slug) {
      loadSample();
    } else {
      setMissingFile(true);
      setLoading(false);
    }

    return () => {
      active = false;
    };
  }, [slug]);

  const handleJumpToLangkah4 = () => {
    setTestFirstActive(true);
    if (langkah4Ref.current) {
      langkah4Ref.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSubmitQuestion = (q: SoalV3, qKey: string) => {
    const rawAns = (answers[qKey] || '').trim();
    if (!rawAns) {
      setInputErrors((prev) => ({ ...prev, [qKey]: 'Pilih atau isi jawaban terlebih dahulu.' }));
      return;
    }

    if (q.tipe === 'ISIAN_SINGKAT' && q.input_mode === 'sentence_num') {
      const check = parseSentenceNum(rawAns, q.jumlah_kalimat);
      if (!check.valid) {
        setInputErrors((prev) => ({ ...prev, [qKey]: check.error || 'Input tidak valid.' }));
        return;
      }
    }

    setInputErrors((prev) => {
      const next = { ...prev };
      delete next[qKey];
      return next;
    });
    setSubmitted((prev) => ({ ...prev, [qKey]: true }));
  };

  const isQuestionCorrect = (q: SoalV3, qKey: string): boolean => {
    const raw = (answers[qKey] || '').trim();
    if (!raw) return false;
    if (q.tipe === 'ISIAN_SINGKAT' && q.input_mode === 'sentence_num') {
      const parsed = parseSentenceNum(raw, q.jumlah_kalimat);
      const expected = parseInt(String(q.kunci).trim(), 10);
      return parsed.valid && parsed.value === expected;
    }
    return raw.toLowerCase() === String(q.kunci).trim().toLowerCase();
  };

  const isDark = theme === 'dark';

  // Compute 1B priority items automatically if not explicitly provided
  const priorityItems1B = useMemo<Diff1BItem[]>(() => {
    if (!data?.subformat_1b) return [];
    if (data.subformat_1b.prioritas_items && data.subformat_1b.prioritas_items.length > 0) {
      return data.subformat_1b.prioritas_items;
    }
    const collected: Diff1BItem[] = [];
    for (const g of data.subformat_1b.gugus || []) {
      for (const b of g.butir || []) {
        if (b.prioritas) collected.push(b);
      }
    }
    return collected.length > 0
      ? collected
      : (data.subformat_1b.gugus?.[0]?.butir || []).slice(0, 4);
  }, [data?.subformat_1b]);

  return (
    <div
      ref={rootRef}
      data-v3-theme={theme}
      className={`preview-v3-root min-h-screen font-sans transition-colors ${
        isDark ? 'bg-[#0B1120] text-[#F8FAFC]' : 'bg-[#FFFFFF] text-[#0F172A]'
      }`}
    >
      {/* Scoped theme, KaTeX, X-Ray & Print CSS (strictly isolated to .preview-v3-root) */}
      <style>{`
        .preview-v3-root {
          --v3-bg: #0B1120;
          --v3-surface: #111827;
          --v3-surface-alt: #182235;
          --v3-border: #1F2937;
          --v3-text: #F8FAFC;
          --v3-text-muted: #CBD5E1;
          --v3-blue: #38BDF8;
          --v3-blue-bg: rgba(56, 189, 248, 0.16);
          --v3-amber: #FBBF24;
          --v3-amber-bg: rgba(251, 191, 36, 0.16);
          --v3-green: #34D399;
          --v3-green-bg: rgba(52, 211, 153, 0.16);
          --v3-red: #F87171;
          --v3-red-bg: rgba(248, 113, 113, 0.18);
          --v3-neutral-border: #64748B;
        }
        .preview-v3-root[data-v3-theme="light"] {
          --v3-bg: #FFFFFF;
          --v3-surface: #FFFFFF;
          --v3-surface-alt: #F8FAFC;
          --v3-border: #CBD5E1;
          --v3-text: #0F172A;
          --v3-text-muted: #475569;
          --v3-blue: #0369A1;
          --v3-blue-bg: rgba(3, 105, 161, 0.09);
          --v3-amber: #92400E;
          --v3-amber-bg: rgba(146, 64, 14, 0.09);
          --v3-green: #047857;
          --v3-green-bg: rgba(4, 120, 87, 0.09);
          --v3-red: #B91C1C;
          --v3-red-bg: rgba(185, 28, 28, 0.09);
          --v3-neutral-border: #64748B;
        }
        .preview-v3-root .v3-surface { background-color: var(--v3-surface); }
        .preview-v3-root .v3-surface-alt { background-color: var(--v3-surface-alt); }
        .preview-v3-root .v3-border { border-color: var(--v3-border); }
        .preview-v3-root .v3-muted { color: var(--v3-text-muted); }

        /* KaTeX local theme override & no vertical clipping */
        .preview-v3-root .katex,
        .preview-v3-root .katex * {
          color: var(--v3-text) !important;
          border-color: var(--v3-text) !important;
        }
        .preview-v3-root .katex-display {
          overflow-x: auto;
          overflow-y: visible !important;
          padding: 0.45rem 0.25rem;
          max-width: 100%;
        }
        .preview-v3-root .v3-markdown,
        .preview-v3-root .v3-markdown p,
        .preview-v3-root .v3-markdown li {
          overflow-y: visible;
        }

        /* X-Ray highlights (max 1 bg block active at a time) */
        .preview-v3-root .v3-xray-bukti {
          background-color: var(--v3-blue-bg);
          color: var(--v3-text);
          border-radius: 3px;
          padding: 0 2px;
        }
        .preview-v3-root .v3-xray-transisi-bg {
          background-color: var(--v3-amber-bg);
          color: var(--v3-text);
          border-radius: 3px;
          padding: 0 2px;
        }
        .preview-v3-root .v3-xray-transisi-dotted {
          text-decoration-line: underline;
          text-decoration-style: dotted;
          text-decoration-thickness: 2px;
          text-underline-offset: 3px;
          text-decoration-color: var(--v3-amber);
          font-weight: 600;
          font-style: normal;
        }
        .preview-v3-root .v3-xray-parafrasa {
          background-color: var(--v3-green-bg);
          color: var(--v3-text);
          border-radius: 3px;
          padding: 0 2px;
        }
        .preview-v3-root .v3-print-tag {
          display: none;
        }

        /* Semantic chips */
        .preview-v3-root .v3-chip-blue {
          background-color: var(--v3-blue-bg);
          color: var(--v3-blue);
          border: 1px solid color-mix(in srgb, var(--v3-blue) 35%, transparent);
        }
        .preview-v3-root .v3-chip-amber {
          background-color: var(--v3-amber-bg);
          color: var(--v3-amber);
          border: 1px solid color-mix(in srgb, var(--v3-amber) 35%, transparent);
        }
        .preview-v3-root .v3-chip-green {
          background-color: var(--v3-green-bg);
          color: var(--v3-green);
          border: 1px solid color-mix(in srgb, var(--v3-green) 35%, transparent);
        }
        .preview-v3-root .v3-chip-red {
          background-color: var(--v3-red-bg);
          color: var(--v3-red);
          border: 1px solid color-mix(in srgb, var(--v3-red) 35%, transparent);
        }

        /* Light mode SVG visual legibility */
        .preview-v3-root[data-v3-theme="light"] .v3-visual-wrap {
          background-color: #F8FAFC;
        }

        /* Print B&W Mode (tint 0%, border-only semantics, auto-open details, text tags) */
        @media print {
          .preview-v3-root,
          .preview-v3-root * {
            background: #FFFFFF !important;
            background-color: #FFFFFF !important;
            color: #000000 !important;
            box-shadow: none !important;
            text-shadow: none !important;
          }
          .preview-v3-root .no-print {
            display: none !important;
          }
          .preview-v3-root .katex,
          .preview-v3-root .katex * {
            color: #000000 !important;
            border-color: #000000 !important;
          }
          .preview-v3-root .v3-border-benar,
          .preview-v3-root .v3-chip-green {
            border: 1.5px solid #000000 !important;
          }
          .preview-v3-root .v3-border-salah,
          .preview-v3-root .v3-chip-red {
            border: 1.5px dashed #000000 !important;
          }
          .preview-v3-root .v3-border-netral,
          .preview-v3-root .v3-chip-blue,
          .preview-v3-root .v3-chip-amber {
            border: 3px double #000000 !important;
          }
          .preview-v3-root .v3-xray-bukti,
          .preview-v3-root .v3-xray-transisi-bg,
          .preview-v3-root .v3-xray-transisi-dotted,
          .preview-v3-root .v3-xray-parafrasa {
            text-decoration: none !important;
            padding: 0 !important;
          }
          .preview-v3-root .v3-print-tag {
            display: inline !important;
            font-family: 'JetBrains Mono', monospace;
            font-size: 0.78em;
            font-weight: 700;
            margin-right: 2px;
          }
          .preview-v3-root details > :not(summary) {
            display: block !important;
          }
          .preview-v3-root section,
          .preview-v3-root article {
            break-inside: avoid;
          }
        }
      `}</style>

      {/* Top Sticky Control Bar */}
      <div
        className={`no-print sticky top-0 z-30 border-b v3-border backdrop-blur-md ${
          isDark ? 'bg-[#0B1120]/95' : 'bg-[#FFFFFF]/95'
        }`}
      >
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-3.5 py-2">
          <Link
            to="/preview-v3"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border v3-border px-2.5 text-xs font-semibold v3-muted hover:opacity-80"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Daftar
          </Link>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border v3-border px-2.5 text-xs font-semibold v3-muted cursor-pointer"
              aria-label="Cetak PDF hitam-putih"
              title="Cetak PDF Hitam-Putih"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Cetak</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border v3-border px-2.5 text-xs font-semibold cursor-pointer"
              aria-label={isDark ? 'Ubah ke tema terang' : 'Ubah ke tema gelap'}
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>Terang</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#0369A1]" aria-hidden="true" />
                  <span>Gelap</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-2xl px-3.5 py-5 sm:px-5 pb-16">
        {loading && (
          <div className="space-y-4">
            <div className="h-10 w-2/3 rounded-lg v3-surface border v3-border animate-pulse" />
            <div className="h-32 rounded-xl v3-surface border v3-border animate-pulse" />
            <div className="h-44 rounded-xl v3-surface border v3-border animate-pulse" />
          </div>
        )}

        {!loading && missingFile && (
          <div className="rounded-xl border v3-border v3-surface p-6 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-amber-400 mb-3" aria-hidden="true" />
            <h1 className="text-lg font-bold mb-2">Sampel Belum Tersedia</h1>
            <p className="text-sm v3-muted leading-relaxed">
              File sampel belum tersedia di{' '}
              <code className="font-mono text-xs break-all">
                public/content/preview_v3/{slug}.json
              </code>
            </p>
            <Link
              to="/preview-v3"
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-lg border v3-border px-4 text-sm font-semibold v3-chip-blue"
            >
              Kembali ke Daftar Sampel
            </Link>
          </div>
        )}

        {!loading && errorMsg && (
          <div className="rounded-xl border v3-border-salah p-4 text-sm" style={{ color: 'var(--v3-red)' }}>
            {errorMsg}
          </div>
        )}

        {!loading && data && (
          <>
            {/* Thin Test-First Shortcut Header */}
            <div className="no-print mb-4 rounded-xl border v3-border v3-surface px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium v3-muted">
                Sudah menguasai topik ini?
              </span>
              <button
                type="button"
                onClick={handleJumpToLangkah4}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold v3-chip-blue cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                Langsung Uji Langkah 4
              </button>
            </div>

            {/* Title Header */}
            <header className="mb-6">
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                <span className="rounded px-2 py-0.5 text-[11px] font-bold v3-chip-blue v3-border-netral">
                  {data.subtes}
                </span>
                <span className="rounded px-2 py-0.5 font-mono text-[11px] font-semibold v3-chip-amber v3-border-netral">
                  Format {data.format}
                </span>
                {data.schema_version && (
                  <span className="rounded px-2 py-0.5 font-mono text-[11px] v3-muted border v3-border">
                    v{data.schema_version}
                  </span>
                )}
                {typeof data.estimasi_menit === 'number' && (
                  <span className="rounded px-2 py-0.5 text-[11px] v3-muted border v3-border">
                    ~{data.estimasi_menit} mnt
                  </span>
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                {data.title}
              </h1>
            </header>

            {/* LANGKAH 1: PEMANTIK */}
            {data.langkah_1_pemantik && (
              <section className="mb-6 rounded-xl border v3-border v3-surface p-4" aria-labelledby="heading-l1">
                <div className="flex items-center gap-2 mb-3">
                  <span className="rounded px-2 py-0.5 font-mono text-[11px] font-bold v3-chip-amber v3-border-netral">
                    LANGKAH 1
                  </span>
                  <h2 id="heading-l1" className="text-sm font-bold uppercase tracking-wide v3-muted">
                    Pemantik Cepat
                  </h2>
                </div>

                <V3Markdown content={data.langkah_1_pemantik.pertanyaan} className="mb-3" />

                <div className="space-y-2">
                  {data.langkah_1_pemantik.opsi.map((opt, idx) => {
                    const selected = pemantikChoice === idx;
                    const isRight = idx === data.langkah_1_pemantik!.jawaban_benar_index;
                    let cls = 'border v3-border v3-surface-alt';
                    if (pemantikChoice !== null) {
                      if (isRight) cls = 'v3-chip-green v3-border-benar';
                      else if (selected) cls = 'v3-chip-red v3-border-salah';
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setPemantikChoice(idx)}
                        className={`w-full min-h-[44px] rounded-lg px-3 py-2 text-left text-sm transition-colors flex items-start gap-2.5 cursor-pointer ${cls}`}
                      >
                        <span className="font-mono font-bold shrink-0">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <span className="flex-1">{renderAccessibleTokens(opt)}</span>
                      </button>
                    );
                  })}
                </div>

                {pemantikChoice !== null && (
                  <div className="mt-3 rounded-lg border v3-border v3-surface-alt p-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold mb-1">
                      <Lightbulb className="h-3.5 w-3.5" style={{ color: 'var(--v3-amber)' }} aria-hidden="true" />
                      <span>Penjelasan Kilat</span>
                    </div>
                    <V3Markdown content={data.langkah_1_pemantik.penjelasan_kilat} />
                  </div>
                )}
              </section>
            )}

            {/* LANGKAH 2: INTI KERJA */}
            {data.langkah_2_inti && (
              <section className="mb-6 rounded-xl border v3-border v3-surface p-4" aria-labelledby="heading-l2">
                <div className="flex items-center gap-2 mb-3">
                  <span className="rounded px-2 py-0.5 font-mono text-[11px] font-bold v3-chip-blue v3-border-netral">
                    LANGKAH 2
                  </span>
                  <h2 id="heading-l2" className="text-sm font-bold uppercase tracking-wide v3-muted">
                    {data.langkah_2_inti.judul || 'Inti Kerja'}
                  </h2>
                </div>

                <V3Markdown content={data.langkah_2_inti.ringkasan_markdown} />
                <V3VisualWrap visual={data.langkah_2_inti.visual} />

                {data.langkah_2_inti.radar_jebakan && data.langkah_2_inti.radar_jebakan.length > 0 && (
                  <div className="mt-4 rounded-lg border v3-border-salah p-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold mb-1.5" style={{ color: 'var(--v3-red)' }}>
                      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Radar Jebakan</span>
                    </div>
                    <ul className="list-disc pl-5 space-y-1 text-sm">
                      {data.langkah_2_inti.radar_jebakan.map((trap, i) => (
                        <li key={i}>
                          <V3Markdown content={trap} className="inline-block" />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {/* SUB-FORMAT 1B: Prioritas (Stacked Diff) & Semua (Akordion Gugus) */}
            {data.subformat_1b && (
              <section className="mb-6 rounded-xl border v3-border v3-surface p-4" aria-labelledby="heading-1b">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 id="heading-1b" className="text-sm font-bold uppercase tracking-wide v3-muted">
                    {data.subformat_1b.judul || 'Tabel Perbandingan Cepat (1B)'}
                  </h2>
                  <span className="font-mono text-[11px] v3-chip-amber px-1.5 py-0.5 rounded v3-border-netral">
                    1B
                  </span>
                </div>

                {/* Sticky Tabs */}
                <div
                  role="tablist"
                  aria-label="Mode tampilan sub-format 1B"
                  className={`no-print sticky top-[55px] z-20 mb-3 grid grid-cols-2 gap-1.5 rounded-xl border v3-border p-1 ${
                    isDark ? 'bg-[#0B1120]' : 'bg-[#F8FAFC]'
                  }`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab1B === 'prioritas'}
                    onClick={() => setTab1B('prioritas')}
                    className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      tab1B === 'prioritas' ? 'v3-chip-blue' : 'v3-muted'
                    }`}
                  >
                    Prioritas ({priorityItems1B.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab1B === 'semua'}
                    onClick={() => setTab1B('semua')}
                    className={`min-h-[44px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      tab1B === 'semua' ? 'v3-chip-blue' : 'v3-muted'
                    }`}
                  >
                    Semua ({data.subformat_1b.gugus.length} gugus)
                  </button>
                </div>

                {/* Tab Panel: Prioritas (Stacked Diff Cards) */}
                {tab1B === 'prioritas' && (
                  <div className="space-y-2.5" role="tabpanel" aria-label="Daftar prioritas stacked diff">
                    {priorityItems1B.map((item, idx) => (
                      <article
                        key={item.id || idx}
                        className="rounded-lg border v3-border v3-surface-alt p-3 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2 text-sm">
                          <span className="inline-flex items-center gap-1.5 font-medium line-through decoration-1 opacity-85">
                            <span role="img" aria-label="Salah" className="font-bold" style={{ color: 'var(--v3-red)' }}>
                              ✕
                            </span>
                            <span>{renderAccessibleTokens(item.tidak_baku)}</span>
                          </span>
                          {item.label && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded v3-border border v3-muted shrink-0">
                              {item.label}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 text-sm font-bold">
                          <span role="img" aria-label="Benar" style={{ color: 'var(--v3-green)' }}>
                            ✓
                          </span>
                          <span>{renderAccessibleTokens(item.baku)}</span>
                        </div>
                        {item.catatan && (
                          <p className="text-xs v3-muted leading-relaxed pt-0.5">
                            {renderAccessibleTokens(item.catatan)}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}

                {/* Tab Panel: Semua (Accordion <details> per gugus, only gugus 1 open default) */}
                {tab1B === 'semua' && (
                  <div className="space-y-2.5" role="tabpanel" aria-label="Semua gugus">
                    {data.subformat_1b.gugus.map((gugus, gIdx) => (
                      <details
                        key={gugus.id || gIdx}
                        open={gIdx === 0}
                        className="group rounded-lg border v3-border v3-surface-alt overflow-hidden"
                      >
                        <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 px-3 py-2.5 text-sm font-bold select-none">
                          <span>
                            {gIdx + 1}. {gugus.nama_gugus}
                          </span>
                          <ChevronDown
                            className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180 v3-muted"
                            aria-hidden="true"
                          />
                        </summary>
                        <div className="border-t v3-border p-3 space-y-2">
                          {gugus.ringkasan && (
                            <p className="text-xs v3-muted mb-2">{gugus.ringkasan}</p>
                          )}
                          {gugus.butir.map((b, bIdx) => (
                            <div
                              key={b.id || bIdx}
                              className="rounded-lg border v3-border v3-surface p-2.5 text-sm space-y-1"
                            >
                              <div className="flex items-center gap-1.5 opacity-85 line-through">
                                <span role="img" aria-label="Salah" style={{ color: 'var(--v3-red)' }}>
                                  ✕
                                </span>
                                <span>{renderAccessibleTokens(b.tidak_baku)}</span>
                              </div>
                              <div className="flex items-center gap-1.5 font-bold">
                                <span role="img" aria-label="Benar" style={{ color: 'var(--v3-green)' }}>
                                  ✓
                                </span>
                                <span>{renderAccessibleTokens(b.baku)}</span>
                              </div>
                              {b.catatan && (
                                <p className="text-xs v3-muted">
                                  {renderAccessibleTokens(b.catatan)}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </details>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* SUB-FORMAT 4A: X-Ray Passage */}
            {data.subformat_4a && (
              <section className="mb-6 rounded-xl border v3-border v3-surface p-4" aria-labelledby="heading-4a">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <Eye className="h-4 w-4" style={{ color: 'var(--v3-blue)' }} aria-hidden="true" />
                    <h2 id="heading-4a" className="text-sm font-bold uppercase tracking-wide v3-muted">
                      {data.subformat_4a.judul || 'X-Ray Passage (4A)'}
                    </h2>
                  </div>
                  <span className="font-mono text-[11px] v3-chip-blue px-1.5 py-0.5 rounded v3-border-netral">
                    4A
                  </span>
                </div>

                {/* X-Ray Mode Selector (max 1 bg highlight active at a time) */}
                <div
                  role="tablist"
                  aria-label="Lapisan sorotan X-Ray Passage"
                  className="no-print mb-3 flex flex-wrap gap-1.5"
                >
                  {(
                    [
                      { id: 'polos', label: 'Polos' },
                      { id: 'bukti', label: 'Bukti' },
                      { id: 'transisi', label: 'Transisi & Nada' },
                      { id: 'parafrasa', label: 'Parafrasa' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      role="tab"
                      aria-selected={xrayMode === mode.id}
                      onClick={() => setXrayMode(mode.id)}
                      className={`min-h-[38px] rounded-lg px-2.5 text-xs font-semibold border transition-colors cursor-pointer ${
                        xrayMode === mode.id
                          ? mode.id === 'bukti'
                            ? 'v3-chip-blue'
                            : mode.id === 'transisi'
                              ? 'v3-chip-amber'
                              : mode.id === 'parafrasa'
                                ? 'v3-chip-green'
                                : 'v3-surface-alt v3-border'
                          : 'v3-border v3-muted'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {/* Legend note when Bukti is active */}
                {xrayMode === 'bukti' && (
                  <p className="no-print mb-2.5 text-[11px] v3-muted">
                    Latar biru = <strong>Bukti</strong>. Garis bawah titik-titik (<em>dotted</em>) ={' '}
                    <strong>Transisi &amp; Nada</strong>.
                  </p>
                )}

                <div className="rounded-lg border v3-border v3-surface-alt p-3.5 space-y-3 text-[15px] leading-relaxed">
                  {data.subformat_4a.paragraphs.map((para, pIdx) => (
                    <p key={para.id || pIdx}>
                      {para.label && (
                        <span className="font-mono text-xs font-bold mr-1.5 v3-muted">
                          {para.label}
                        </span>
                      )}
                      {para.segments.map((seg, sIdx) => {
                        let cls = '';
                        if (seg.tag === 'bukti' && xrayMode === 'bukti') {
                          cls = 'v3-xray-bukti';
                        } else if (seg.tag === 'transisi') {
                          if (xrayMode === 'transisi') cls = 'v3-xray-transisi-bg';
                          else if (xrayMode === 'bukti') cls = 'v3-xray-transisi-dotted';
                        } else if (seg.tag === 'parafrasa' && xrayMode === 'parafrasa') {
                          cls = 'v3-xray-parafrasa';
                        }

                        const printTag = seg.tag_id
                          ? `[${seg.tag_id}]`
                          : seg.tag === 'bukti'
                            ? `[B${sIdx + 1}]`
                            : seg.tag === 'transisi'
                              ? `[T${sIdx + 1}]`
                              : seg.tag === 'parafrasa'
                                ? `[P${sIdx + 1}]`
                                : '';

                        return (
                          <span key={sIdx} className={cls} aria-label={seg.ref_aria}>
                            {seg.tag && <span className="v3-print-tag">{printTag}</span>}
                            {renderAccessibleTokens(seg.text)}
                          </span>
                        );
                      })}
                    </p>
                  ))}
                </div>
              </section>
            )}

            {/* LANGKAH 3: VARIASI INTI */}
            {data.langkah_3_variasi && data.langkah_3_variasi.length > 0 && (
              <section className="mb-6 space-y-4" aria-labelledby="heading-l3">
                <div className="flex items-center gap-2">
                  <span className="rounded px-2 py-0.5 font-mono text-[11px] font-bold v3-chip-green v3-border-netral">
                    LANGKAH 3
                  </span>
                  <h2 id="heading-l3" className="text-sm font-bold uppercase tracking-wide v3-muted">
                    Variasi Pola &amp; Completion Step
                  </h2>
                </div>

                {data.langkah_3_variasi.map((v, vIdx) => {
                  const isStepOpen = Boolean(revealedSteps[vIdx]);
                  return (
                    <article
                      key={v.kode || v.nomor || vIdx}
                      className="rounded-xl border v3-border v3-surface p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        {v.kode && (
                          <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded v3-chip-green v3-border-netral">
                            {v.kode}
                          </span>
                        )}
                        <h3 className="text-base font-bold leading-snug">{v.nama}</h3>
                      </div>

                      {v.stimulus && (
                        <div className="rounded-lg border v3-border v3-surface-alt p-3">
                          <V3Markdown content={v.stimulus} />
                        </div>
                      )}

                      <V3VisualWrap visual={v.visual} />

                      {v.langkah_analisis && v.langkah_analisis.length > 0 && (
                        <ol className="list-decimal pl-5 space-y-1.5 text-sm">
                          {v.langkah_analisis.map((step, sIdx) => (
                            <li key={sIdx}>
                              <V3Markdown content={step} />
                            </li>
                          ))}
                        </ol>
                      )}

                      {v.bedah_markdown && <V3Markdown content={v.bedah_markdown} />}

                      {v.completion_step && (
                        <div className="rounded-lg border v3-border-netral p-3 space-y-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold">
                            <BookOpen className="h-3.5 w-3.5" style={{ color: 'var(--v3-blue)' }} aria-hidden="true" />
                            <span>Completion Step</span>
                          </div>
                          <V3Markdown content={v.completion_step.prompt} />
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedSteps((prev) => ({ ...prev, [vIdx]: !prev[vIdx] }))
                            }
                            className="no-print inline-flex min-h-[40px] items-center rounded-lg px-3 text-xs font-bold v3-chip-blue cursor-pointer"
                          >
                            {isStepOpen ? 'Sembunyikan Langkah Akhir' : 'Cek Langkah Akhir'}
                          </button>
                          {(isStepOpen || false) && (
                            <div className="rounded-lg border v3-border-benar p-2.5 text-sm">
                              <V3Markdown content={v.completion_step.jawaban_kunci} />
                              {v.completion_step.catatan && (
                                <p className="mt-1.5 text-xs v3-muted">
                                  {v.completion_step.catatan}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>
            )}

            {/* LANGKAH 4: UJI PEMAHAMAN INTERAKTIF (TANPA BOCORAN) */}
            <section
              id="langkah-4"
              ref={langkah4Ref}
              className="scroll-mt-16 space-y-4"
              aria-labelledby="heading-l4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded px-2 py-0.5 font-mono text-[11px] font-bold v3-chip-blue v3-border-netral">
                    LANGKAH 4
                  </span>
                  <h2 id="heading-l4" className="text-sm font-bold uppercase tracking-wide v3-muted">
                    Uji Pemahaman Interaktif
                  </h2>
                </div>
                {testFirstActive && (
                  <span className="no-print rounded-full px-2 py-0.5 font-mono text-[10px] font-bold v3-chip-amber">
                    Mode Test-First
                  </span>
                )}
              </div>

              {(data.langkah_4_uji_pemahaman || []).map((q, qIdx) => {
                const qKey = q.id || `q-${q.nomor || qIdx}`;
                const prevType =
                  qIdx > 0 ? data.langkah_4_uji_pemahaman?.[qIdx - 1]?.tipe : undefined;
                const showTestFirstHint =
                  testFirstActive &&
                  q.tipe &&
                  q.tipe !== prevType &&
                  Boolean(INPUT_MECHANICS_HINTS[q.tipe]);

                const userAnswer = answers[qKey] || '';
                const userConfidence = confidence[qKey];
                const isSubmitted = Boolean(submitted[qKey]);
                const isCorrect = isSubmitted && isQuestionCorrect(q, qKey);
                const err = inputErrors[qKey];

                return (
                  <article
                    key={qKey}
                    className="rounded-xl border v3-border v3-surface p-4 space-y-3"
                  >
                    {/* Neutral Question Header (NO variation name spoiler before answering!) */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold">
                          Soal {q.nomor || qIdx + 1}
                        </span>
                        {q.level && (
                          <span className="rounded px-1.5 py-0.5 font-mono text-[10px] font-bold v3-chip-amber v3-border-netral">
                            {q.level}
                          </span>
                        )}
                        <span className="rounded px-1.5 py-0.5 font-mono text-[10px] v3-muted border v3-border">
                          {q.tipe}
                        </span>
                      </div>

                      {isSubmitted && q.variasi_teruji && (
                        <span className="rounded px-2 py-0.5 text-[10px] font-semibold v3-chip-blue v3-border-netral">
                          Menguji: {q.variasi_teruji}
                        </span>
                      )}
                    </div>

                    {/* Neutral 1-line Test-First input mechanics reminder */}
                    {showTestFirstHint && (
                      <p className="no-print rounded-lg border v3-border v3-surface-alt px-2.5 py-1.5 text-[11px] v3-muted">
                        Cara jawab ({q.tipe}): {INPUT_MECHANICS_HINTS[q.tipe]}
                      </p>
                    )}

                    {q.stimulus_markdown && (
                      <div className="rounded-lg border v3-border v3-surface-alt p-3">
                        <V3Markdown content={q.stimulus_markdown} />
                      </div>
                    )}

                    <V3Markdown content={q.pertanyaan_markdown} />
                    <V3VisualWrap visual={q.visual} />

                    {/* Input Renderers */}
                    {(q.tipe === 'PG_5' || q.tipe === 'SKALA_KEPASTIAN_5') && (
                      <div className="space-y-2">
                        {(q.opsi || []).map((opt) => {
                          const selected = userAnswer === opt.key;
                          const isKey = String(q.kunci).trim() === opt.key;
                          let cls = 'border v3-border v3-surface-alt';
                          if (isSubmitted) {
                            if (isKey) cls = 'v3-chip-green v3-border-benar';
                            else if (selected) cls = 'v3-chip-red v3-border-salah';
                          } else if (selected) {
                            cls = 'v3-chip-blue v3-border-netral';
                          }

                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={isSubmitted}
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, [qKey]: opt.key }))
                              }
                              className={`w-full min-h-[44px] rounded-lg px-3 py-2 text-left text-sm flex items-start gap-2.5 transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                            >
                              <span className="font-mono font-bold shrink-0">{opt.key}.</span>
                              <span className="flex-1">{renderAccessibleTokens(opt.label)}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {q.tipe === 'ISIAN_SINGKAT' && (
                      <div className="space-y-2">
                        {q.instruksi_input && (
                          <p className="text-xs v3-muted">{q.instruksi_input}</p>
                        )}
                        <input
                          type="text"
                          value={userAnswer}
                          disabled={isSubmitted}
                          onChange={(e) => {
                            setAnswers((prev) => ({ ...prev, [qKey]: e.target.value }));
                            if (err) {
                              setInputErrors((prev) => {
                                const next = { ...prev };
                                delete next[qKey];
                                return next;
                              });
                            }
                          }}
                          placeholder={
                            q.placeholder ||
                            (q.input_mode === 'sentence_num'
                              ? 'Contoh: 3 atau Kalimat 3'
                              : 'Ketik jawaban Anda...')
                          }
                          aria-label={`Jawaban isian singkat soal ${q.nomor || qIdx + 1}`}
                          className="w-full min-h-[44px] rounded-lg border v3-border v3-surface-alt px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-sky-500"
                        />
                        {err && (
                          <p className="text-xs font-medium" style={{ color: 'var(--v3-red)' }}>
                            {err}
                          </p>
                        )}
                      </div>
                    )}

                    {q.tipe === 'MATRIKS_LBE_4' && (
                      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Matriks LBE 2x2">
                        {(
                          q.opsi ||
                          (q.matrix_labels || ['A', 'B', 'C', 'D']).map((lbl, i) => ({
                            key: String(i + 1),
                            label: lbl,
                          }))
                        ).map((opt) => {
                          const selected = userAnswer === opt.key;
                          const isKey = String(q.kunci).trim() === opt.key;
                          let cls = 'border v3-border v3-surface-alt';
                          if (isSubmitted) {
                            if (isKey) cls = 'v3-chip-green v3-border-benar';
                            else if (selected) cls = 'v3-chip-red v3-border-salah';
                          } else if (selected) {
                            cls = 'v3-chip-blue v3-border-netral';
                          }
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              disabled={isSubmitted}
                              onClick={() =>
                                setAnswers((prev) => ({ ...prev, [qKey]: opt.key }))
                              }
                              className={`min-h-[44px] rounded-lg px-2.5 py-2 text-xs sm:text-sm font-semibold text-center transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                            >
                              {renderAccessibleTokens(opt.label)}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Confidence Selector (Yakin / Ragu) BEFORE revealing key */}
                    {!isSubmitted && (
                      <div className="no-print flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex items-center gap-1.5" role="group" aria-label="Tingkat keyakinan">
                          <span className="text-xs v3-muted mr-1">Keyakinan:</span>
                          <button
                            type="button"
                            onClick={() =>
                              setConfidence((prev) => ({ ...prev, [qKey]: 'yakin' }))
                            }
                            className={`min-h-[38px] rounded-lg px-3 text-xs font-bold border cursor-pointer ${
                              userConfidence === 'yakin'
                                ? 'v3-chip-green'
                                : 'v3-border v3-muted'
                            }`}
                          >
                            Yakin
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfidence((prev) => ({ ...prev, [qKey]: 'ragu' }))
                            }
                            className={`min-h-[38px] rounded-lg px-3 text-xs font-bold border cursor-pointer ${
                              userConfidence === 'ragu'
                                ? 'v3-chip-amber'
                                : 'v3-border v3-muted'
                            }`}
                          >
                            Ragu
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSubmitQuestion(q, qKey)}
                          className="min-h-[40px] rounded-lg px-4 text-xs font-bold v3-chip-blue cursor-pointer"
                        >
                          Buka Kunci &amp; Pembahasan
                        </button>
                      </div>
                    )}

                    {err && q.tipe !== 'ISIAN_SINGKAT' && (
                      <p className="text-xs font-medium" style={{ color: 'var(--v3-red)' }}>
                        {err}
                      </p>
                    )}

                    {/* Post-submit Feedback & Pembahasan */}
                    {isSubmitted && (
                      <div
                        className={`rounded-lg p-3 space-y-2 ${
                          isCorrect ? 'v3-border-benar border' : 'v3-border-salah border'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-sm font-bold">
                            {isCorrect ? (
                              <>
                                <CheckCircle2
                                  className="h-4 w-4"
                                  style={{ color: 'var(--v3-green)' }}
                                  aria-hidden="true"
                                />
                                <span style={{ color: 'var(--v3-green)' }}>Benar</span>
                              </>
                            ) : (
                              <>
                                <XCircle
                                  className="h-4 w-4"
                                  style={{ color: 'var(--v3-red)' }}
                                  aria-hidden="true"
                                />
                                <span style={{ color: 'var(--v3-red)' }}>
                                  Kurang Tepat (Kunci: {q.kunci})
                                </span>
                              </>
                            )}
                            {userConfidence && (
                              <span className="font-mono text-[11px] v3-muted">
                                · {userConfidence === 'yakin' ? 'Yakin' : 'Ragu'}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setSubmitted((prev) => ({ ...prev, [qKey]: false }));
                              setAnswers((prev) => {
                                const next = { ...prev };
                                delete next[qKey];
                                return next;
                              });
                            }}
                            className="no-print inline-flex items-center gap-1 text-xs font-semibold v3-muted hover:opacity-80 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            Ulangi
                          </button>
                        </div>

                        <V3Markdown content={q.pembahasan_markdown} />
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default PreviewV3Page;
