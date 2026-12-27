import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AUDIO_EASE, PILL_SPRING, StaggerGroup, StaggerItem } from './MotionPrimitives';
import { NewsEntrySkeletonList, Skeleton } from './ui/skeleton';
import { NEWS_UPDATES } from '../data/newsUpdates';
import {
  fetchAllReleases,
  latestReleaseTag,
  mapReleasesToNews,
  mergeNewsEntries,
  type NewsCategory,
  type NewsEntry,
} from '../utils/releases';

interface NewsPageProps {
  onNavigate?: (to: string, e?: React.MouseEvent<HTMLAnchorElement>) => void;
}

type FilterOption = 'all' | NewsCategory;
type FeedSource = 'loading' | 'live' | 'fallback';

const FILTER_TABS: Array<{ id: FilterOption; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'release', label: 'Releases' },
  { id: 'announcement', label: 'Announcements' },
];

const FALLBACK_RELEASE =
  NEWS_UPDATES.find((entry) => entry.versionTag)?.versionTag ?? 'v1.9.8';

const SOURCE_LABEL: Record<FeedSource, string> = {
  loading: 'Loading latest releases…',
  live: 'Updated live from GitHub Releases',
  fallback: 'Showing cached release notes',
};

export const NewsPage: React.FC<NewsPageProps> = () => {
  const prefersReducedMotion = useReducedMotion();
  const [selectedCategory, setSelectedCategory] = useState<FilterOption>('all');
  const [entries, setEntries] = useState<NewsEntry[]>(NEWS_UPDATES);
  const [currentRelease, setCurrentRelease] = useState<string>(FALLBACK_RELEASE);
  const [source, setSource] = useState<FeedSource>('loading');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchAllReleases(controller.signal)
      .then((releases) => {
        if (!active) return;
        const mapped = mapReleasesToNews(releases);
        if (mapped.length > 0) {
          const pinned = NEWS_UPDATES.filter((entry) => entry.category === 'announcement');
          setEntries(mergeNewsEntries(mapped, pinned));
          setCurrentRelease(latestReleaseTag(releases) || FALLBACK_RELEASE);
          setSource('live');
        } else {
          setSource('fallback');
        }
      })
      .catch(() => {
        if (active) setSource('fallback');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const filteredUpdates =
    selectedCategory === 'all'
      ? entries
      : entries.filter((item) => item.category === selectedCategory);

  return (
    <div className="flex-1 bg-[#070708]">
      {/* Editorial Header */}
      <section className="pt-32 sm:pt-36 pb-16 lg:pb-20">
        <div className="mx-auto max-w-7xl px-[4vw] sm:px-6 lg:px-8">
          <StaggerGroup immediate stagger={0.07} delay={0.02} className="max-w-[760px]">
            <StaggerItem y={12}>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#ff2d55]">
                News &amp; Releases
              </p>
            </StaggerItem>
            <StaggerItem y={16}>
              <h1 className="mt-3 font-serif font-normal text-[clamp(2.5rem,5vw,4rem)] leading-[1.02] tracking-[-0.035em] text-white text-balance">
                Updates, releases, and announcements.
              </h1>
            </StaggerItem>
            <StaggerItem y={16}>
              <p className="mt-6 max-w-[580px] text-[17px] leading-[1.6] text-white/60">
                Follow release notes, playback engine refinements, and platform milestones for Chordly across Android, Wear OS, Android TV, Desktop, and the web.
              </p>
            </StaggerItem>

            <StaggerItem y={12}>
              <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[12px] text-white/45">
                <span className="tabular-nums text-white/85">Current release: {currentRelease}</span>
              </div>
            </StaggerItem>
          </StaggerGroup>
        </div>
      </section>

      {/* Main Feed Column */}
      <section className="border-t border-b border-white/[0.08] py-16 lg:py-20">
        <div className="mx-auto max-w-[920px] px-[4vw] sm:px-6 lg:px-8">
          {/* Category Filter Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.08] pb-6">
            <div
              role="tablist"
              aria-label="Filter updates by category"
              className="inline-flex items-center gap-1 rounded-[10px] border border-white/[0.12] bg-white/[0.03] p-1"
            >
              {FILTER_TABS.map((tab) => {
                const isActive = selectedCategory === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSelectedCategory(tab.id)}
                    className={`relative min-h-[40px] shrink-0 whitespace-nowrap rounded-[7px] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.1em] transition-colors duration-150 ${
                      isActive
                        ? 'text-[#070708] font-semibold'
                        : 'text-white/55 hover:text-white'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="news-filter-indicator"
                        transition={prefersReducedMotion ? { duration: 0 } : PILL_SPRING}
                        className="absolute inset-0 rounded-[7px] bg-white"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="text-right">
              <p className="font-mono text-[12px] text-white/45 tabular-nums">
                Showing {filteredUpdates.length}{' '}
                {filteredUpdates.length === 1 ? 'update' : 'updates'}
              </p>
              <div className="mt-0.5 flex items-center justify-end gap-2">
                {source === 'loading' && (
                  <Skeleton variant="subtle" className="w-10 h-2 rounded-full" />
                )}
                <p className="font-mono text-[10.5px] text-white/30">{SOURCE_LABEL[source]}</p>
              </div>
            </div>
          </div>

          {/* Chronological Article List */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selectedCategory}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -4 }}
              transition={{
                duration: prefersReducedMotion ? 0 : 0.18,
                ease: AUDIO_EASE,
              }}
              className="divide-y divide-white/[0.08] will-change-[opacity,transform]"
            >
              {filteredUpdates.length === 0 && source === 'loading' ? (
                <NewsEntrySkeletonList count={3} />
              ) : (
                filteredUpdates.map((entry, idx) => (
                <motion.article
                  key={entry.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
                  whileInView={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.08 }}
                  transition={{
                    duration: prefersReducedMotion ? 0 : 0.38,
                    delay: prefersReducedMotion ? 0 : Math.min(idx * 0.05, 0.15),
                    ease: AUDIO_EASE,
                  }}
                  className="py-10 first:pt-10 last:pb-2 space-y-4"
                >
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11.5px] text-white/45">
                    <span className="uppercase tracking-[0.16em] text-[#ff2d55]">
                      {entry.categoryLabel}
                    </span>
                    {entry.dateLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-white/65">{entry.dateLabel}</span>
                      </>
                    )}
                    {entry.versionTag && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums text-white/90">{entry.versionTag}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="text-white/55">{entry.platformScope}</span>
                  </div>

                  <h2 className="font-serif font-normal text-[26px] sm:text-[30px] leading-[1.2] tracking-[-0.02em] text-white">
                    {entry.title}
                  </h2>

                  {entry.summary && (
                    <p className="max-w-[740px] text-[15.5px] leading-[1.68] text-white/65">
                      {entry.summary}
                    </p>
                  )}

                  {entry.highlights.length > 0 && (
                    <ul className="list-disc space-y-2 pl-5 pt-1 text-[15px] leading-[1.65] text-white/80 marker:text-[#ff2d55]/75">
                      {entry.highlights.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                  )}

                  {entry.url && (
                    <a
                      href={entry.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[#ff2d55] hover:underline underline-offset-4"
                    >
                      {entry.versionTag ? 'View release on GitHub' : 'View on GitHub'}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </motion.article>
                ))
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </section>
    </div>
  );
};
