import test from 'node:test';
import assert from 'node:assert/strict';
import {
  derivePlatformScope,
  extractChangelogHighlights,
  extractSummary,
  formatReleaseDate,
  latestReleaseTag,
  mapReleaseToNewsEntry,
  mapReleasesToNews,
  mergeNewsEntries,
  sumDownloadCounts,
  type ReleaseAsset,
  type ReleaseInfo,
} from './releases.ts';

const BODY = `## Release v9.9.9

First paragraph summary line.

## Changelog

- **Bold label**: did a thing.
- Plain bullet.
- Another \`code\` bullet.

## Install

- **Android**: install this (should be excluded).
`;

const ASSETS: ReleaseAsset[] = [
  { name: 'app-prod-universal-release.apk', size: 1, downloadCount: 0, downloadUrl: 'x' },
  { name: 'ChordlyWear-prod-release.apk', size: 1, downloadCount: 0, downloadUrl: 'x' },
  { name: 'tv-prod-universal-release.apk', size: 1, downloadCount: 0, downloadUrl: 'x' },
];

test('extractChangelogHighlights keeps changelog bullets only and strips markdown', () => {
  assert.deepEqual(extractChangelogHighlights(BODY), [
    'Bold label: did a thing.',
    'Plain bullet.',
    'Another code bullet.',
  ]);
});

test('extractSummary returns the first non-heading paragraph', () => {
  assert.equal(extractSummary(BODY, 'Chordly v9.9.9'), 'First paragraph summary line.');
});

test('derivePlatformScope detects platforms from asset names', () => {
  assert.equal(derivePlatformScope(ASSETS), 'Android · Wear OS · Android TV');
  assert.equal(derivePlatformScope([]), 'All Platforms');
});

test('mapReleaseToNewsEntry derives category, metadata, and platform scope', () => {
  const release: ReleaseInfo = {
    source: 'android',
    tag: 'v9.9.9',
    name: 'Chordly v9.9.9',
    body: BODY,
    publishedAt: '2026-11-25T09:57:17Z',
    htmlUrl: 'https://example.com/release',
    assets: ASSETS,
  };

  const entry = mapReleaseToNewsEntry(release);
  assert.equal(entry.category, 'release');
  assert.equal(entry.versionTag, 'v9.9.9');
  assert.equal(entry.platformScope, 'Android · Wear OS · Android TV');
  assert.equal(entry.dateLabel, 'November 25, 2026');
  assert.equal(entry.highlights.length, 3);
  assert.equal(entry.url, 'https://example.com/release');

  const announcement = mapReleaseToNewsEntry({ ...release, assets: [] });
  assert.equal(announcement.category, 'announcement');
  assert.equal(announcement.versionTag, undefined);
  assert.equal(announcement.platformScope, 'All Platforms');
});

test('latestReleaseTag and sumDownloadCounts aggregate releases', () => {
  const releases: ReleaseInfo[] = [
    {
      source: 'android',
      tag: 'v2',
      name: '2',
      body: '',
      publishedAt: '',
      htmlUrl: '',
      assets: [{ name: 'a.apk', size: 1, downloadCount: 3, downloadUrl: 'x' }],
    },
    {
      source: 'desktop',
      tag: 'v1',
      name: '1',
      body: '',
      publishedAt: '',
      htmlUrl: '',
      assets: [{ name: 'b.apk', size: 1, downloadCount: 4, downloadUrl: 'x' }],
    },
  ];

  assert.equal(latestReleaseTag(releases), 'v2');
  assert.equal(sumDownloadCounts(releases), 7);
  assert.equal(mapReleasesToNews(releases).length, 2);
});

test('desktop releases derive platforms and release category from installer assets', () => {
  const desktop: ReleaseInfo = {
    source: 'desktop',
    tag: 'v1.9.8',
    name: 'Chordly Desktop 1.9.8',
    body: `## Chordly Desktop 1.9.8

Desktop summary.

## Highlight

- Native tray player.
- Automix and crossfade.
`,
    publishedAt: '2026-12-27T08:45:48Z',
    htmlUrl: 'https://example.com/desktop',
    assets: [
      { name: 'Chordly-1.9.8-win-x64.exe', size: 1, downloadCount: 0, downloadUrl: 'x' },
      { name: 'Chordly-1.9.8-mac-arm64.dmg', size: 1, downloadCount: 0, downloadUrl: 'x' },
      { name: 'Chordly-1.9.8-linux-x86_64.AppImage', size: 1, downloadCount: 0, downloadUrl: 'x' },
      { name: 'Chordly-1.9.8-linux-amd64.deb', size: 1, downloadCount: 0, downloadUrl: 'x' },
    ],
  };

  const entry = mapReleaseToNewsEntry(desktop);
  assert.equal(entry.id, 'release-desktop-v1-9-8');
  assert.equal(entry.category, 'release');
  assert.equal(entry.platformScope, 'Windows · macOS · Linux');
  assert.equal(entry.summary, 'Desktop summary.');
  assert.deepEqual(entry.highlights, ['Native tray player.', 'Automix and crossfade.']);
  assert.equal(entry.publishedAt, '2026-12-27T08:45:48Z');
});

test('mergeNewsEntries keeps pinned announcements, dedupes ids, and sorts newest first', () => {
  const live = mapReleasesToNews([
    {
      source: 'android',
      tag: 'v1.9.5',
      name: 'Chordly v1.9.5',
      body: 'Android summary.',
      publishedAt: '2026-11-25T09:57:17Z',
      htmlUrl: '',
      assets: [{ name: 'app-prod-universal-release.apk', size: 1, downloadCount: 0, downloadUrl: 'x' }],
    },
    {
      source: 'desktop',
      tag: 'v1.9.8',
      name: 'Chordly Desktop 1.9.8',
      body: 'Desktop summary.',
      publishedAt: '2026-12-27T08:45:48Z',
      htmlUrl: '',
      assets: [{ name: 'Chordly-1.9.8-win-x64.exe', size: 1, downloadCount: 0, downloadUrl: 'x' }],
    },
  ]);
  const pinned = [
    {
      id: 'announcement-launch',
      category: 'announcement' as const,
      categoryLabel: 'Announcement',
      dateLabel: 'December 27, 2026',
      publishedAt: '2026-12-27T09:00:00Z',
      platformScope: 'Windows · macOS · Linux',
      title: 'Desktop launch',
      summary: '',
      highlights: [],
    },
  ];

  const merged = mergeNewsEntries(live, pinned);
  assert.deepEqual(merged.map((entry) => entry.id), [
    'announcement-launch',
    'release-desktop-v1-9-8',
    'release-android-v1-9-5',
  ]);
  assert.equal(mergeNewsEntries(live, [...pinned, ...pinned]).length, 3);
});

test('formatReleaseDate formats ISO dates in UTC and tolerates invalid input', () => {
  assert.equal(formatReleaseDate('2026-11-25T09:57:17Z'), 'November 25, 2026');
  assert.equal(formatReleaseDate(''), '');
  assert.equal(formatReleaseDate('not-a-date'), '');
});
