import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, FileText, HelpCircle, Info, Heart } from 'lucide-react';
import type { ThemeId } from '../../lib/theme';

interface FooterProps {
  theme?: ThemeId;
}

interface SocialLink {
  id: string;
  label: string;
  href: string;
  icon: React.ReactNode;
}

const OFFICIAL_SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'instagram',
    label: 'Instagram resmi SkolAce',
    href: 'https://www.instagram.com/skolace.my.id/',
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-4 h-4"
        aria-hidden="true"
      >
        <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
      </svg>
    ),
  },
  {
    id: 'tiktok',
    label: 'TikTok resmi SkolAce',
    href: 'https://www.tiktok.com/@skolace.my.id',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.73a8.19 8.19 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.16z" />
      </svg>
    ),
  },
  {
    id: 'x',
    label: 'X (Twitter) resmi SkolAce',
    href: 'https://x.com/SkolAce_my_id',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
  {
    id: 'youtube',
    label: 'YouTube resmi SkolAce',
    href: 'https://www.youtube.com/@skolace_my_id',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
  {
    id: 'threads',
    label: 'Threads resmi SkolAce',
    href: 'https://www.threads.net/@skolace.my.id',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden="true">
        <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.59 12c.025 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32l-1.757-1.182C9.893 5.562 11.497 5 12.927 5h.044c3.13.02 5.016 1.96 5.29 5.398.113.047.224.097.334.149 1.318.628 2.283 1.564 2.79 2.707.767 1.732.838 4.492-1.45 6.733-1.849 1.811-4.084 2.987-7.745 3.013zM9.814 15.138c.057 1.033 1.077 1.682 2.463 1.607 1.242-.067 2.49-.626 2.842-2.99a10.67 10.67 0 0 0-2.144-.19c-1.825.098-3.226.726-3.161 1.573z" />
      </svg>
    ),
  },
];

