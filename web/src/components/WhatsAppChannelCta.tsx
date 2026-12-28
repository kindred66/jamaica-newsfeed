import { COMMUNITY_CHANNELS } from '@/lib/community';

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12.03 2C6.51 2 2.04 6.47 2.04 11.99c0 1.76.46 3.48 1.34 5L2 22l5.15-1.35a9.94 9.94 0 004.88 1.27h.01c5.52 0 9.99-4.47 9.99-9.99A9.93 9.93 0 0019.1 4.9 9.92 9.92 0 0012.03 2zm5.82 14.13c-.25.7-1.45 1.34-2 1.42-.51.08-1.16.11-1.87-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07s.76-2.18 1.03-2.48c.27-.3.59-.38.79-.38h.57c.18 0 .43-.07.67.51.25.6.84 2.06.91 2.21.08.15.13.33.03.53-.1.2-.15.33-.3.5-.15.18-.32.4-.46.53-.15.15-.31.32-.13.62.18.3.8 1.32 1.72 2.14 1.18 1.05 2.17 1.38 2.48 1.53.3.15.48.13.66-.08.18-.2.76-.88.96-1.18.2-.3.4-.25.67-.15.28.1 1.75.83 2.05.98.3.15.5.22.58.35.08.13.08.73-.17 1.43z" />
    </svg>
  );
}

function TelegramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M21.5 3.6L2.9 10.8c-1.3.5-1.3 1.2-.2 1.5l4.8 1.5 11.1-7c.5-.3 1-.1.6.2l-9 8.1-.3 4.9c.5 0 .7-.2 1-.5l2.4-2.3 5 3.7c.9.5 1.6.2 1.8-.9l3.3-15.4c.3-1.3-.5-1.9-1.9-1.4z" />
    </svg>
  );
}

function RedditIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M14.2 3.2l-1.5 6.9c-2.6.1-4.9.9-6.6 2.1a2.2 2.2 0 00-3.1 2c0 .9.5 1.7 1.3 2.1 0 .2-.1.4-.1.6 0 3.2 3.7 5.8 8.3 5.8s8.3-2.6 8.3-5.8c0-.2 0-.4-.1-.6.8-.4 1.3-1.2 1.3-2.1a2.2 2.2 0 00-3.1-2c-1.6-1.2-3.8-2-6.3-2.1l1.2-5.4 3.8.8a1.6 1.6 0 10.3-1.3l-4.5-1c-.4-.1-.8.2-.9.6zm-5.4 10.7a1.3 1.3 0 110 2.6 1.3 1.3 0 010-2.6zm6.4 0a1.3 1.3 0 110 2.6 1.3 1.3 0 010-2.6zm-6.1 4.6c.9.9 2.3 1.2 3.4 1.2s2.5-.3 3.4-1.2c.2-.2.5-.2.7 0 .2.2.2.5 0 .7-1.1 1.1-2.7 1.5-4.1 1.5s-3-.4-4.1-1.5a.5.5 0 01.7-.7z" />
    </svg>
  );
}

export function CommunityChannelButtons() {
  const { whatsapp, telegram } = COMMUNITY_CHANNELS;

  return (
    <div className="grid grid-cols-1 gap-2 min-[340px]:grid-cols-2 sm:flex sm:shrink-0">
      <a
        href={whatsapp.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-r from-[#009B3A] to-emerald-400 px-3.5 py-2 text-xs font-bold text-[#060708] shadow-md shadow-[#009B3A]/25 ring-1 ring-[#FED100]/30 transition-colors hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
      >
        <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
        <span>{whatsapp.label}</span>
      </a>
      <a
        href={telegram.url}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-[36px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#FED100]/35 bg-white/[0.07] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:border-[#FED100]/70 hover:bg-white/[0.14] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FED100]"
      >
        <TelegramIcon className="h-3.5 w-3.5 shrink-0 text-sky-400" />
        <span>{telegram.label}</span>
      </a>
    </div>
  );
}

export function WhatsAppChannelCta({ variant }: { variant: 'banner' | 'footer' }) {
  const { whatsapp, telegram, reddit } = COMMUNITY_CHANNELS;

  if (variant === 'footer') {
    return (
      <div className="flex flex-wrap items-center justify-center gap-2">
        <a
          href={whatsapp.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 font-medium text-emerald-300 transition hover:border-emerald-400/60 hover:bg-emerald-500/20 hover:text-emerald-200"
        >
          <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{whatsapp.label}</span>
        </a>
        <a
          href={telegram.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/10 px-3 py-1 font-medium text-sky-300 transition hover:border-sky-400/60 hover:bg-sky-500/20 hover:text-sky-200"
        >
          <TelegramIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{telegram.label}</span>
        </a>
        <a
          href={reddit.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/10 px-3 py-1 font-medium text-amber-300 transition hover:border-amber-400/60 hover:bg-amber-500/20 hover:text-amber-200"
        >
          <RedditIcon className="h-3.5 w-3.5 shrink-0" />
          <span>{reddit.label}</span>
        </a>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-3xl border border-[#009B3A]/30 bg-gradient-to-br from-[#009B3A]/15 via-[#141414] to-[#FED100]/10 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-bold text-white sm:text-sm">
          Get Daily Top 5 — <span className="text-[#FED100]">News From Yaad</span>
        </p>
        <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">
          Breaking Jamaican alerts &amp; morning digest on your preferred channel
        </p>
      </div>
      <CommunityChannelButtons />
    </div>
  );
}
