import xmasChiikawaMochiSleep from '../assets/sprites/xmas/xmas_chiikawa_mochi_sleep.png';
import xmasChiikawaGiftWalk from '../assets/sprites/xmas/xmas_chiikawa_gift_walk.png';
import xmasPlushTree from '../assets/sprites/xmas/xmas_plush_tree.png';
import xmasChiikawaSantaWork from '../assets/sprites/xmas/xmas_chiikawa_santa_work.png';
import xmasChiikawaSantaHappy from '../assets/sprites/xmas/xmas_chiikawa_santa_happy.png';
import xmasChiikawaSantaIdle from '../assets/sprites/xmas/xmas_chiikawa_santa_idle.png';
import xmasChiikawaSantaCookie from '../assets/sprites/xmas/xmas_chiikawa_santa_cookie.png';
import xmasHachiwareSantaIdle from '../assets/sprites/xmas/xmas_hachiware_santa_idle.png';
import xmasHachiwareSantaWork from '../assets/sprites/xmas/xmas_hachiware_santa_work.png';
import xmasUsagiFloppyIdle from '../assets/sprites/xmas/xmas_usagi_floppy_idle.png';
import xmasUsagiFloppyWork from '../assets/sprites/xmas/xmas_usagi_floppy_work.png';
import xmasHachiwareGingerbread from '../assets/sprites/xmas/xmas_hachiware_gingerbread.png';
import xmasUsagiGingerbread from '../assets/sprites/xmas/xmas_usagi_gingerbread.png';
import xmasTrioCelebrate from '../assets/sprites/xmas/xmas_trio_celebrate.png';
import xmasGarlandArch from '../assets/sprites/xmas/xmas_garland_arch.png';
import xmasCocoaMug from '../assets/sprites/xmas/xmas_cocoa_mug.png';
import xmasGiftPile from '../assets/sprites/xmas/xmas_gift_pile.png';
import xmasSnowglobeStage from '../assets/sprites/xmas/xmas_snowglobe_stage.png';
import xmasTopGarland from '../assets/sprites/xmas/xmas_top_garland.png';
import xmasCornerSwag from '../assets/sprites/xmas/xmas_corner_swag.png';
import xmasBottomSnowdrift from '../assets/sprites/xmas/xmas_bottom_snowdrift.png';
import xmasSantaHatOverlay from '../assets/sprites/xmas/xmas_santa_hat_overlay.png';

/**
 * Final Streamlined Christmas Edition Architecture (v1.4.0).
 *
 * Normal (Roam) Mode — 2 dedicated cohesive sets:
 *   1) 'snowy' (default): ❄️ 雪地圣诞派对 (Frameless snowdrift mound + interactive tree & cocoa + candy-cane dock)
 *   2) 'globe'          : 🔮 梦幻圣诞水晶球 (Cookie Santa Chiikawa inside shakeable glowing snow globe)
 *
 * Desk Mode — 1 flagship cohesive set:
 *   🎀 松枝热可可工位 (Centered pine bow arch + glowing tree & gifts + interactive cocoa + snow-dusted holly keyboard & candy-cane mouse)
 *
 * Plus Fullscreen Overlay (Plan D): ✨ 全屏松枝花环与飘雪 (works across all modes).
 * Plus Hand-Drawn Watercolor Santa Hat Overlay (`santa_hat`) so NO special pose (cry, ramen, cake, milk, fish, phone, tea, startled) ever goes hatless!
 */

const ADVENT_KEY = 'chiikawa-xmas-advent-v1';

export const XMAS_SPRITES = {
  chiikawa_mochi_sleep: xmasChiikawaMochiSleep,
  chiikawa_gift_walk: xmasChiikawaGiftWalk,
  chiikawa_santa_work: xmasChiikawaSantaWork,
  chiikawa_santa_happy: xmasChiikawaSantaHappy,
  chiikawa_santa_idle: xmasChiikawaSantaIdle,
  chiikawa_santa_cookie: xmasChiikawaSantaCookie,
  hachiware_santa_idle: xmasHachiwareSantaIdle,
  hachiware_santa_work: xmasHachiwareSantaWork,
  hachiware_gingerbread: xmasHachiwareGingerbread,
  usagi_floppy_idle: xmasUsagiFloppyIdle,
  usagi_floppy_work: xmasUsagiFloppyWork,
  usagi_gingerbread: xmasUsagiGingerbread,
  plush_tree: xmasPlushTree,
  trio: xmasTrioCelebrate,
  garland_arch: xmasGarlandArch,
  cocoa_mug: xmasCocoaMug,
  gift_pile: xmasGiftPile,
  snowglobe_stage: xmasSnowglobeStage,
  top_garland: xmasTopGarland,
  corner_swag: xmasCornerSwag,
  bottom_snowdrift: xmasBottomSnowdrift,
  santa_hat: xmasSantaHatOverlay,
};