export const Footer: React.FC<FooterProps> = ({ theme = 'light' }) => {
  const isVelvet = theme === 'velvet';
  const isPrism = theme === 'prism';

  const footerClass = isVelvet
    ? 'bg-[#1B0F1B]/92 border-[#EB8A78]/20 text-[#C9A9B0]'
    : isPrism
    ? 'bg-white/65 backdrop-blur-md border-white/80 text-slate-600'
    : 'bg-stone-100/90 dark:bg-[#0c1224]/90 border-stone-200/80 dark:border-slate-800';

  const logoBorderClass = isVelvet
    ? 'border border-[#EB8A78]/35 shadow-[0_4px_14px_rgba(255,138,107,0.18)]'
    : isPrism
    ? 'border border-sky-300/60 shadow-sm shadow-sky-500/15'
    : 'border border-slate-200/80 dark:border-cyan-400/25 shadow-sm';

  const linkHoverClass = isVelvet
    ? 'hover:text-[#FF8A6B]'
    : isPrism
    ? 'hover:text-blue-600'
    : 'hover:text-indigo-600 dark:hover:text-cyan-400';

  const headingClass = isVelvet
    ? 'text-[#FBF1F2]'
    : 'text-slate-800 dark:text-slate-200';

  const bodyTextClass = isVelvet
    ? 'text-[#C9A9B0]'
    : 'text-slate-600 dark:text-slate-400';

  const socialBtnClass = isVelvet
    ? 'bg-[#3A1F31]/70 border-[#EB8A78]/25 text-[#C9A9B0] hover:text-[#FBF1F2] hover:border-[#FF8A6B]/60 hover:bg-[#3A1F31]'
    : isPrism
    ? 'bg-white/80 border-slate-200/80 text-slate-600 hover:text-blue-600 hover:border-blue-300 hover:bg-white'
    : 'bg-white/80 dark:bg-slate-800/70 border-stone-200/90 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-cyan-400 hover:border-indigo-300 dark:hover:border-cyan-500/50 hover:bg-white dark:hover:bg-slate-800';

  return (
    <footer className={`w-full border-t transition-colors py-10 px-4 sm:px-8 mt-auto ${footerClass}`}>
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          {/* Brand & Mission */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/favicon-96x96.png"
                alt="Logo SkolAce"
                width={36}
                height={36}
                loading="lazy"
                decoding="async"
                className={`w-9 h-9 rounded-lg object-cover shrink-0 ${logoBorderClass}`}
              />
              <span className={`font-bold text-lg tracking-tight ${isVelvet ? 'text-[#FBF1F2]' : 'text-slate-900 dark:text-white'}`}>
                SkolAce
              </span>
            </div>
            <p className={`text-xs sm:text-sm leading-relaxed max-w-md ${bodyTextClass}`}>
              Platform edukasi independen persiapan UTBK-SNBT bebas biaya (Rp0) untuk seluruh pelajar Indonesia. Menyediakan 106 sub-bab materi 3 zona, 27 rangkuman bab, dan 4.240 soal drilling adaptif.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1" aria-label="Media sosial resmi SkolAce">
              {OFFICIAL_SOCIAL_LINKS.map((social) => (
                <a
                  key={social.id}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.label}
                  title={social.label}
                  className={`inline-flex items-center justify-center w-8 h-8 rounded-xl border shadow-2xs transition-all duration-200 hover:-translate-y-0.5 ${socialBtnClass}`}
                >
                  {social.icon}
                </a>
              ))}
            </div>
          </div>

          {/* Quick Subtests */}
          <div className="space-y-2.5">
            <h4 className={`text-xs font-mono font-bold uppercase tracking-wider ${headingClass}`}>
              Subtes UTBK
            </h4>
            <ul className={`space-y-1.5 text-xs ${bodyTextClass}`}>
              <li>
                <Link to="/utbk/pu" className={`${linkHoverClass} transition-colors`}>
                  Penalaran Umum (PU)
                </Link>
              </li>
              <li>
                <Link to="/utbk/ppu" className={`${linkHoverClass} transition-colors`}>
                  Pengetahuan &amp; Pemahaman Umum (PPU)
                </Link>
              </li>
              <li>
                <Link to="/utbk/pbm" className={`${linkHoverClass} transition-colors`}>
                  Pemahaman Bacaan &amp; Menulis (PBM)
                </Link>
              </li>
              <li>
                <Link to="/utbk/pk" className={`${linkHoverClass} transition-colors`}>
                  Pengetahuan Kuantitatif (PK)
                </Link>
              </li>
              <li>
                <Link to="/utbk/lbi" className={`${linkHoverClass} transition-colors`}>
                  Literasi Bhs. Indonesia (LBI)
                </Link>
              </li>
              <li>
                <Link to="/utbk/lbe" className={`${linkHoverClass} transition-colors`}>
                  Literasi Bhs. Inggris (LBE)
                </Link>
              </li>
              <li>
                <Link to="/utbk/pm" className={`${linkHoverClass} transition-colors`}>
                  Penalaran Matematika (PM)
                </Link>
              </li>
            </ul>
          </div>

          {/* Legalities & Help */}
          <div className="space-y-2.5">
            <h4 className={`text-xs font-mono font-bold uppercase tracking-wider ${headingClass}`}>
              Informasi & Legalitas
            </h4>
            <ul className={`space-y-1.5 text-xs ${bodyTextClass}`}>
              <li>
                <Link to="/about" className={`flex items-center gap-1.5 ${linkHoverClass} transition-colors`}>
                  <Info className="w-3.5 h-3.5" />
                  <span>Tentang Kami</span>
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy" className={`flex items-center gap-1.5 ${linkHoverClass} transition-colors`}>
                  <Shield className="w-3.5 h-3.5" />
                  <span>Kebijakan Privasi</span>
                </Link>
              </li>
              <li>
                <Link to="/terms" className={`flex items-center gap-1.5 ${linkHoverClass} transition-colors`}>
                  <FileText className="w-3.5 h-3.5" />
                  <span>Syarat & Ketentuan</span>
                </Link>
              </li>
              <li>
                <Link to="/contact" className={`flex items-center gap-1.5 ${linkHoverClass} transition-colors`}>
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Kontak & Bantuan</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar: Copyright & Disclaimers */}
        <div
          className={`pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs ${
            isVelvet
              ? 'border-[#EB8A78]/20 text-[#C9A9B0]'
              : isPrism
              ? 'border-white/70 text-slate-500'
              : 'border-stone-200/60 dark:border-slate-800/80 text-slate-500 dark:text-slate-500'
          }`}
        >
          <p>© {new Date().getFullYear()} SkolAce. Seluruh hak cipta dilindungi.</p>
          <p className="flex items-center gap-1 text-[11px]">
            Dibuat dengan <Heart className="w-3 h-3 text-rose-500 fill-rose-500 inline" /> untuk pejuang PTN se-Indonesia.
          </p>
        </div>
      </div>
    </footer>
  );
};
