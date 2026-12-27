import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Monitor,
  Smartphone,
  Terminal,
  Tv,
  Watch,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AUDIO_EASE, PILL_SPRING, ScrollReveal, StaggerGroup, StaggerItem } from './MotionPrimitives';
import {
  fetchReleases,
  findAndroidApk,
  findLinuxInstaller,
  findMacInstaller,
  findTvApk,
  findWearApk,
  findWindowsInstaller,
  formatMegabytes,
} from '../utils/releases';

interface AssetMeta {
  sizeLabel: string;
  url: string;
}

interface ReleaseInstallMeta {
  version: string;
  android: AssetMeta;
  wear: AssetMeta;
  tv: AssetMeta;
}

interface DesktopInstallMeta {
  version: string;
  windows: AssetMeta;
  mac: AssetMeta;
  linux: AssetMeta;
}

type DesktopOs = 'windows' | 'macos' | 'linux';

const DESKTOP_OS_TABS: { id: DesktopOs; label: string }[] = [
  { id: 'windows', label: 'Windows' },
  { id: 'macos', label: 'macOS' },
  { id: 'linux', label: 'Linux' },
];

const DESKTOP_RELEASES_URL = 'https://github.com/Callmerev95/Chordly-Desktop/releases/latest';

const DEFAULT_DESKTOP_META: DesktopInstallMeta = {
  version: 'v1.9.8',
  windows: { sizeLabel: '', url: DESKTOP_RELEASES_URL },
  mac: { sizeLabel: '', url: DESKTOP_RELEASES_URL },
  linux: { sizeLabel: '', url: DESKTOP_RELEASES_URL },
};

const DEFAULT_RELEASE_META: ReleaseInstallMeta = {
  version: 'v1.9.5',
  android: {
    sizeLabel: '164.5 MB',
    url: 'https://github.com/Callmerev95/Chordly-release/releases/download/v1.9.5/app-prod-universal-release.apk',
  },
  wear: {
    sizeLabel: '4.5 MB',
    url: 'https://github.com/Callmerev95/Chordly-release/releases/download/v1.9.5/ChordlyWear-prod-release.apk',
  },
  tv: {
    sizeLabel: '148.9 MB',
    url: 'https://github.com/Callmerev95/Chordly-release/releases/download/v1.9.5/tv-prod-universal-release.apk',
  },
};