export const XMAS_ROAM_THEMES = {
  snowy: { id: 'snowy', short: '❄️ 雪地派对', label: '❄️ 雪地圣诞派对' },
  globe: { id: 'globe', short: '🔮 水晶球', label: '🔮 梦幻圣诞水晶球' },
};

export function normalizeXmasRoamTheme(theme) {
  if (theme === 'globe') return 'globe';
  return 'snowy';
}

/**
 * Normal (Roam) Mode cohesive Christmas sprite mapping.
 * Returns null ONLY for expressive poses (cry, cake/milk/ramen eating) which
 * automatically receive our matching watercolor drooping Santa hat overlay!
 */
export function getXmasRoamSpriteOverride(
  roamTheme,
  mode,
  treat = 'cake',
  isBlinking = false
) {
  const rt = normalizeXmasRoamTheme(roamTheme);
  if (mode === 'cry') return null; // wears watercolor Santa hat overlay!
  if (mode === 'eat' && treat !== 'gingerbread') return null; // keeps cake/milk/ramen + wears watercolor Santa hat overlay!

  if (mode === 'sleep') return XMAS_SPRITES.chiikawa_mochi_sleep;
  if (mode === 'walk' || mode === 'pochette') return XMAS_SPRITES.chiikawa_gift_walk;
  if (mode === 'study' || mode === 'pomodoro' || mode === 'brave') {
    return XMAS_SPRITES.chiikawa_santa_work;
  }
  if (mode === 'eat') return XMAS_SPRITES.chiikawa_santa_cookie;
  if (mode === 'happy' || mode === 'pet' || mode === 'celebrate') {
    return XMAS_SPRITES.chiikawa_santa_happy;
  }
  if (isBlinking) return XMAS_SPRITES.chiikawa_santa_happy;

  return rt === 'globe' ? XMAS_SPRITES.chiikawa_santa_cookie : XMAS_SPRITES.chiikawa_santa_idle;
}

/**
 * Desk Mode flagship Christmas sprite mapping (🎀 松枝热可可工位 — Santa Trio).
 * Returns null ONLY for special expressive poses (fish/phone/tea/startled, Hachiware/Usagi sleep,
 * Chiikawa cake/milk/ramen) which automatically wear our watercolor drooping Santa hat overlay!
 */
export function getXmasDeskSpriteOverride(charId, pose, treat = 'cake') {
  if (pose === 'fish' || pose === 'phone' || pose === 'tea' || pose === 'startled') {
    return null; // keeps break pose + wears watercolor Santa hat overlay!
  }

  const isWorking = pose === 'focus' || pose === 'typing' || pose === 'sweat';

  if (pose === 'sleep') {
    if (charId === 'chiikawa') return XMAS_SPRITES.chiikawa_mochi_sleep;
    return null; // Hachiware/Usagi keep sleep pose + wear watercolor Santa hat overlay!
  }

  if (pose === 'eat') {
    if (charId === 'chiikawa') {
      if (treat === 'gingerbread') return XMAS_SPRITES.chiikawa_santa_cookie;
      return null; // keeps cake/milk/ramen art + wears watercolor Santa hat overlay!
    }
    // Hachiware & Usagi wear their Santa outfits while #desk-treat-prop shows the snack!
    if (charId === 'hachiware') {
      return treat === 'gingerbread' ? XMAS_SPRITES.hachiware_gingerbread : XMAS_SPRITES.hachiware_santa_idle;
    }
    if (charId === 'usagi') {
      return treat === 'gingerbread' ? XMAS_SPRITES.usagi_gingerbread : XMAS_SPRITES.usagi_floppy_idle;
    }
  }

  if (charId === 'hachiware') {
    return isWorking ? XMAS_SPRITES.hachiware_santa_work : XMAS_SPRITES.hachiware_santa_idle;
  }
  if (charId === 'usagi') {
    return isWorking ? XMAS_SPRITES.usagi_floppy_work : XMAS_SPRITES.usagi_floppy_idle;
  }
  if (pose === 'blink' || pose === 'pet' || pose === 'cheer') {
    return XMAS_SPRITES.chiikawa_santa_happy;
  }
  return isWorking ? XMAS_SPRITES.chiikawa_santa_work : XMAS_SPRITES.chiikawa_santa_idle;
}

export function getXmasDeskStandSprite(charId) {
  if (charId === 'hachiware') return XMAS_SPRITES.hachiware_santa_idle;
  if (charId === 'usagi') return XMAS_SPRITES.usagi_floppy_idle;
  return XMAS_SPRITES.chiikawa_santa_idle;
}

/**
 * Hand-drawn fluffy watercolor snowdrift mound SVG for Normal Set ① (Snowy Party, default).
 */
