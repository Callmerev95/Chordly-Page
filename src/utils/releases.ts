export type NewsCategory = 'release' | 'announcement';
export type ReleaseSource = 'android' | 'desktop';

export interface NewsEntry {
  id: string;
  category: NewsCategory;
  categoryLabel: string;
  dateLabel: string;
  publishedAt?: string;
  versionTag?: string;
  platformScope: string;
  title: string;
  summary: string;
  highlights: string[];
  url?: string;
}

export interface ReleaseAsset {
  name: string;
  size: number;
  downloadCount: number;
  downloadUrl: string;
}

export interface ReleaseInfo {
  source: ReleaseSource;
  tag: string;
  name: string;
  body: string;
  publishedAt: string;
  htmlUrl: string;
  assets: ReleaseAsset[];
}

const RELEASE_REPOS: Record<ReleaseSource, string> = {
  android: 'Callmerev95/Chordly-release',
  desktop: 'Callmerev95/Chordly-Desktop',
};

const CACHE_TTL_MS = 10 * 60 * 1000;
const SESSION_KEY_PREFIX = 'chordly:releases:v2';

interface ReleaseCacheEntry {
  at: number;
  data: ReleaseInfo[];
}

const memoryCaches: Partial<Record<ReleaseSource, ReleaseCacheEntry>> = {};
const inflightBySource: Partial<Record<ReleaseSource, Promise<ReleaseInfo[]>>> = {};

function releasesApiUrl(source: ReleaseSource): string {
  return `https://api.github.com/repos/${RELEASE_REPOS[source]}/releases?per_page=100`;
}

function sessionKey(source: ReleaseSource): string {
  return `${SESSION_KEY_PREFIX}:${source}`;
}

function normalizeTag(raw: string): string {
  const tag = raw.trim();
  return tag.startsWith('v') || tag.startsWith('V') ? tag : `v${tag}`;
}

function coerceAsset(item: unknown): ReleaseAsset | null {
  if (!item || typeof item !== 'object') return null;
  const asset = item as {
    name?: unknown;
    size?: unknown;
    download_count?: unknown;
    browser_download_url?: unknown;
  };
  if (typeof asset.name !== 'string' || typeof asset.browser_download_url !== 'string') {
    return null;
  }
  return {
    name: asset.name,
    size: typeof asset.size === 'number' && Number.isFinite(asset.size) ? asset.size : 0,
    downloadCount:
      typeof asset.download_count === 'number' && Number.isFinite(asset.download_count)
        ? asset.download_count
        : 0,
    downloadUrl: asset.browser_download_url,
  };
}

function coerceRelease(item: unknown, source: ReleaseSource): ReleaseInfo | null {
  if (!item || typeof item !== 'object') return null;
  const release = item as {
    tag_name?: unknown;
    name?: unknown;
    body?: unknown;
    published_at?: unknown;
    html_url?: unknown;
    draft?: unknown;
    prerelease?: unknown;
    assets?: unknown;
  };
  if (release.draft === true || release.prerelease === true) return null;
  if (typeof release.tag_name !== 'string' || !release.tag_name.trim()) return null;

  const tag = normalizeTag(release.tag_name);
  const assets = Array.isArray(release.assets) ? release.assets : [];

  return {
    source,
    tag,
    name:
      typeof release.name === 'string' && release.name.trim()
        ? release.name.trim()
        : `Chordly ${tag}`,
    body: typeof release.body === 'string' ? release.body : '',
    publishedAt: typeof release.published_at === 'string' ? release.published_at : '',
    htmlUrl: typeof release.html_url === 'string' ? release.html_url : '',
    assets: assets
      .map(coerceAsset)
      .filter((asset): asset is ReleaseAsset => asset !== null),
  };
}

function readSessionCache(source: ReleaseSource): ReleaseCacheEntry | null {
  try {
    const raw = sessionStorage.getItem(sessionKey(source));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: unknown; data?: unknown };
    if (
      typeof parsed?.at === 'number' &&
      Array.isArray(parsed.data) &&
      Date.now() - parsed.at < CACHE_TTL_MS
    ) {
      return { at: parsed.at, data: parsed.data as ReleaseInfo[] };
    }
  } catch {
    // sessionStorage unavailable or malformed cache — ignore.
  }
  return null;
}

function writeSessionCache(source: ReleaseSource, value: ReleaseCacheEntry): void {
  try {
    sessionStorage.setItem(sessionKey(source), JSON.stringify(value));
  } catch {
    // Quota or private-mode restrictions — memory cache still applies.
  }
}

