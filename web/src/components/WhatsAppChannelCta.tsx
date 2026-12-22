import { COMMUNITY_CHANNELS } from '@/lib/community';

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.03 2C6.51 2 2.04 6.47 2.04 11.99c0 1.76.46 3.48 1.34 5L2 22l5.15-1.35a9.94 9.94 0 004.88 1.27h.01c5.52 0 9.99-4.47 9.99-9.99A9.93 9.93 0 0019.1 4.9 9.92 9.92 0 0012.03 2zm5.82 14.13c-.25.7-1.45 1.34-2 1.42-.51.08-1.16.11-1.87-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07s.76-2.18 1.03-2.48c.27-.3.59-.38.79-.38h.57c.18 0 .43-.07.67.51.25.6.84 2.06.91 2.21.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.46.53-.15.15-.31.32-.13.62.18.3.8 1.32 1.72 2.14 1.18 1.05 2.17 1.38 2.48 1.53.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.67-.15.28.1 1.75.83 2.05.98.3.15.5.22.58.35.08.13.08.73-.17 1.43z" />
    </svg>
  );
}

export function WhatsAppChannelCta({ variant }: { variant: 'banner' | 'footer' }) {
  const { url, label } = COMMUNITY_CHANNELS.whatsapp;

  if (variant === 'footer') {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-medium text-emerald-300 transition hover:border-emerald-400/60 hover:bg-emerald-500/20 hover:text-emerald-200"
      >
        <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
        <span>{label}</span>
      </a>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-[#009B3A]/30 bg-gradient-to-r from-[#009B3A]/15 via-white/[0.03] to-[#FED100]/10 px-4 py-3 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-bold text-white sm:text-sm">
          Get Daily Top 5 — <span className="text-[#FED100]">News From Yaad</span>
        </p>
        <p className="text-[11px] text-zinc-400">
          Breaking Jamaican alerts &amp; morning digest straight on WhatsApp
        </p>
      </div>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#009B3A] to-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-md shadow-[#009B3A]/25 ring-1 ring-[#FED100]/30 transition hover:brightness-110"
      >
        <WhatsAppIcon className="h-4 w-4 shrink-0" />
        <span>{label}</span>
      </a>
    </div>
  );
}