export function buildSnowMoundSvg() {
  return `
    <svg class="roam-snow-mound-svg" viewBox="0 0 220 56" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="snowMoundGrad" x1="110" y1="6" x2="110" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFFFFF" />
          <stop offset="68%" stop-color="#F2F7FC" />
          <stop offset="100%" stop-color="#DCE8F4" />
        </linearGradient>
      </defs>
      <ellipse cx="110" cy="48" rx="94" ry="7" fill="rgba(54, 42, 38, 0.14)" />
      <path d="M12 40 C16 22 44 12 78 14 C96 10 124 10 144 14 C178 12 204 22 208 40 C209 47 196 51 174 51 L46 51 C24 51 11 47 12 40 Z" fill="url(#snowMoundGrad)" stroke="#4A342B" stroke-width="2.2" stroke-linejoin="round" />
      <path d="M36 39 C58 35 84 37 108 35 C136 37 166 35 186 40" stroke="#C8DDF0" stroke-width="2" stroke-linecap="round" opacity="0.65" />
    </svg>`;
}

/**
 * Pure CSS gentle snowfall + warm golden bokeh sparkles inside pet window (0 Canvas/JS cost!).
 */
export function buildSnowLayerHtml(count = 12) {
  let html = '';
  for (let i = 0; i < count; i++) {
    html += `<span class="xmas-flake f${(i % 12) + 1}"></span>`;
  }
  for (let j = 0; j < 6; j++) {
    html += `<span class="xmas-bokeh bk${j + 1}"></span>`;
  }
  return html;
}

/**
 * Swirling golden-snow flurry particles clipped inside the Christmas Snow Globe dome.
 */
export function buildGlobeFlurryHtml() {
  let html = '';
  for (let i = 0; i < 14; i++) {
    const isGold = i % 3 === 0;
    html += `<span class="globe-flake gf${i + 1}${isGold ? ' is-gold' : ''}"></span>`;
  }
  return html;
}

// ─────────────────────────────────────────────────────────────────────────────
// Christmas Countdown & Daily Advent Gift Box (12 月限定仪式感!)
// ─────────────────────────────────────────────────────────────────────────────

const ADVENT_SURPRISES = [
  { icon: '❄️', item: '雪地冬日星光', msg: '拆开礼盒啦！雪地圣诞树亮起暖暖星光♪' },
  { icon: '🔮', item: '圣诞水晶球星雪', msg: '拆开礼盒啦！水晶球里飘起亮晶晶的大雪♪' },
  { icon: '🍪', item: '奶油糖霜姜饼人', msg: '哇！拆出香喷喷的奶油糖霜姜饼人♪ 咔嚓咔嚓！' },
  { icon: '☕', item: '棉花糖热可可', msg: '拆出热腾腾的棉花糖热可可！冬日暖呼呼♪' },
  { icon: '🐰', item: '垂耳圣诞乌萨奇', msg: '呀哈！垂耳圣诞乌萨奇带着礼物来找你玩啦♪' },
  { icon: '🎁', item: '平安夜双倍礼盒', msg: '费劲搬来两盒圣诞礼物送给你♪ 圣诞快乐！' },
];

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getChristmasCountdown() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const day = now.getDate();

  if (m === 12 && day === 24) {
    return { daysLeft: 1, isEve: true, isDay: false, badge: '🎄 平安夜', label: '平安夜快乐♪' };
  }
  if (m === 12 && day === 25) {
    return { daysLeft: 0, isEve: false, isDay: true, badge: '🎄 圣诞快乐', label: 'Merry Christmas♪' };
  }
  let target = new Date(y, 11, 25);
  const todayStart = new Date(y, now.getMonth(), day);
  if (todayStart > target) {
    target = new Date(y + 1, 11, 25);
  }
  const diffDays = Math.round((target - todayStart) / 86400000);
  return {
    daysLeft: diffDays,
    isEve: false,
    isDay: false,
    badge: diffDays <= 31 ? `🎁 距圣诞${diffDays}天` : `🎄 圣诞礼盒`,
    label: `距离圣诞节还有 ${diffDays} 天♪`,
  };
}

export function loadAdventState() {
  try {
    const raw = JSON.parse(localStorage.getItem(ADVENT_KEY) || '{}');
    return {
      openedDates: Array.isArray(raw.openedDates) ? raw.openedDates : [],
      lastItem: raw.lastItem || null,
    };
  } catch {
    return { openedDates: [], lastItem: null };
  }
}

export function hasOpenedTodayAdvent() {
  return loadAdventState().openedDates.includes(todayKey());
}

export function unwrapTodayAdventGift() {
  const today = todayKey();
  const st = loadAdventState();
  const alreadyOpened = st.openedDates.includes(today);
  const idx = (st.openedDates.length + new Date().getDate()) % ADVENT_SURPRISES.length;
  const prize = ADVENT_SURPRISES[idx];

  if (!alreadyOpened) {
    st.openedDates.push(today);
    st.lastItem = prize.item;
    try {
      localStorage.setItem(ADVENT_KEY, JSON.stringify(st));
    } catch {
      // ignore
    }
  }

  const cd = getChristmasCountdown();
  const triggerTrio = cd.isEve || cd.isDay || st.openedDates.length >= 2;
  return {
    alreadyOpened,
    prize,
    totalOpened: st.openedDates.length,
    countdown: cd,
    triggerTrio,
  };
}