export async function fetchReleases(
  source: ReleaseSource = 'android',
  signal?: AbortSignal
): Promise<ReleaseInfo[]> {
  const memoryCache = memoryCaches[source];
  if (memoryCache && Date.now() - memoryCache.at < CACHE_TTL_MS) {
    return memoryCache.data;
  }

  const cached = readSessionCache(source);
  if (cached) {
    memoryCaches[source] = cached;
    return cached.data;
  }

  // Dedupe concurrent callers (e.g. install + open-source sections on the home
  // page) so a single request reaches GitHub and populates the shared cache.
  const inflight = inflightBySource[source];
  if (inflight) {
    return inflight;
  }

  const request = (async () => {
    const response = await fetch(releasesApiUrl(source), {
      signal,
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!response.ok) {
      throw new Error(`GitHub releases request failed (${response.status})`);
    }

    const json: unknown = await response.json();
    if (!Array.isArray(json)) {
      throw new Error('Unexpected GitHub releases payload');
    }

    const data = json
      .map((item) => coerceRelease(item, source))
      .filter((release): release is ReleaseInfo => release !== null)
      .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

    const entry = { at: Date.now(), data };
    memoryCaches[source] = entry;
    writeSessionCache(source, entry);
    return data;
  })();
  inflightBySource[source] = request;

  try {
    return await request;
  } finally {
    delete inflightBySource[source];
  }
}

export async function fetchAllReleases(signal?: AbortSignal): Promise<ReleaseInfo[]> {
  const sources: ReleaseSource[] = ['android', 'desktop'];
  const results = await Promise.allSettled(
    sources.map((source) => fetchReleases(source, signal))
  );
  const fulfilled = results.filter(
    (result): result is PromiseFulfilledResult<ReleaseInfo[]> => result.status === 'fulfilled'
  );
  if (fulfilled.length === 0) {
    const first = results.find((result) => result.status === 'rejected');
    throw first && first.status === 'rejected'
      ? first.reason
      : new Error('GitHub releases request failed');
  }
  return fulfilled
    .flatMap((result) => result.value)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

function stripMarkdownInline(text: string): string {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/(\*|_)(.*?)\1/g, '$2')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractChangelogHighlights(body: string): string[] {
  const lines = body.split(/\r?\n/);
  const highlights: string[] = [];
  let inChangelog = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const heading = /^#{2,6}\s+(.*)$/.exec(line);
    if (heading) {
      const title = heading[1].toLowerCase();
      inChangelog = /changelog|highlight|what'?s new/.test(title);
      continue;
    }
    if (!inChangelog) continue;
    const bullet = /^[-*+]\s+(.*)$/.exec(line);
    if (!bullet) continue;
    const text = stripMarkdownInline(bullet[1]);
    if (text) highlights.push(text);
  }

  if (highlights.length > 0) return highlights;

  for (const rawLine of lines) {
    const bullet = /^[-*+]\s+(.*)$/.exec(rawLine.trim());
    if (!bullet) continue;
    const text = stripMarkdownInline(bullet[1]);
    if (text) highlights.push(text);
  }
  return highlights;
}

export function extractSummary(body: string, title: string): string {
  const blocks = body
    .replace(/<[^>]+>/g, '')
    .split(/\r?\n\s*\r?\n/)
    .map((block) => block.trim())
    .filter(Boolean);

  for (const block of blocks) {
    if (/^#{1,6}\s/.test(block)) continue;
    if (/^!\[/.test(block)) continue;
    if (/^[-*+]\s/.test(block)) continue;
    const text = stripMarkdownInline(block);
    if (!text) continue;
    if (text.toLowerCase() === title.toLowerCase()) continue;
    return text;
  }
  return '';
}

export function isInstallerAsset(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith('.apk') ||
    lower.endsWith('.exe') ||
    lower.endsWith('.dmg') ||
    lower.endsWith('.appimage') ||
    lower.endsWith('.deb')
  );
}

export function derivePlatformScope(assets: ReleaseAsset[]): string {
  const names = assets.map((asset) => asset.name.toLowerCase());
  const scopes: string[] = [];

  if (names.some((name) => /^app-.*\.apk$/.test(name))) scopes.push('Android');
  if (names.some((name) => name.includes('wear') && name.endsWith('.apk'))) scopes.push('Wear OS');
  if (names.some((name) => name.startsWith('tv-') && name.endsWith('.apk'))) {
    scopes.push('Android TV');
  }
  if (names.some((name) => name.endsWith('.exe'))) scopes.push('Windows');
  if (names.some((name) => name.endsWith('.dmg'))) scopes.push('macOS');
  if (names.some((name) => name.endsWith('.appimage') || name.endsWith('.deb'))) {
    scopes.push('Linux');
  }

  return scopes.length > 0 ? scopes.join(' · ') : 'All Platforms';
}

export function formatReleaseDate(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function findAndroidApk(assets: ReleaseAsset[]): ReleaseAsset | undefined {
  return (
    assets.find((asset) => /^app-.*universal.*\.apk$/i.test(asset.name)) ||
    assets.find((asset) => /^app-.*\.apk$/i.test(asset.name))
  );
}

export function findWearApk(assets: ReleaseAsset[]): ReleaseAsset | undefined {
  return assets.find((asset) => /wear.*\.apk$/i.test(asset.name));
}

export function findTvApk(assets: ReleaseAsset[]): ReleaseAsset | undefined {
  return (
    assets.find((asset) => /^tv-.*universal.*\.apk$/i.test(asset.name)) ||
    assets.find((asset) => /^tv-.*\.apk$/i.test(asset.name) || /android-?tv.*\.apk$/i.test(asset.name))
  );
}

export function findWindowsInstaller(assets: ReleaseAsset[]): ReleaseAsset | undefined {
  return assets.find((asset) => /\.exe$/i.test(asset.name));
}

export function findMacInstaller(assets: ReleaseAsset[]): ReleaseAsset | undefined {
  return (
    assets.find((asset) => /arm64.*\.dmg$/i.test(asset.name)) ||
    assets.find((asset) => /\.dmg$/i.test(asset.name))
  );
}

export function findLinuxInstaller(assets: ReleaseAsset[]): ReleaseAsset | undefined {
  return (
    assets.find((asset) => /\.appimage$/i.test(asset.name)) ||
    assets.find((asset) => /\.deb$/i.test(asset.name))
  );
}

export function mapReleaseToNewsEntry(release: ReleaseInfo): NewsEntry {
  const installerAssets = release.assets.filter((asset) => isInstallerAsset(asset.name));
  const isRelease = installerAssets.length > 0;
  const title = release.name || `Chordly ${release.tag}`;
  const summary =
    extractSummary(release.body, title) ||
    `${title} — read the full release notes on GitHub.`;

  return {
    id: `release-${release.source}-${release.tag.replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase()}`,
    category: isRelease ? 'release' : 'announcement',
    categoryLabel: isRelease ? 'Release' : 'Announcement',
    dateLabel: formatReleaseDate(release.publishedAt),
    publishedAt: release.publishedAt || undefined,
    versionTag: isRelease ? release.tag : undefined,
    platformScope: derivePlatformScope(release.assets),
    title,
    summary,
    highlights: extractChangelogHighlights(release.body),
    url: release.htmlUrl || undefined,
  };
}

export function mapReleasesToNews(releases: ReleaseInfo[]): NewsEntry[] {
  return releases.map(mapReleaseToNewsEntry);
}

export function mergeNewsEntries(live: NewsEntry[], pinned: NewsEntry[]): NewsEntry[] {
  const seen = new Set<string>();
  const combined: NewsEntry[] = [];
  for (const entry of [...live, ...pinned]) {
    if (seen.has(entry.id)) continue;
    seen.add(entry.id);
    combined.push(entry);
  }

  return combined
    .map((entry, index) => ({ entry, index, time: Date.parse(entry.publishedAt ?? '') }))
    .sort((a, b) => {
      const aValid = Number.isFinite(a.time);
      const bValid = Number.isFinite(b.time);
      if (aValid && bValid && a.time !== b.time) return b.time - a.time;
      if (aValid !== bValid) return aValid ? -1 : 1;
      return a.index - b.index;
    })
    .map(({ entry }) => entry);
}

export function latestReleaseTag(releases: ReleaseInfo[]): string {
  return releases.length > 0 ? releases[0].tag : '';
}

export function sumDownloadCounts(releases: ReleaseInfo[]): number {
  return releases.reduce(
    (total, release) =>
      total + release.assets.reduce((sum, asset) => sum + asset.downloadCount, 0),
    0
  );
}
