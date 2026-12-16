import type { StoryClusterItem } from '@/lib/types';
import { formatRelativeJamaica } from '@/lib/time';

const CATEGORY_STYLE: Record<string, string> = {
  'Government & Public Programs': 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
  'Crime & Courts': 'bg-rose-100 text-rose-900 dark:bg-rose-950 dark:text-rose-200',
  Politics: 'bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200',
  'Business & Economy': 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  'Weather & Disaster': 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  Sports: 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200',
  General: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

const SHORT_OUTLET_NAME: Record<string, string> = {
  jis: 'JIS',
  nationwide: 'Nationwide 90FM',
  cvm: 'CVM TV',
  tvj: 'TVJ',
  observer: 'Observer',
  'western-mirror': 'Western Mirror',
};

export function StoryCard({ cluster }: { cluster: StoryClusterItem }) {
  const badgeStyle = CATEGORY_STYLE[cluster.category] ?? CATEGORY_STYLE.General;
  const timeLabel = formatRelativeJamaica(cluster.last_updated_at);

  return (
    <article className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/70 dark:hover:border-slate-700 sm:p-5">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-full px-2.5 py-0.5 font-semibold ${badgeStyle}`}>
          {cluster.category}
        </span>

        {cluster.is_gov_program && cluster.category !== 'Government & Public Programs' && (
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
            Gov Program / Notice
          </span>
        )}

        {cluster.parish_region && (
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            {cluster.parish_region}
          </span>
        )}

        <time
          dateTime={cluster.last_updated_at}
          className="ml-auto text-slate-500 dark:text-slate-400"
          title={new Date(cluster.last_updated_at).toLocaleString('en-JM', { timeZone: 'America/Jamaica' })}
        >
          {timeLabel}
        </time>
      </div>

      <h2 className="text-base font-bold leading-snug text-slate-900 dark:text-slate-50 sm:text-lg">
        {cluster.neutral_headline}
      </h2>

      {cluster.neutral_summary && (
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {cluster.neutral_summary}
        </p>
      )}

      {cluster.articles.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400 dark:text-slate-500">
            Read from {cluster.articles.length === 1 ? 'source' : `${cluster.articles.length} sources`}:
          </span>
          {cluster.articles.map((article) => {
            const slug = article.source?.slug ?? '';
            const label = SHORT_OUTLET_NAME[slug] ?? article.source?.name ?? 'Source';
            const isGov = article.source?.is_official_gov;
            return (
              <a
                key={article.id}
                href={article.canonical_url}
                target="_blank"
                rel="noopener noreferrer"
                title={article.title}
                className={
                  isGov
                    ? 'inline-flex items-center gap-1 rounded-full border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60'
                    : 'inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-emerald-600 hover:bg-emerald-50/50 hover:text-emerald-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-300'
                }
              >
                <span>{label}</span>
                <span aria-hidden="true" className="text-[10px] opacity-60">
                  ↗
                </span>
              </a>
            );
          })}
        </div>
      )}
    </article>
  );
}