export const InstallSection: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();
  const [releaseMeta, setReleaseMeta] = useState<ReleaseInstallMeta>(DEFAULT_RELEASE_META);
  const [desktopMeta, setDesktopMeta] = useState<DesktopInstallMeta>(DEFAULT_DESKTOP_META);
  const [activeDesktopOs, setActiveDesktopOs] = useState<DesktopOs>('windows');
  const [copiedCmdKey, setCopiedCmdKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCommand = async (key: string, command: string) => {
    try {
      if (!navigator.clipboard?.writeText) return;
      await navigator.clipboard.writeText(command);
      setCopiedCmdKey(key);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedCmdKey(null);
      }, 1800);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  const desktopVersionNumber = desktopMeta.version.replace(/^v/i, '') || '1.9.8';
  const macGatekeeperCmd = 'xattr -cr /Applications/Chordly.app';
  const linuxAppImageCmd = `chmod +x Chordly-${desktopVersionNumber}-linux-x86_64.AppImage\n./Chordly-${desktopVersionNumber}-linux-x86_64.AppImage`;
  const linuxDebCmd = `sudo apt install ./Chordly-${desktopVersionNumber}-linux-amd64.deb`;

  const renderCommandBlock = (key: string, command: string, ariaLabel: string) => {
    const isCopied = copiedCmdKey === key;
    return (
      <div className="mt-2.5 flex items-start justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-[#ff2d55] shrink-0 mt-0.5" />
          <pre className="font-mono text-[12px] leading-[1.6] text-white/85 whitespace-pre-wrap break-all">
            <code>{command}</code>
          </pre>
        </div>
        <button
          type="button"
          onClick={() => void handleCopyCommand(key, command)}
          aria-label={ariaLabel}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-white/70 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0 min-h-[28px]"
        >
          {isCopied ? (
            <>
              <Check className="w-3 h-3 text-[#3ddc84] shrink-0" />
              <span className="text-[#3ddc84]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3 shrink-0" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
    );
  };

  const renderStepBadge = (num: number) => (
    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
      {num}
    </span>
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchReleases('android', controller.signal)
      .then((releases) => {
        if (!active || releases.length === 0) return;
        const latest = releases[0];
        const androidAsset = findAndroidApk(latest.assets);
        const wearAsset = findWearApk(latest.assets);
        const tvAsset = findTvApk(latest.assets);

        setReleaseMeta((prev) => ({
          version: latest.tag,
          android: androidAsset
            ? { sizeLabel: formatMegabytes(androidAsset.size), url: androidAsset.downloadUrl }
            : prev.android,
          wear: wearAsset
            ? { sizeLabel: formatMegabytes(wearAsset.size), url: wearAsset.downloadUrl }
            : prev.wear,
          tv: tvAsset
            ? { sizeLabel: formatMegabytes(tvAsset.size), url: tvAsset.downloadUrl }
            : prev.tv,
        }));
      })
      .catch(() => {
        // Retain fallback metadata if offline or rate-limited
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchReleases('desktop', controller.signal)
      .then((releases) => {
        if (!active || releases.length === 0) return;
        const latest = releases[0];
        const windowsAsset = findWindowsInstaller(latest.assets);
        const macAsset = findMacInstaller(latest.assets);
        const linuxAsset = findLinuxInstaller(latest.assets);

        setDesktopMeta((prev) => ({
          version: latest.tag,
          windows: windowsAsset
            ? { sizeLabel: formatMegabytes(windowsAsset.size), url: windowsAsset.downloadUrl }
            : prev.windows,
          mac: macAsset
            ? { sizeLabel: formatMegabytes(macAsset.size), url: macAsset.downloadUrl }
            : prev.mac,
          linux: linuxAsset
            ? { sizeLabel: formatMegabytes(linuxAsset.size), url: linuxAsset.downloadUrl }
            : prev.linux,
        }));
      })
      .catch(() => {
        // Retain fallback metadata if offline or rate-limited
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <section id="install" className="scroll-mt-20 py-20 sm:py-24 bg-[#070708] border-b border-white/[0.08]">
      <div className="max-w-7xl mx-auto px-[4vw] sm:px-6 lg:px-8">
        {/* Section Header */}
        <ScrollReveal className="max-w-2xl mb-12 sm:mb-14 space-y-4">
          <span className="block font-mono text-[11px] uppercase tracking-[0.2em] text-[#ff2d55]">
            Installation · Zero Trackers
          </span>
          <h2 className="font-serif font-normal text-[36px] sm:text-[48px] text-white tracking-[-0.03em] leading-[1.05] text-balance">
            Get <span className="italic">Chordly.</span>
          </h2>
          <p className="text-[17px] leading-[1.6] text-white/55">
            Choose your platform and start listening in under two minutes.
          </p>
        </ScrollReveal>

        {/* 4 Cards Grid */}
        <StaggerGroup stagger={0.11} amount={0.05} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-stretch">
          {/* Card 1: Android (Recommended) */}
          <StaggerItem y={24} scale={0.97} className="flex">
            <div className="w-full p-7 rounded-[28px] v29-glass-frame flex flex-col justify-between">
              <div className="relative z-10 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#ff2d55]">
                    <Smartphone className="w-4 h-4" />
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white text-[#070708] font-mono text-[10px] uppercase tracking-wider font-semibold">
                    Recommended
                  </span>
                </div>

                <div>
                  <h3 className="font-serif italic text-[26px] text-white">Android APK</h3>
                  <p className="font-mono text-[11px] text-white/45 mt-1 tabular-nums">
                    {releaseMeta.version} · {releaseMeta.android.sizeLabel} · Android 8.0+
                  </p>
                </div>

                <StaggerGroup stagger={0.085} delay={0.1} amount={0.05} className="space-y-3 pt-1">
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      1
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Download the universal APK from GitHub Releases
                    </p>
                  </StaggerItem>
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      2
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Open the downloaded file and allow &apos;Install unknown apps&apos; if prompted
                    </p>
                  </StaggerItem>
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      3
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Launch Chordly and sign in to YouTube Music
                    </p>
                  </StaggerItem>
                </StaggerGroup>
              </div>

              <div className="relative z-10 pt-8 space-y-3">
                <a
                  href={releaseMeta.android.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary w-full py-2.5 px-4 flex items-center justify-center gap-2 group"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download APK</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </a>

                <div className="text-center">
                  <a
                    href="https://github.com/Callmerev95/Chordly-release/releases"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[11px] uppercase tracking-wider text-[#ff2d55] hover:underline underline-offset-4"
                  >
                    All Releases
                  </a>
                </div>
              </div>
            </div>
          </StaggerItem>

          {/* Card 2: Wear OS */}
          <StaggerItem y={24} scale={0.97} className="flex">
            <div className="w-full p-7 rounded-[28px] v29-glass-card flex flex-col justify-between">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#ff2d55]">
                    <Watch className="w-4 h-4" />
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 font-mono text-[10px] uppercase tracking-wider text-white/60">
                    Companion
                  </span>
                </div>

                <div>
                  <h3 className="font-serif italic text-[26px] text-white">Wear OS Companion</h3>
                  <p className="font-mono text-[11px] text-white/45 mt-1 tabular-nums">
                    {releaseMeta.version} · {releaseMeta.wear.sizeLabel} · Wear OS 3+
                  </p>
                </div>

                <StaggerGroup stagger={0.085} delay={0.14} amount={0.05} className="space-y-3 pt-1">
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      1
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Install Chordly on your Android phone first
                    </p>
                  </StaggerItem>
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      2
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Download the Wear OS APK from GitHub Releases
                    </p>
                  </StaggerItem>
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      3
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Sideload via ADB or your favorite watch tool (e.g. Bugjaeger)
                    </p>
                  </StaggerItem>
                </StaggerGroup>
              </div>

              <div className="pt-8 space-y-3">
                <a
                  href={releaseMeta.wear.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary w-full py-2.5 px-4 flex items-center justify-center gap-2 group"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download Wear APK</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </a>

                <p className="text-center font-mono text-[11px] text-white/40">
                  Pair with phone app via ADB or Bluetooth
                </p>
              </div>
            </div>
          </StaggerItem>

          {/* Card 3: Android TV */}
          <StaggerItem y={24} scale={0.97} className="flex">
            <div
              id="install-tv"
              className="scroll-mt-24 w-full p-7 rounded-[28px] v29-glass-card flex flex-col justify-between"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#ff2d55]">
                    <Tv className="w-4 h-4" />
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 font-mono text-[10px] uppercase tracking-wider text-white/60">
                    Living Room
                  </span>
                </div>

                <div>
                  <h3 className="font-serif italic text-[26px] text-white">Android TV</h3>
                  <p className="font-mono text-[11px] text-white/45 mt-1 tabular-nums">
                    {releaseMeta.version} · {releaseMeta.tv.sizeLabel} · Android TV 8.0+
                  </p>
                </div>

                <StaggerGroup stagger={0.085} delay={0.18} amount={0.05} className="space-y-3 pt-1">
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      1
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Download the Android TV APK from GitHub Releases
                    </p>
                  </StaggerItem>
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      2
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Install via Downloader, USB drive, or ADB on your TV
                    </p>
                  </StaggerItem>
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      3
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Sign in with YouTube Music for couch playback &amp; full-screen lyrics
                    </p>
                  </StaggerItem>
                </StaggerGroup>
              </div>

              <div className="pt-8 space-y-3">
                <a
                  href={releaseMeta.tv.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary w-full py-2.5 px-4 flex items-center justify-center gap-2 group"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download TV APK</span>
                  <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </a>

                <p className="text-center font-mono text-[11px] text-white/40">
                  Optimized for TV remotes &amp; 10-foot screens
                </p>
              </div>
            </div>
          </StaggerItem>

          {/* Card 4: Web Player */}
          <StaggerItem y={24} scale={0.97} className="flex">
            <div className="w-full p-7 rounded-[28px] v29-glass-card flex flex-col justify-between">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#ff2d55]">
                    <Globe className="w-4 h-4" />
                  </div>
                  <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 font-mono text-[10px] uppercase tracking-wider text-white/60">
                    Browser
                  </span>
                </div>

                <div>
                  <h3 className="font-serif italic text-[26px] text-white">Web Player</h3>
                  <p className="font-mono text-[11px] text-white/45 mt-1">
                    Chrome · Edge · Brave · Firefox
                  </p>
                </div>

                <StaggerGroup stagger={0.085} delay={0.22} amount={0.05} className="space-y-3 pt-1">
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      1
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Install the Chordly browser extension from Chrome Web Store or Firefox Add-ons
                    </p>
                  </StaggerItem>
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      2
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Navigate to web-player.chordly.my.id
                    </p>
                  </StaggerItem>
                  <StaggerItem y={10} className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/[0.06] border border-white/10 font-mono text-[11px] text-white flex items-center justify-center flex-shrink-0 mt-0.5 tabular-nums">
                      3
                    </span>
                    <p className="text-[14px] text-white/65 leading-[1.5]">
                      Sign in with your YouTube Music account and start streaming
                    </p>
                  </StaggerItem>
                </StaggerGroup>
              </div>

              <div className="pt-8 space-y-3">
                <a
                  href="https://web-player.chordly.my.id"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary w-full py-2.5 text-center"
                >
                  <span>Launch Web Player</span>
                  <ExternalLink className="w-4 h-4" />
                </a>

                <p className="text-center font-mono text-[11px] text-white/40">
                  Requires Chordly browser extension bridge
                </p>
              </div>
            </div>
          </StaggerItem>
        </StaggerGroup>

        {/* Desktop Card */}
        <StaggerGroup className="mt-5">
          <StaggerItem>
            <div
              id="install-desktop"
              className="scroll-mt-24 w-full p-7 rounded-[28px] v29-glass-card flex flex-col gap-6"
            >
              {/* Header + 3 Primary Download Buttons */}
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-white/[0.06] border border-white/10 flex items-center justify-center text-[#ff2d55]">
                      <Monitor className="w-4 h-4" />
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white text-[#070708] font-mono text-[10px] uppercase tracking-wider font-semibold">
                      New
                    </span>
                  </div>
                  <div>
                    <h3 className="font-serif italic text-[26px] text-white">Chordly Desktop</h3>
                    <p className="font-mono text-[11px] text-white/45 mt-1 tabular-nums">
                      {desktopMeta.version} · Windows · macOS · Linux
                    </p>
                  </div>
                  <p className="max-w-[560px] text-[14px] text-white/60 leading-[1.6]">
                    Native Electron app with synced lyrics, Automix, Bit-Perfect output on Windows, offline downloads, Listen Together, and system tray / media key controls.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3 shrink-0">
                  <a
                    href={desktopMeta.windows.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary py-2.5 px-4 flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Windows</span>
                  </a>
                  <a
                    href={desktopMeta.mac.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary py-2.5 px-4 flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>macOS</span>
                  </a>
                  <a
                    href={desktopMeta.linux.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-secondary py-2.5 px-4 flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span>Linux</span>
                  </a>
                </div>
              </div>

              {/* Divider + Interactive OS Step-by-Step Guide */}
              <div className="border-t border-white/[0.08] pt-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">
                    Step-by-step installation
                  </p>

                  <div
                    role="tablist"
                    aria-label="Desktop installation instructions by operating system"
                    className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-white/[0.03] border border-white/[0.12] w-fit"
                  >
                    {DESKTOP_OS_TABS.map((tab) => {
                      const isActive = activeDesktopOs === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          id={`desktop-os-tab-${tab.id}`}
                          aria-selected={isActive}
                          aria-controls={`desktop-os-panel-${tab.id}`}
                          onClick={() => setActiveDesktopOs(tab.id)}
                          className={`relative px-4 py-1.5 rounded-full font-mono text-[11px] uppercase tracking-[0.08em] transition-colors whitespace-nowrap min-h-[36px] ${
                            isActive
                              ? 'text-[#070708] font-semibold'
                              : 'text-white/55 hover:text-white font-normal'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="desktop-os-indicator"
                              transition={prefersReducedMotion ? { duration: 0 } : PILL_SPRING}
                              className="absolute inset-0 rounded-full bg-white"
                            />
                          )}
                          <span className="relative z-10">{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={activeDesktopOs}
                    role="tabpanel"
                    id={`desktop-os-panel-${activeDesktopOs}`}
                    aria-labelledby={`desktop-os-tab-${activeDesktopOs}`}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.2, ease: AUDIO_EASE }
                    }
                  >
                    {activeDesktopOs === 'windows' && (
                      <div className="space-y-4">
                        <ol className="space-y-3">
                          <li className="flex items-start gap-3">
                            {renderStepBadge(1)}
                            <p className="text-[14px] text-white/65 leading-[1.55]">
                              Download{' '}
                              <code className="font-mono text-[12px] text-white/90 bg-white/[0.05] px-1.5 py-0.5 rounded">
                                Chordly-{desktopVersionNumber}-win-x64.exe
                              </code>{' '}
                              using the Windows button above or from GitHub Releases.
                            </p>
                          </li>
                          <li className="flex items-start gap-3">
                            {renderStepBadge(2)}
                            <p className="text-[14px] text-white/65 leading-[1.55]">
                              Run the installer and follow the NSIS setup steps.
                            </p>
                          </li>
                          <li className="flex items-start gap-3">
                            {renderStepBadge(3)}
                            <p className="text-[14px] text-white/65 leading-[1.55]">
                              Open <strong className="text-white font-medium">Chordly</strong> from the Start menu or desktop shortcut.
                            </p>
                          </li>
                          <li className="flex items-start gap-3">
                            {renderStepBadge(4)}
                            <p className="text-[14px] text-white/65 leading-[1.55]">
                              If Windows SmartScreen appears on an unsigned build, choose{' '}
                              <strong className="text-white font-medium">More info</strong>, then{' '}
                              <strong className="text-white font-medium">Run anyway</strong>.
                            </p>
                          </li>
                          <li className="flex items-start gap-3">
                            {renderStepBadge(5)}
                            <p className="text-[14px] text-white/65 leading-[1.55]">
                              Sign in with your Google account to load your YouTube Music library.
                            </p>
                          </li>
                        </ol>

                        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] flex items-start gap-3">
                          <AlertCircle className="w-4 h-4 text-[#ff2d55] flex-shrink-0 mt-0.5" />
                          <p className="text-[13px] text-white/55 leading-[1.55]">
                            <strong className="text-white font-semibold">Security note: </strong>
                            Release builds are unsigned unless signing secrets are configured. Every installer includes{' '}
                            <code className="font-mono text-[12px] text-white/80">SHA256SUMS</code> and GitHub build provenance attestations.
                          </p>
                        </div>
                      </div>
                    )}

                    {activeDesktopOs === 'macos' && (
                      <div className="space-y-4">
                        <ol className="space-y-3">
                          <li className="flex items-start gap-3">
                            {renderStepBadge(1)}
                            <p className="text-[14px] text-white/65 leading-[1.55]">
                              Download{' '}
                              <code className="font-mono text-[12px] text-white/90 bg-white/[0.05] px-1.5 py-0.5 rounded">
                                Chordly-{desktopVersionNumber}-mac-arm64.dmg
                              </code>{' '}
                              for Apple silicon or{' '}
                              <code className="font-mono text-[12px] text-white/90 bg-white/[0.05] px-1.5 py-0.5 rounded">
                                Chordly-{desktopVersionNumber}-mac-x64.dmg
                              </code>{' '}
                              for Intel.
                            </p>
                          </li>
                          <li className="flex items-start gap-3">
                            {renderStepBadge(2)}
                            <p className="text-[14px] text-white/65 leading-[1.55]">
                              Open the DMG, then drag <strong className="text-white font-medium">Chordly</strong> to{' '}
                              <strong className="text-white font-medium">Applications</strong>.
                            </p>
                          </li>
                          <li className="flex items-start gap-3">
                            {renderStepBadge(3)}
                            <p className="text-[14px] text-white/65 leading-[1.55]">
                              Open <strong className="text-white font-medium">Chordly</strong> from Applications.
                            </p>
                          </li>
                          <li className="flex items-start gap-3">
                            {renderStepBadge(4)}
                            <div className="flex-1 min-w-0">
                              <p className="text-[14px] text-white/65 leading-[1.55]">
                                If Gatekeeper blocks an ad-hoc/unsigned build, right-click the app and choose{' '}
                                <strong className="text-white font-medium">Open</strong>, or run:
                              </p>
                              {renderCommandBlock(
                                'mac-xattr',
                                macGatekeeperCmd,
                                'Copy macOS Gatekeeper terminal command',
                              )}
                            </div>
                          </li>
                          <li className="flex items-start gap-3">
                            {renderStepBadge(5)}
                            <p className="text-[14px] text-white/65 leading-[1.55]">
                              Sign in with your Google account to load your YouTube Music library.
                            </p>
                          </li>
                        </ol>

                        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] flex items-start gap-3">
                          <AlertCircle className="w-4 h-4 text-[#ff2d55] flex-shrink-0 mt-0.5" />
                          <p className="text-[13px] text-white/55 leading-[1.55]">
                            <strong className="text-white font-semibold">Gatekeeper note: </strong>
                            Verify authenticity with{' '}
                            <code className="font-mono text-[12px] text-white/80">
                              shasum -a 256 -c SHA256SUMS --ignore-missing
                            </code>{' '}
                            or GitHub CLI attestation checks from the release page.
                          </p>
                        </div>
                      </div>
                    )}

                    {activeDesktopOs === 'linux' && (
                      <div className="space-y-4">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                          {/* AppImage column */}
                          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.015] p-5 space-y-3.5">
                            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/80">
                              AppImage (Universal x64)
                            </p>
                            <ol className="space-y-3">
                              <li className="flex items-start gap-3">
                                {renderStepBadge(1)}
                                <p className="text-[14px] text-white/65 leading-[1.55]">
                                  Download{' '}
                                  <code className="font-mono text-[12px] text-white/90 bg-white/[0.05] px-1.5 py-0.5 rounded break-all">
                                    Chordly-{desktopVersionNumber}-linux-x86_64.AppImage
                                  </code>
                                  .
                                </p>
                              </li>
                              <li className="flex items-start gap-3">
                                {renderStepBadge(2)}
                                <div className="flex-1 min-w-0">
                                  <p className="text-[14px] text-white/65 leading-[1.55]">
                                    Make it executable and run it:
                                  </p>
                                  {renderCommandBlock(
                                    'linux-appimage',
                                    linuxAppImageCmd,
                                    'Copy Linux AppImage terminal commands',
                                  )}
                                </div>
                              </li>
                            </ol>
                          </div>

                          {/* .deb column */}
                          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.015] p-5 space-y-3.5">
                            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/80">
                              Debian / Ubuntu (.deb)
                            </p>
                            <ol className="space-y-3">
                              <li className="flex items-start gap-3">
                                {renderStepBadge(1)}
                                <p className="text-[14px] text-white/65 leading-[1.55]">
                                  Download{' '}
                                  <code className="font-mono text-[12px] text-white/90 bg-white/[0.05] px-1.5 py-0.5 rounded break-all">
                                    Chordly-{desktopVersionNumber}-linux-amd64.deb
                                  </code>
                                  .
                                </p>
                              </li>
                              <li className="flex items-start gap-3">
                                {renderStepBadge(2)}
                                <div className="flex-1 min-w-0">
                                  <p className="text-[14px] text-white/65 leading-[1.55]">
                                    Install it with apt:
                                  </p>
                                  {renderCommandBlock(
                                    'linux-deb',
                                    linuxDebCmd,
                                    'Copy Debian/Ubuntu install command',
                                  )}
                                </div>
                              </li>
                              <li className="flex items-start gap-3">
                                {renderStepBadge(3)}
                                <p className="text-[14px] text-white/65 leading-[1.55]">
                                  Open <strong className="text-white font-medium">Chordly</strong> from your application launcher and sign in with Google.
                                </p>
                              </li>
                            </ol>
                          </div>
                        </div>

                        <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/[0.08] flex items-start gap-3">
                          <AlertCircle className="w-4 h-4 text-[#ff2d55] flex-shrink-0 mt-0.5" />
                          <p className="text-[13px] text-white/55 leading-[1.55]">
                            <strong className="text-white font-semibold">AppImage compatibility: </strong>
                            On distributions that restrict unprivileged user namespaces, the AppImage may refuse to start. Use the{' '}
                            <code className="font-mono text-[12px] text-white/80">.deb</code> package instead, or run the AppImage with{' '}
                            <code className="font-mono text-[12px] text-white/80">--no-sandbox</code>.
                          </p>
                        </div>
                      </div>
                    )}
                  </motion.div>
                </AnimatePresence>

                {/* Card Footnote */}
                <div className="border-t border-white/[0.08] pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <p className="font-mono text-[11px] text-white/40 leading-[1.5]">
                    64-bit OS · Optional analysis models download automatically on first use (SHA-256 verified)
                  </p>
                  <a
                    href={DESKTOP_RELEASES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-[11px] uppercase tracking-wider text-[#ff2d55] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
                  >
                    All Desktop Releases
                  </a>
                </div>
              </div>
            </div>
          </StaggerItem>
        </StaggerGroup>
      </div>
    </section>
  );
};
