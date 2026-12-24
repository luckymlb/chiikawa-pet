/**
 * Central Version Management & Upgrade "What's New" Tour Registry.
 * - Single source of truth for APP_VERSION (synced with package.json & tauri.conf.json).
 * - Distinguishes Brand-New Install (runs full 5-step onboarding) vs Version Upgrade
 *   (runs interactive What's New upgrade tour without re-forcing basic onboarding!).
 */

export const APP_VERSION = '1.4.0';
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
    version: '1.4.0',
    previousVersion: '1.3.0',
    badge: 'v1.4.0 🎄 圣诞特辑纯净版',
    pages: [
      {
        title: '① 🎄 4 键纯净圣诞 & 双漫步雪景',
        items: [
          {
            icon: '🔔',
            name: '4 键纯净圣诞栏（🔔🍪🎁⭐）',
            desc: '开启即清空日常杂项，面板与右键菜单一眼清爽，全动作稳戴水彩圣诞帽！',
          },
          {
            icon: '❄️',
            name: '雪地派对 & 🔮 摇雪水晶球',
            desc: '点圣诞树亮星奏八音盒、点可可冒爱心；拖/摇雪球下星雪，双击头顶有彩蛋！',
          },
        ],
        actions: [
          { label: '🎄 开启圣诞特辑', type: 'whatsnew-try-xmas' },
          { label: '🔮 试试水晶球', type: 'whatsnew-try-xmas-style' },
        ],
      },
      {
        title: '② 🎀 圣诞工位 & 🌲 全屏花环',
        items: [
          {
            icon: '🎀',
            name: '松枝蝴蝶结工位 & 三只换班',
            desc: '冬青莓果红键盘 + 拐杖糖鼠标 + 点树奏乐，吉伊/小八/垂耳乌萨奇圣诞轮班！',
          },
          {
            icon: '✨',
            name: '全屏松枝花环 & 角落雪礼盒',
            desc: '顶边松枝彩灯随宽屏自动铺满，全屏轻柔飘雪，在 ⭐ 圣诞设置一键开关零残留！',
          },
        ],
        actions: [
          { label: '⌨️ 看圣诞工位', type: 'whatsnew-try-xmas-desk' },
          { label: '✨ 开全屏花环', type: 'whatsnew-try-xmas-ambient' },
        ],
      },
      {
        title: '③ 🎁 礼盒茶点 & 🌿 一键回日常',
        items: [
          {
            icon: '🎁',
            name: '圣诞礼盒直达 & 🍪 冬日茶点',
            desc: '点 🎁 拆礼盒看今日惊喜与三小只合影；点 🍪 喂姜饼人/热可可/草莓糕/热拉面！',
          },
          {
            icon: '🌿',
            name: '纯净圣诞 ↔ 日常版 随时互切',
            desc: '节后想用日常工具时，在 ⭐ 设置底部或右键点「🌿 退出圣诞特辑」秒回日常版！',
          },
        ],
        actions: [
          { label: '🎁 拆今日礼盒', type: 'whatsnew-try-xmas-gift' },
          { label: '📸 三小只同框', type: 'whatsnew-try-xmas-trio' },
        ],
      },
    ],
  },
  {
    version: '1.3.0',
    previousVersion: '1.2.1',
    badge: 'v1.3.0 乌萨奇工位 & 效率升级',
    pages: [
      {
        title: '① 🐰 乌萨奇加入工位 & 零食投喂',
        items: [
          {
            icon: '🐰',
            name: '吉伊 ↔ 小八 ↔ 乌萨奇 三人换班',
            desc: '专属奶油黄工位+焦糖布丁，双击头顶或点换班轮流上岗！',
          },
          {
            icon: '🍰',
            name: '工位投喂零食 & 全状态联动',
            desc: '工位也能喂 4 种零食、专注锁定不摸鱼、喝水陪喝、省电秒休眠',
          },
        ],
        actions: [
          { label: '⌨️ 进入工位', type: 'whatsnew-try-desk' },
          { label: '🤝 喊乌萨奇换班', type: 'whatsnew-try-handoff' },
        ],
      },
      {
        title: '② ⌨️ 今日敲键战报 & 机械轴音效',
        items: [
          {
            icon: '📊',
            name: '今日敲键 / 点击 & 里程碑勋章',
            desc: '陪伴小本本新增今日打字统计，敲满 1000 键解锁「键盘冒烟打工人」',
          },
          {
            icon: '🎵',
            name: '可选机械轴轻柔敲击音效',
            desc: '在 ⚙️ 开启「敲键音效」，打字自带治愈麻将音（默认关闭）',
          },
        ],
        actions: [
          { label: '📓 看敲键战报', type: 'whatsnew-open-diary' },
          { label: '🎹 试试爆肝', type: 'whatsnew-try-burst' },
        ],
      },
      {
        title: '③ 🙈 老板键 · 透明度 · 检查更新',
        items: [
          {
            icon: '🙈',
            name: '老板键一键藏宠 & 透明度调节',
            desc: '按 ⇧⌘H / Ctrl+Shift+H 一秒隐身，支持 100%/80%/60% 透明度与穿透锁定',
          },
          {
            icon: '🆕',
            name: '内置版本更新检测',
            desc: '在 ⚙️ 或托盘随时一键检查 GitHub 最新发行版',
          },
        ],
        actions: [
          { label: '✨ 切换透明度', type: 'whatsnew-try-opacity' },
          { label: '🚪 看蹬桌下班', type: 'whatsnew-try-offwork' },
        ],
      },
    ],
  },
  {
    version: '1.2.1',
    previousVersion: '1.2.0',
    badge: 'v1.2.1 工位打工版',
    silentPatchFrom: ['1.2.0'],
    pages: [
      {
        title: '① ⌨️ 全新工位打工模式',
        items: [
          {
            icon: '⌨️',
            name: '实时敲键同步 & 认真小眉',
            desc: '打字同步敲3D键盘，按Enter还会开心微笑♪',
          },
          {
            icon: '🖐️',
            name: '治愈揉头手 & 疾速爆汗',
            desc: '轻点头顶温柔揉头，狂敲短暂冒动态小汗珠',
          },
        ],
        actions: [
          { label: '⌨️ 进入工位', type: 'whatsnew-try-desk' },
          { label: '🎹 试试爆肝', type: 'whatsnew-try-burst' },
        ],
      },
      {
        title: '② 🤝 吉伊↔小八换班 & 摸鱼',
        items: [
          {
            icon: '🤝',
            name: '吉伊 ↔ 小八击掌交接换班',
            desc: '粉白/天蓝专属工位无缝切换，双击头顶也能换',
          },
          {
            icon: '🐟',
            name: '摸鱼 · 喝茶 · 刷手机 · 下班',
            desc: '闲置自动抱蓝鱼/喝奶茶/玩手机，下班蹬桌退场',
          },
        ],
        actions: [
          { label: '🤝 看击掌换班', type: 'whatsnew-try-handoff' },
          { label: '🐟 试试摸鱼', type: 'whatsnew-try-fish' },
        ],
      },
      {
        title: '③ 🌐 繁體中文 & 授权提示',
        items: [
          {
            icon: '🌐',
            name: '简体 / 繁體一键实时切换',
            desc: '⚙️ 与托盘菜单随时切换，面板台词全同步',
          },
          {
            icon: '🔑',
            name: 'macOS 全局敲键授权',
            desc: '在 ⚙️ 开启「输入监控」后重启一次即生效',
          },
        ],
        actions: [
          { label: '🌐 切繁體看看', type: 'whatsnew-try-lang' },
          { label: '🚪 看蹬桌下班', type: 'whatsnew-try-offwork' },
        ],
      },
    ],
  },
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
