/**
 * Central Version Management & Upgrade "What's New" Tour Registry.
 * - Single source of truth for APP_VERSION (synced with package.json & tauri.conf.json).
 * - Distinguishes Brand-New Install (runs full 5-step onboarding) vs Version Upgrade
 *   (runs interactive What's New upgrade tour without re-forcing basic onboarding!).
 */

export const APP_VERSION = '1.1.1';
const LAST_SEEN_VERSION_KEY = 'chiikawa-last-seen-version';

// Legacy storage keys from v1.0.0 to detect existing users upgrading for the first time
const LEGACY_KEYS = [
  'chiikawa-onboarding-v1',
  'chiikawa-onboarding-v2',
  'chiikawa-classic-pet-v2',
  'chiikawa-companion-diary-v1',
];

export const RELEASES = [
  {
    version: '1.1.1',
    previousVersion: '1.1.0',
    badge: 'v1.1.1 轻量优化',
    silentPatchFrom: ['1.1.0'],
    pages: [
      {
        title: '🪶 零泄漏渲染 · 更轻更顺滑',
        items: [
          {
            icon: '🫧',
            name: '修复 macOS 挂机内存增长',
            desc: '本体改由 DOM+CSS 原生合成，特效画布用完即释放',
          },
          {
            icon: '⚡',
            name: '静置近乎 0% CPU · 呼吸更柔和',
            desc: '取消静置定时轮询，按事件唤醒且原生满帧呼吸',
          },
        ],
        actions: [
          { label: '🍜 试试郎拉面', type: 'whatsnew-try-ramen' },
          { label: '📣 喊小伙伴', type: 'whatsnew-try-cameo' },
        ],
      },
    ],
  },
  {
    version: '1.1.0',
    previousVersion: '1.0.0',
    badge: 'v1.1.0 全新升级',
    pages: [
      {
        title: '① 专属零食 & 好友串门',
        items: [
          {
            icon: '🍜',
            name: '4 套零食专属原画',
            desc: '姜饼人 / 热牛奶 / 郎拉面各有专属立绘',
          },
          {
            icon: '📣',
            name: '小八 & 乌萨奇来串门',
            desc: '举相机合照、蹦跳送布丁，随时可喊来玩',
          },
        ],
        actions: [
          { label: '🍜 喂郎拉面', type: 'whatsnew-try-ramen' },
          { label: '📣 喊小伙伴', type: 'whatsnew-try-cameo' },
        ],
      },
      {
        title: '② 贴身副窗 · 不再遮挡吉伊',
        items: [
          {
            icon: '🎲',
            name: '吉伊帮我做决定',
            desc: '午饭/下午茶/买不买，吉伊在旁举棒拍板',
          },
          {
            icon: '📝',
            name: '今日 3 件小事 & 徽章进度',
            desc: '小本本新增每日小目标，徽章可看解锁进度',
          },
        ],
        actions: [
          { label: '🎲 试试帮我选', type: 'whatsnew-open-decide' },
          { label: '📝 去写小事', type: 'whatsnew-open-todos' },
        ],
      },
      {
        title: '③ 白噪音 · 四叶草 · 更顺手',
        items: [
          {
            icon: '🎧',
            name: '专注轻白噪音 & 实时倒计时',
            desc: '细雨/壁炉纯离线伴侣，喝水下班一眼看剩多久',
          },
          {
            icon: '🍀',
            name: '稀有四叶草 · 18支签 · 一键切大小',
            desc: '拔草偶遇闪光四叶草，⚙️ 里可一键切大中小',
          },
        ],
        actions: [
          { label: '🌧️ 试听细雨声', type: 'whatsnew-try-rain' },
          { label: '🎁 抽一支新签', type: 'whatsnew-open-fortune' },
        ],
      },
    ],
  },
];

export function getLatestRelease() {
  return RELEASES[0];
}

export function getLastSeenVersion() {
  try {
    return localStorage.getItem(LAST_SEEN_VERSION_KEY) || '';
  } catch {
    return '';
  }
}

export function markCurrentVersionSeen() {
  try {
    localStorage.setItem(LAST_SEEN_VERSION_KEY, APP_VERSION);
  } catch {
    // ignore
  }
}

function hasAnyLegacyData() {
  try {
    return LEGACY_KEYS.some((k) => Boolean(localStorage.getItem(k)));
  } catch {
    return false;
  }
}

/**
 * Determines what startup experience to show:
 * - 'onboarding': brand-new user (never used v1.0.0) -> run full 5-step interactive onboarding
 * - 'upgrade-silent': patch release (e.g. v1.1.0 -> v1.1.1) -> zero intrusive popup, just a tiny speech toast!
 * - 'upgrade': returning user upgrading across feature releases (e.g. v1.0.0 -> v1.1.x) -> show What's New tour
 * - 'none': already seen APP_VERSION -> stay completely quiet!
 */
export function detectStartupExperience() {
  const seen = getLastSeenVersion();
  if (seen === APP_VERSION) {
    return { kind: 'none', fromVersion: seen };
  }
  const latest = getLatestRelease();
  if (seen) {
    if (Array.isArray(latest.silentPatchFrom) && latest.silentPatchFrom.includes(seen)) {
      return { kind: 'upgrade-silent', fromVersion: seen };
    }
    return { kind: 'upgrade', fromVersion: seen };
  }
  if (hasAnyLegacyData()) {
    return { kind: 'upgrade', fromVersion: '1.0.0' };
  }
  return { kind: 'onboarding', fromVersion: null };
}
