import { APP_VERSION } from './releases.js';

const UPDATE_CACHE_KEY = 'chiikawa-update-check-v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // Check silently at most once per 24 hours
export const RELEASES_PAGE_URL = 'https://github.com/luckymlb/chiikawa-pet/releases/latest';
const RELEASES_API_URL = 'https://api.github.com/repos/luckymlb/chiikawa-pet/releases/latest';

export function compareSemver(a, b) {
  const pa = String(a || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0.0.0').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

export function getCachedUpdateInfo() {
  try {
    const saved = JSON.parse(localStorage.getItem(UPDATE_CACHE_KEY) || 'null');
    if (!saved || !saved.latestVersion) return null;
    const hasUpdate = compareSemver(saved.latestVersion, APP_VERSION) > 0;
    return {
      hasUpdate,
      latestVersion: saved.latestVersion,
      releaseUrl: saved.releaseUrl || RELEASES_PAGE_URL,
      checkedAt: Number(saved.checkedAt) || 0,
    };
  } catch {
    return null;
  }
}

/**
 * Checks GitHub Releases API for a newer version.
 * Uses 24h cache when `force` is false so startup stays whisper-quiet & offline-safe.
 */
export async function checkForAppUpdate(force = false) {
  const cached = getCachedUpdateInfo();
  if (!force && cached && Date.now() - cached.checkedAt < CACHE_TTL_MS) {
    return { ...cached, fromCache: true };
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const resp = await fetch(RELEASES_API_URL, {
      headers: { Accept: 'application/vnd.github+json' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return { hasUpdate: false, latestVersion: APP_VERSION, releaseUrl: RELEASES_PAGE_URL, error: true };
    }
    const json = await resp.json();
    const latestVersion = String(json.tag_name || '').replace(/^v/i, '') || APP_VERSION;
    const releaseUrl =
      typeof json.html_url === 'string' && json.html_url.startsWith('https://github.com/luckymlb/chiikawa-pet')
        ? json.html_url
        : RELEASES_PAGE_URL;
    const result = {
      hasUpdate: compareSemver(latestVersion, APP_VERSION) > 0,
      latestVersion,
      releaseUrl,
      checkedAt: Date.now(),
    };
    try {
      localStorage.setItem(UPDATE_CACHE_KEY, JSON.stringify(result));
    } catch {
      // ignore
    }
    return result;
  } catch {
    return {
      hasUpdate: cached ? cached.hasUpdate : false,
      latestVersion: cached ? cached.latestVersion : APP_VERSION,
      releaseUrl: cached ? cached.releaseUrl : RELEASES_PAGE_URL,
      error: true,
    };
  }
}
