import { t } from '../i18n.js';
import {
  XMAS_SPRITES,
  buildSnowLayerHtml,
  getXmasDeskSpriteOverride,
  getXmasDeskStandSprite,
} from './christmas.js';
import chiikawaIdle from '../assets/sprites/desk/chiikawa_idle.png';
import chiikawaWork from '../assets/sprites/desk/chiikawa_work.png';
import chiikawaEffort from '../assets/sprites/desk/chiikawa_effort.png';
import chiikawaBlink from '../assets/sprites/desk/chiikawa_blink.png';
import chiikawaCheer from '../assets/sprites/desk/chiikawa_cheer.png';
import chiikawaSleep from '../assets/sprites/desk/chiikawa_sleep.png';
import chiikawaPet from '../assets/sprites/desk/chiikawa_pet.png';
import chiikawaTea from '../assets/sprites/desk/chiikawa_tea.png';
import chiikawaFish from '../assets/sprites/desk/chiikawa_fish.png';
import chiikawaPhone from '../assets/sprites/desk/chiikawa_phone.png';
import chiikawaStartled from '../assets/sprites/desk/chiikawa_startled.png';
import chiikawaHappy from '../assets/sprites/classic/happy.png';
import chiikawaEatCake from '../assets/sprites/classic/eat.png';
import chiikawaEatGingerbread from '../assets/sprites/classic/eat_gingerbread.png';
import chiikawaEatMilk from '../assets/sprites/classic/eat_milk.png';
import chiikawaEatRamen from '../assets/sprites/classic/eat_ramen.png';

import hachiwareIdle from '../assets/sprites/desk/hachiware_idle.png';
import hachiwareWork from '../assets/sprites/desk/hachiware_work.png';
import hachiwareEffort from '../assets/sprites/desk/hachiware_effort.png';
import hachiwareBlink from '../assets/sprites/desk/hachiware_blink.png';
import hachiwareCheer from '../assets/sprites/desk/hachiware_cheer.png';
import hachiwareSleep from '../assets/sprites/desk/hachiware_sleep.png';
import hachiwarePet from '../assets/sprites/desk/hachiware_pet.png';
import hachiwareTea from '../assets/sprites/desk/hachiware_tea.png';
import hachiwareFish from '../assets/sprites/desk/hachiware_fish.png';
import hachiwarePhone from '../assets/sprites/desk/hachiware_phone.png';
import hachiwareStand from '../assets/sprites/desk/hachiware_stand.png';

import usagiIdle from '../assets/sprites/desk/usagi_idle.png';
import usagiWork from '../assets/sprites/desk/usagi_work.png';
import usagiEffort from '../assets/sprites/desk/usagi_effort.png';
import usagiBlink from '../assets/sprites/desk/usagi_blink.png';
import usagiCheer from '../assets/sprites/desk/usagi_cheer.png';
import usagiSleep from '../assets/sprites/desk/usagi_sleep.png';
import usagiPet from '../assets/sprites/desk/usagi_pet.png';
import usagiTea from '../assets/sprites/desk/usagi_tea.png';
import usagiFish from '../assets/sprites/desk/usagi_fish.png';
import usagiPhone from '../assets/sprites/desk/usagi_phone.png';
import usagiStartled from '../assets/sprites/desk/usagi_startled.png';
import usagiStand from '../assets/sprites/desk/usagi_stand.png';

/**
 * Zero-Leak Desk Worker Stage (⌨️ 吉伊 ↔ 小八 工位打工模式).
 *
 * Pure DOM + Crisp Inline SVG + GPU-composited CSS animations:
 * - Real-time keyboard tapping paws + 3D perspective pastel backlit keycaps + floating keycap projections
 * - High-APM frantic typing sweat mode
 * - Peek-from-behind-keyboard "粗现" entrance & kick-desk "下班!!" exit
 * - Short idle warm tea (Chiikawa) / boba milk tea (Hachiware) breaks
 * - Long idle swivel-chair "摸鱼中…" hugging blue fish & sneaky lookout phone browsing
 * - Late-night / deep-idle dozing on keyboard with instant startled wake-up on first keystroke
 * - Healing petting hand stroking head with squished-ear blissful reaction
 * - Full 4.4s Chiikawa ↔ Hachiware High-Five Shift Handoff with per-character pink/sky-blue theme switch!
 */

export const DESK_CHARACTERS = {
  chiikawa: {
    id: 'chiikawa',
    name: '吉伊',
    themeClass: 'theme-chiikawa',
    sprites: {
      idle: chiikawaIdle,
      work: chiikawaWork,
      effort: chiikawaEffort,
      blink: chiikawaBlink,
      cheer: chiikawaCheer,
      sleep: chiikawaSleep,
      pet: chiikawaPet,
      tea: chiikawaTea,
      fish: chiikawaFish,
      phone: chiikawaPhone,
      startled: chiikawaStartled,
      stand: chiikawaHappy,
      eat_cake: chiikawaEatCake,
      eat_gingerbread: chiikawaEatGingerbread,
      eat_milk: chiikawaEatMilk,
      eat_ramen: chiikawaEatRamen,
    },
    teaText: '呼呼~',
    teaSpeech: '喝口热茶歇一会儿♪',
    fishSpeech: '摸鱼中…嘘♪',
    phoneSpeech: '悄悄刷一下手机…',
    handoffLine: '吉伊接班啦！嗯！',
    treatSpeech: {
      cake: '草莓奶油蛋糕♪ 嚼嚼…',
      gingerbread: '脆脆姜饼人♪ 嗯！',
      milk: '咕嘟咕嘟…暖呼呼♪',
      ramen: '吸溜吸溜…郎拉面太香了！',
    },
  },
  hachiware: {
    id: 'hachiware',
    name: '小八',
    themeClass: 'theme-hachiware',
    sprites: {
      idle: hachiwareIdle,
      work: hachiwareWork,
      effort: hachiwareEffort,
      blink: hachiwareBlink,
      cheer: hachiwareCheer,
      sleep: hachiwareSleep,
      pet: hachiwarePet,
      tea: hachiwareTea,
      fish: hachiwareFish,
      phone: hachiwarePhone,
      startled: hachiwareStand,
      stand: hachiwareStand,
    },
    teaText: '滋~',
    teaSpeech: '吸一口珍珠奶茶♪',
    fishSpeech: '小八也在摸鱼中…♪',
    phoneSpeech: '偷偷刷会儿手机…',
    handoffLine: '小八来接班啦！交给我吧♪',
    treatSpeech: {
      cake: '草莓蛋糕最棒了♪ 嚼嚼…',
      gingerbread: '咔嚓咔嚓！姜饼人真脆♪',
      milk: '暖呼呼的热牛奶…太幸福啦♪',
      ramen: '吸溜吸溜…郎拉面超好吃！',
    },
  },
  usagi: {
    id: 'usagi',
    name: '乌萨奇',
    themeClass: 'theme-usagi',
    sprites: {
      idle: usagiIdle,
      work: usagiWork,
      effort: usagiEffort,
      blink: usagiBlink,
      cheer: usagiCheer,
      sleep: usagiSleep,
      pet: usagiPet,
      tea: usagiTea,
      fish: usagiFish,
      phone: usagiPhone,
      startled: usagiStartled,
      stand: usagiStand,
    },
    teaText: '呀哈~',
    teaSpeech: '呀哈！焦糖布丁最香啦♪',
    fishSpeech: '乌拉！摸鱼时间到♪',
    phoneSpeech: '嘿嘿…偷偷刷会儿手机♪',
    handoffLine: '呀哈!! 乌萨奇接班啦!!',
    treatSpeech: {
      cake: '呀哈！草莓蛋糕一口吞♪',
      gingerbread: '乌拉！姜饼人脆脆的♪',
      milk: '咕嘟咕嘟…暖呼呼的呀哈♪',
      ramen: '吸溜吸溜!! 郎拉面最棒了!!',
    },
  },
};

export const DESK_CHAR_ORDER = ['chiikawa', 'hachiware', 'usagi'];

const TREAT_CALLOUTS = {
  cake: '嚼嚼~',
  gingerbread: '咔嚓~',
  milk: '咕嘟~',
  ramen: '吸溜~',
};

function buildTreatPropSvg(treatKey) {
  if (treatKey === 'gingerbread') {
    return `
      <svg class="desk-treat-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M32 10 C39 10 44 15 44 21 C44 24.5 42 27.5 39.5 29 L48 31.5 C51.5 32.5 52.5 36.5 50 39 C48.2 40.8 45.2 40.5 42 39.2 L40 38.5 L42.8 50.5 C43.6 54 41 57 37.5 57 C34.5 57 33 55 32 51.8 C31 55 29.5 57 26.5 57 C23 57 20.4 54 21.2 50.5 L24 38.5 L22 39.2 C18.8 40.5 15.8 40.8 14 39 C11.5 36.5 12.5 32.5 16 31.5 L24.5 29 C22 27.5 20 24.5 20 21 C20 15 25 10 32 10 Z" fill="#D59254" stroke="#3E2C26" stroke-width="2.8" stroke-linejoin="round" />
        <circle cx="28" cy="19.5" r="1.9" fill="#3E2C26" />
        <circle cx="36" cy="19.5" r="1.9" fill="#3E2C26" />
        <path d="M28.5 23.8 Q32 26.8 35.5 23.8" stroke="#3E2C26" stroke-width="2.1" stroke-linecap="round" />
        <circle cx="32" cy="34.5" r="2.6" fill="#FF7B89" stroke="#3E2C26" stroke-width="1.6" />
        <circle cx="32" cy="42.5" r="2.6" fill="#FF7B89" stroke="#3E2C26" stroke-width="1.6" />
        <path d="M16.5 35.2 Q19.5 37 21.5 34.8" stroke="#FFFDF9" stroke-width="2.2" stroke-linecap="round" />
        <path d="M42.5 34.8 Q44.5 37 47.5 35.2" stroke="#FFFDF9" stroke-width="2.2" stroke-linecap="round" />
      </svg>`;
  }
  if (treatKey === 'milk') {
    return `
      <svg class="desk-treat-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M45 26 C53 26 55 31 54 37 C53 42 49 44 44.5 44" stroke="#3E2C26" stroke-width="3.2" stroke-linecap="round" />
        <path d="M15 22 L46 22 L44.5 47 C44 52 40 55 30.5 55 C21 55 17 52 16.5 47 Z" fill="#FFF4DE" stroke="#3E2C26" stroke-width="2.8" stroke-linejoin="round" />
        <ellipse cx="30.5" cy="22" rx="15.5" ry="5" fill="#FFFDF9" stroke="#3E2C26" stroke-width="2.6" />
        <ellipse cx="30.5" cy="22.3" rx="11.5" ry="2.6" fill="#F9EFE2" />
        <path d="M30.5 44.5 C26 40.8 23.5 38 23.5 35 C23.5 32.5 25.4 31 27.4 31 C28.9 31 30 31.9 30.5 33 C31 31.9 32.1 31 33.6 31 C35.6 31 37.5 32.5 37.5 35 C37.5 38 35 40.8 30.5 44.5 Z" fill="#FF9EB5" />
      </svg>`;
  }
  if (treatKey === 'ramen') {
    return `
      <svg class="desk-treat-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M9 28 C9 44 17 53 32 53 C47 53 55 44 55 28 Z" fill="#FFFBF2" stroke="#3E2C26" stroke-width="2.8" stroke-linejoin="round" />
        <path d="M11.5 35.5 Q32 39 52.5 35.5" stroke="#E05A5A" stroke-width="3.2" stroke-linecap="round" />
        <rect x="24" y="52.5" width="16" height="4.5" rx="2" fill="#FFFBF2" stroke="#3E2C26" stroke-width="2.4" />
        <ellipse cx="32" cy="28" rx="23" ry="6.8" fill="#F6C86E" stroke="#3E2C26" stroke-width="2.6" />
        <path d="M18 28 Q23 23.5 28 28 Q33 23.5 38 28" stroke="#D99B38" stroke-width="2.2" stroke-linecap="round" />
        <circle cx="43.5" cy="27.5" r="5.5" fill="#C97B4B" stroke="#3E2C26" stroke-width="2" />
        <circle cx="34.5" cy="29" r="5" fill="#FFFDF9" stroke="#3E2C26" stroke-width="1.9" />
        <path d="M34.5 26.8 C36.2 26.8 36.8 29 35.2 30.2 C33.8 31.2 32.2 29.8 33 28.4" stroke="#FF8FA8" stroke-width="1.8" stroke-linecap="round" />
        <path d="M23 14 L25 27 M27 14 L28 27 M31 15 L31 27" stroke="#F6C86E" stroke-width="2.5" stroke-linecap="round" />
        <path d="M12 15 L36 18.5" stroke="#8B5A3C" stroke-width="2.6" stroke-linecap="round" />
        <path d="M12 19 L36 21" stroke="#8B5A3C" stroke-width="2.6" stroke-linecap="round" />
      </svg>`;
  }
  // Default: Strawberry Shortcake slice
  return `
    <svg class="desk-treat-svg" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <ellipse cx="32" cy="52" rx="23" ry="5.5" fill="#FFFDF9" stroke="#3E2C26" stroke-width="2.4" />
      <path d="M14 48 L14 31 L48 25 L50 47 L14 48 Z" fill="#FFE8A3" stroke="#3E2C26" stroke-width="2.6" stroke-linejoin="round" />
      <path d="M14 39 L49 36.5 L49.5 41.5 L14 43.5 Z" fill="#FFFDF9" />
      <circle cx="24" cy="40.5" r="2.2" fill="#FF7B89" />
      <circle cx="35" cy="39.5" r="2.2" fill="#FF7B89" />
      <circle cx="44" cy="39" r="2" fill="#FF7B89" />
      <path d="M13 31 C13 26 24 21 36 21 C45 21 50 23.5 49 27 C43 29 22 33 13 31 Z" fill="#FFFDF9" stroke="#3E2C26" stroke-width="2.6" stroke-linejoin="round" />
      <path d="M32 10 C37.5 10 41 15.5 39.5 21 C38 25 26 25 24.5 21 C23 15.5 26.5 10 32 10 Z" fill="#EE4B5E" stroke="#3E2C26" stroke-width="2.4" />
      <path d="M29 12.5 Q32 14.5 35 12.5" stroke="#6AC46D" stroke-width="2.4" stroke-linecap="round" />
      <circle cx="29.5" cy="17" r="1.2" fill="#FFFDF9" />
    </svg>`;
}

// Perspective mini mechanical keyboard layout (4 compact rows inside SVG viewBox 0 0 256 76)
const KB_ROWS = [
  ['ESC', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '⌫'],
  ['TAB', 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '↵'],
  ['Z', 'X', 'C', 'V', 'SPACE', 'B', 'N', 'M', '←', '→'],
];

function buildKeyboardSvg() {
  const keyMap = new Map();
  let keysSvg = '';
  // Balanced real-desk ergonomics inside 280x66 SVG:
  // Keyboard x=30..212 (182px wide, exact center X=121px == character center!),
  // Mouse snugly on the right x=220..248 (left margin 30px, right margin 32px -> dead centered!).
  const kbLeft = 38;
  const kbWidth = 166;
  const rowY = [10, 20.5, 31, 41.5];
  const rowH = 8.6;

  KB_ROWS.forEach((row, rIdx) => {
    const expand = rIdx * 1.6;
    const x0 = kbLeft - expand;
    const totalW = kbWidth + expand * 2;
    const gap = 1.8;

    const weights = row.map((k) => {
      if (k === 'SPACE') return 3.2;
      if (k === '↵' || k === '⌫' || k === 'TAB' || k === 'ESC') return 1.35;
      return 1;
    });
    const sumW = weights.reduce((a, b) => a + b, 0);
    const usableW = totalW - gap * (row.length - 1);

    let cx = x0;
    const y = rowY[rIdx];
    row.forEach((label, idx) => {
      const w = (weights[idx] / sumW) * usableW;
      const isAccent = label === 'ESC' || label === '↵' || label === 'SPACE' || label === '⌫';
      const isXmasEdge =
        label === 'ESC' ||
        label === 'TAB' ||
        label === 'A' ||
        label === 'Z' ||
        label === '⌫' ||
        label === 'P' ||
        label === '↵' ||
        label === '→';
      const keyId = `k-${rIdx}-${idx}`;
      const centerX = cx + w / 2;
      const centerY = y + rowH / 2;
      keyMap.set(label, { id: keyId, x: centerX, y: centerY });

      const displayText =
        label === 'SPACE' ? '' : label.length > 2 ? label.slice(0, 1) : label;
      keysSvg += `
        <g id="${keyId}" class="kb-key${isAccent ? ' is-accent' : ''}${isXmasEdge ? ' is-xmas-edge' : ''}" data-key="${label}">
          <rect x="${cx.toFixed(1)}" y="${(y + 1.2).toFixed(1)}" width="${w.toFixed(1)}" height="${rowH.toFixed(1)}" rx="2.3" class="kb-cap-side" />
          <rect x="${cx.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${rowH.toFixed(1)}" rx="2.3" class="kb-cap-top" />
          ${
            displayText
              ? `<text x="${centerX.toFixed(1)}" y="${(centerY + 2.0).toFixed(1)}" text-anchor="middle" class="kb-cap-txt">${displayText}</text>`
              : ''
          }
        </g>`;
      cx += w + gap;
    });
  });

  const svg = `
    <svg class="desk-hw-svg" viewBox="0 0 280 66" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Soft grounded shadows beneath keyboard & right-hand mouse -->
      <ellipse cx="121" cy="59.5" rx="92" ry="6" fill="rgba(62,44,38,0.13)" />
      <ellipse cx="235" cy="58.5" rx="17" ry="4.8" fill="rgba(62,44,38,0.12)" />

      <!-- Sleek 3D Perspective Hand-Drawn Mechanical Keyboard (Center X = 121px) -->
      <g id="desk-kb-svg" class="desk-kb-g">
        <path d="M33 11 C33.5 7 36.8 4.8 41 4.8 L201 4.8 C205.2 4.8 208.5 7 209 11 L212.5 52 C213 56.8 209.4 60.2 204.5 60.2 L37.5 60.2 C32.6 60.2 29 56.8 29.5 52 Z" class="kb-base-shadow" />
        <path d="M33 8.8 C33.5 5.2 36.8 3 41 3 L201 3 C205.2 3 208.5 5.2 209 8.8 L212 48.5 C212.4 53 209 56.2 204.5 56.2 L37.5 56.2 C33 56.2 29.6 53 30 48.5 Z" class="kb-deck" />
        <path d="M36 8.5 L206 8.5 L208.5 52 L33.5 52 Z" class="kb-well" />
        ${keysSvg}
        <!-- Christmas Mode Exclusive: Fluffy Snowdrifts & Hand-Drawn Holly Corners on Keyboard -->
        <g class="kb-xmas-decor">
          <!-- Bottom-left & bottom-right snow piles on keyboard edge -->
          <path d="M30 51 C36 47.5 44 48 50 51.5 C55 54 62 52 68 55.2 L38 56.5 C33 56.5 29.8 54 30 51 Z" fill="#FFFDF9" stroke="#4A342B" stroke-width="1.6" stroke-linejoin="round" />
          <path d="M174 55.2 C180 51.8 188 53.5 194 50.8 C200 47.5 208 48.2 212 51.5 C212.2 54.4 209 56.5 204 56.5 Z" fill="#FFFDF9" stroke="#4A342B" stroke-width="1.6" stroke-linejoin="round" />
          <!-- Top-left holly sprig -->
          <path d="M33 7.5 C27.5 5 25 7.5 26.8 11 C29.5 11.4 31.8 10 33 7.5 Z" fill="#6F9D63" stroke="#4A342B" stroke-width="1.5" stroke-linejoin="round" />
          <path d="M33 7.5 C33 3 36.5 1.8 39 4.2 C38.5 7 36 8.2 33 7.5 Z" fill="#82B174" stroke="#4A342B" stroke-width="1.5" stroke-linejoin="round" />
          <circle cx="33" cy="8.2" r="2.1" fill="#D45B64" stroke="#4A342B" stroke-width="1.3" />
          <!-- Top-right holly sprig -->
          <path d="M209 7.5 C214.5 5 217 7.5 215.2 11 C212.5 11.4 210.2 10 209 7.5 Z" fill="#6F9D63" stroke="#4A342B" stroke-width="1.5" stroke-linejoin="round" />
          <path d="M209 7.5 C209 3 205.5 1.8 203 4.2 C203.5 7 206 8.2 209 7.5 Z" fill="#82B174" stroke="#4A342B" stroke-width="1.5" stroke-linejoin="round" />
          <circle cx="209" cy="8.2" r="2.1" fill="#D45B64" stroke="#4A342B" stroke-width="1.3" />
        </g>
      </g>

      <!-- Matching Pastel Mouse snugly on the Right (Switches to Candy-Cane Striped Mouse in Christmas Mode!) -->
      <defs>
        <clipPath id="xmas-mouse-clip">
          <rect x="222" y="25" width="24" height="32" rx="11.5" />
        </clipPath>
      </defs>
      <g id="desk-mouse-svg" class="desk-mouse-g">
        <rect x="221" y="24" width="26" height="34" rx="12.5" class="mouse-body" />
        <g class="mouse-xmas-stripes" clip-path="url(#xmas-mouse-clip)">
          <rect x="221" y="24" width="26" height="34" fill="#FFFDF7" />
          <path d="M214 34 L250 20 M214 45 L250 31 M214 56 L250 42 M220 64 L254 50" stroke="#D45B64" stroke-width="4.4" stroke-linecap="round" />
        </g>
        <path d="M222.5 38 C227.5 40 240.5 40 245.5 38" stroke="#3E2C26" stroke-width="1.9" stroke-linecap="round" />
        <line x1="234" y1="25" x2="234" y2="39" stroke="#3E2C26" stroke-width="1.9" />
        <path id="mouse-btn-l" d="M222.5 37.5 L222.5 33.5 C222.5 28.2 227 25.2 233.2 25.2 L233.2 38.5 Z" class="mouse-btn" />
        <path id="mouse-btn-r" d="M234.8 25.2 C241 25.2 245.5 28.2 245.5 33.5 L245.5 37.5 L234.8 38.5 Z" class="mouse-btn" />
        <rect x="232.2" y="28.5" width="3.6" height="6.2" rx="1.8" class="mouse-wheel" />
      </g>
    </svg>
  `;

  return { svg, keyMap };
}

function buildChairSvg() {
  return `
    <svg class="desk-chair-svg" viewBox="0 0 140 160" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Chair rolling base & pole (peeking below) -->
      <line x1="70" y1="112" x2="70" y2="140" stroke="#3E2C26" stroke-width="5" stroke-linecap="round" />
      <path d="M40 144 Q70 135 100 144" stroke="#3E2C26" stroke-width="4.5" stroke-linecap="round" />
      <circle cx="40" cy="147" r="4.2" fill="#5D4842" stroke="#3E2C26" stroke-width="2" />
      <circle cx="70" cy="147" r="4.2" fill="#5D4842" stroke="#3E2C26" stroke-width="2" />
      <circle cx="100" cy="147" r="4.2" fill="#5D4842" stroke="#3E2C26" stroke-width="2" />
      <!-- Cute rounded pastel swivel chair backrest -->
      <path d="M36 42 C36 22 50 14 76 14 C103 14 118 26 118 52 C118 82 110 108 98 118 L42 118 C36 104 36 66 36 42 Z" class="chair-back-fill" />
      <!-- Soft inner highlight cushion -->
      <path d="M46 42 C46 28 57 22 76 22 C96 22 108 32 108 52 C108 75 102 98 93 108 L50 108 C46 95 46 62 46 42 Z" class="chair-cushion-fill" />
      <!-- Seat cushion edge -->
      <rect x="28" y="104" width="84" height="19" rx="9.5" class="chair-seat-fill" />
    </svg>
  `;
}

function buildPetHandSvg() {
  return `
    <svg class="pet-hand-svg" viewBox="0 0 64 54" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 24 C8 14 14 6 24 8 C28 9 32 11 36 11 C42 11 49 14 52 21 C55 28 50 37 42 39 C36 40.5 31 39 27 38 C22 41 14 39 11 33 C9 29 10 26 12 24 Z" fill="#FFE0C8" stroke="#3E2C26" stroke-width="2.6" stroke-linejoin="round" />
      <path d="M22 25 C25 29 29 31 34 31" stroke="#3E2C26" stroke-width="2" stroke-linecap="round" />
      <path d="M30 22 C33 26 37 28 42 28" stroke="#3E2C26" stroke-width="2" stroke-linecap="round" />
      <path d="M39 20 C41 23 44 25 47 25" stroke="#3E2C26" stroke-width="2" stroke-linecap="round" />
      <ellipse cx="22" cy="18" rx="4" ry="2.2" fill="rgba(255,255,255,0.45)" />
    </svg>
  `;
}

export class DeskStage {
  constructor(rootEl, callbacks = {}) {
    this.rootEl = rootEl;
    this.cb = callbacks; // { onSpawnBurst, onSay, onSound, onCharChanged }
    this.active = false;
    this.charId = 'chiikawa';
    this.pose = 'idle'; // idle | focus | typing | sweat | cheer | sleep | pet | eat | tea | fish | phone | startled | peek | handoff | offwork
    this.busySequence = false;
    this.powerSave = false;
    this.focusActive = false;
    this.christmasMode = false;
    this.xmasTreeLit = true;
    this._trioTimer = null;
    this._cocoaPuffTimer = null;

    this._keyTimestamps = [];
    this._typedSinceEnter = 0;
    this._typingBurstCount = 0;
    this._lastBlinkMs = 0;
    this._altPaw = 0;
    this._typingResetTimer = null;
    this._sweatEndTimer = null;
    this._sweatCooldownUntilMs = 0;
    this._cheerTimer = null;
    this._blinkTimer = null;
    this._blinkEndTimer = null;
    this._petTimer = null;
    this._eatTimer = null;
    this._activeTreat = 'cake';
    this._eatStartedAtMs = 0;
    this._seqTimers = new Set();
    this._idlePollInterval = null;
    this._idleChecking = false;
    this._lastActivityMs = Date.now();
    this._nextBreakAfterMs = 26000 + Math.random() * 14000;
    this._breakCooldownUntilMs = 0;
    this._projPoolIdx = 0;
    this._keyElMap = new Map();
    this._mouseWiggleTimer = null;
    this._warmedChars = new Set();

    this._buildDom();
  }

  _preloadCoreForChar(charId) {
    if (this._warmedChars.has(charId)) return;
    const ch = DESK_CHARACTERS[charId];
    if (!ch) return;
    this._warmedChars.add(charId);
    // Warm only the 5 core typing/idle sprites without pinning strong JS references!
    for (const key of ['idle', 'work', 'effort', 'cheer', 'blink']) {
      const url = ch.sprites[key];
      if (!url) continue;
      const im = new Image();
      im.decoding = 'async';
      im.src = url;
    }
  }

  _buildDom() {
    const { svg: kbSvg, keyMap } = buildKeyboardSvg();
    this.keyMap = keyMap;

    this.rootEl.innerHTML = `
      <div class="desk-scene theme-chiikawa" id="desk-scene">
        <!-- Soft Warm Golden Ambient Glow behind Character (replaces pink office chair!) -->
        <div class="desk-xmas-warm-aura hidden" id="desk-xmas-warm-aura" aria-hidden="true"></div>

        <!-- Flagship Desk Christmas Arch: Lush Hand-Drawn Evergreen Pine & Berry Bow Garland -->
        <div class="desk-xmas-garland hidden" id="desk-xmas-garland" aria-hidden="true">
          <img class="desk-xmas-garland-img" src="${XMAS_SPRITES.garland_arch}" alt="" draggable="false" />
          <span class="xg-bulb g1"></span>
          <span class="xg-bulb g2"></span>
          <span class="xg-bulb g3"></span>
          <span class="xg-bulb g4"></span>
        </div>

        <!-- Christmas Gentle Snowfall & Warm Golden Bokeh (pure CSS, 0 Canvas/JS cost) -->
        <div class="desk-xmas-snow hidden" id="desk-xmas-snow">
          ${buildSnowLayerHtml(12)}
        </div>

        <!-- Interactive Hand-Drawn Plush Mini Christmas Tree + Snowman & Gift -->
        <button class="desk-xmas-tree interactive-ui is-lit hidden" id="desk-xmas-tree" type="button" title="点亮小星星♪">
          <img class="desk-xmas-tree-img" src="${XMAS_SPRITES.plush_tree}" alt="" draggable="false" />
          <span class="xt-star-aura" aria-hidden="true"></span>
          <span class="xt-sparkle s1" aria-hidden="true"></span>
          <span class="xt-sparkle s2" aria-hidden="true"></span>
        </button>

        <!-- Plan A: Cozy Stacked Wrapped Christmas Gift Pile -->
        <div class="desk-xmas-gifts hidden" id="desk-xmas-gifts" aria-hidden="true">
          <img class="desk-xmas-gifts-img" src="${XMAS_SPRITES.gift_pile}" alt="" draggable="false" />
        </div>

        <!-- Plan A & C: Interactive Steaming Marshmallow Hot Cocoa Mug + Gingerbread Cookie -->
        <button class="desk-xmas-cocoa interactive-ui hidden" id="desk-xmas-cocoa" type="button" title="喝一口棉花糖热可可♪">
          <img class="desk-xmas-cocoa-img" src="${XMAS_SPRITES.cocoa_mug}" alt="" draggable="false" />
          <span class="xc-steam s1" aria-hidden="true"></span>
          <span class="xc-steam s2" aria-hidden="true"></span>
        </button>

        <!-- Swivel Chair Layer -->
        <div class="desk-chair-wrap" id="desk-chair-wrap">
          ${buildChairSvg()}
        </div>

        <!-- Incoming / Outgoing High-Five Partner (hidden except during shift handoff) -->
        <div class="desk-partner-wrap hidden" id="desk-partner-wrap">
          <img id="desk-partner-img" class="desk-char-img" alt="" draggable="false" />
        </div>

        <!-- Main Desk Character -->
        <div class="desk-char-wrap" id="desk-char-wrap">
          <img id="desk-char-img" class="desk-char-img" alt="" draggable="false" />
          <!-- Hand-Drawn Christmas Hat / Antlers / Clip SVG Overlay -->
          <div class="desk-xmas-acc hidden" id="desk-xmas-acc"></div>
          <!-- Hand-Drawn Snack Prop Overlay (for desk characters without dedicated eat sprites, e.g. Hachiware) -->
          <div class="desk-treat-prop hidden" id="desk-treat-prop"></div>
          <!-- Organic Animated Sweat Drops (keeps smooth seated silhouette with zero harsh jump!) -->
          <div class="desk-sweat-fx" id="desk-sweat-fx">
            <svg viewBox="0 0 132 132" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path class="sw-drop d1" d="M104 34 Q109 42 104 45.5 Q99 42 104 34 Z" fill="#BCE8FF" stroke="#3E2C26" stroke-width="1.8" stroke-linejoin="round" />
              <path class="sw-drop d2" d="M114 48 Q118 54 114 57 Q110 54 114 48 Z" fill="#BCE8FF" stroke="#3E2C26" stroke-width="1.7" stroke-linejoin="round" />
              <path class="sw-drop d3" d="M24 38 Q19 45 24 48.5 Q29 45 24 38 Z" fill="#BCE8FF" stroke="#3E2C26" stroke-width="1.8" stroke-linejoin="round" />
            </svg>
          </div>
        </div>

        <!-- Healing Petting Hand (on top of head when stroked) -->
        <div class="desk-pet-hand hidden" id="desk-pet-hand">
          ${buildPetHandSvg()}
        </div>

        <!-- Sleeping zZz (pure CSS, zero canvas!) -->
        <div class="desk-zzz" id="desk-zzz">
          <span class="dz1">z</span>
          <span class="dz2">z</span>
          <span class="dz3">Z</span>
        </div>

        <!-- Tea / Boba Steam & Sipping FX -->
        <div class="desk-steam" id="desk-steam">
          <span class="ds-wisp w1"></span>
          <span class="ds-wisp w2"></span>
        </div>

        <!-- Comic Callout Text (粗现 / 摸鱼中… / 下班!! / 拍!! / 滋~ / !) -->
        <div class="desk-callout hidden" id="desk-callout"></div>

        <!-- Trio Christmas Celebration Overlay (hidden except during Christmas Trio celebration!) -->
        <div class="desk-xmas-trio hidden" id="desk-xmas-trio">
          <img id="desk-xmas-trio-img" class="desk-xmas-trio-img" alt="" draggable="false" />
        </div>

        <!-- Foreground 3D Mechanical Keyboard & Mouse -->
        <div class="desk-hw-wrap" id="desk-hw-wrap">
          ${kbSvg}
          <!-- Dynamic Paws right atop keyboard (Bongo-style live typing!) -->
          <div class="desk-paws" id="desk-paws">
            <div class="desk-paw paw-left" id="desk-paw-l"></div>
            <div class="desk-paw paw-right" id="desk-paw-r"></div>
          </div>
          <!-- Recycled 3D Keycap Glow Projections (pure CSS, 0 Canvas calls!) -->
          <div class="desk-proj-layer" id="desk-proj-layer">
            <span class="key-proj"></span>
            <span class="key-proj"></span>
            <span class="key-proj"></span>
            <span class="key-proj"></span>
            <span class="key-proj"></span>
            <span class="key-proj"></span>
          </div>
        </div>
      </div>
    `;

    this.sceneEl = this.rootEl.querySelector('#desk-scene');
    this.xmasWarmAuraEl = this.rootEl.querySelector('#desk-xmas-warm-aura');
    this.xmasGarlandEl = this.rootEl.querySelector('#desk-xmas-garland');
    this.xmasSnowEl = this.rootEl.querySelector('#desk-xmas-snow');
    this.xmasTreeBtn = this.rootEl.querySelector('#desk-xmas-tree');
    this.xmasGiftsEl = this.rootEl.querySelector('#desk-xmas-gifts');
    this.xmasCocoaBtn = this.rootEl.querySelector('#desk-xmas-cocoa');
    this.xmasAccEl = this.rootEl.querySelector('#desk-xmas-acc');
    this.xmasTrioEl = this.rootEl.querySelector('#desk-xmas-trio');
    this.xmasTrioImg = this.rootEl.querySelector('#desk-xmas-trio-img');
    this.chairWrap = this.rootEl.querySelector('#desk-chair-wrap');
    this.charWrap = this.rootEl.querySelector('#desk-char-wrap');
    this.charImg = this.rootEl.querySelector('#desk-char-img');
    this.treatPropEl = this.rootEl.querySelector('#desk-treat-prop');

    if (this.xmasTreeBtn) {
      this.xmasTreeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      this.xmasTreeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleXmasTree();
      });
    }
    if (this.xmasCocoaBtn) {
      this.xmasCocoaBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
      this.xmasCocoaBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.sipXmasCocoa();
      });
    }
    this.partnerWrap = this.rootEl.querySelector('#desk-partner-wrap');
    this.partnerImg = this.rootEl.querySelector('#desk-partner-img');
    this.petHandEl = this.rootEl.querySelector('#desk-pet-hand');
    this.sweatFxEl = this.rootEl.querySelector('#desk-sweat-fx');
    this.zzzEl = this.rootEl.querySelector('#desk-zzz');
    this.steamEl = this.rootEl.querySelector('#desk-steam');
    this.calloutEl = this.rootEl.querySelector('#desk-callout');
    this.hwWrap = this.rootEl.querySelector('#desk-hw-wrap');
    this.pawsEl = this.rootEl.querySelector('#desk-paws');
    this.pawL = this.rootEl.querySelector('#desk-paw-l');
    this.pawR = this.rootEl.querySelector('#desk-paw-r');
    this.mouseSvg = this.rootEl.querySelector('#desk-mouse-svg');
    this.mouseBtnL = this.rootEl.querySelector('#mouse-btn-l');
    this.mouseBtnR = this.rootEl.querySelector('#mouse-btn-r');
    this.projEls = Array.from(this.rootEl.querySelectorAll('.key-proj'));

    // Cache every SVG key element once (zero querySelector calls during live typing!)
    this._keyElMap.clear();
    for (const [label, info] of this.keyMap.entries()) {
      const el = this.rootEl.querySelector(`#${info.id}`);
      if (el) this._keyElMap.set(label, { el, x: info.x, y: info.y });
    }

    this._applyCharacterVisuals();
    this._syncScale();

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this._syncScale());
      this._ro.observe(this.rootEl);
    }
  }

  _syncScale() {
    const rect = this.rootEl.getBoundingClientRect();
    const w = rect.width || 280;
    const h = rect.height || 240;
    const scale = Math.min(w / 280, h / 240);
    this.rootEl.style.setProperty('--desk-scale', scale.toFixed(4));
  }

  _clearSeqTimers() {
    for (const id of this._seqTimers) {
      clearTimeout(id);
    }
    this._seqTimers.clear();
  }

  _after(ms, fn) {
    const id = setTimeout(() => {
      this._seqTimers.delete(id);
      fn();
    }, ms);
    this._seqTimers.add(id);
    return id;
  }

  _getChar() {
    return DESK_CHARACTERS[this.charId] || DESK_CHARACTERS.chiikawa;
  }

  _applyCharacterVisuals() {
    const ch = this._getChar();
    this.sceneEl.classList.remove('theme-chiikawa', 'theme-hachiware', 'theme-usagi');
    this.sceneEl.classList.add(ch.themeClass);
    this._syncXmasVisuals();
    this._setSprite(this.focusActive ? 'work' : 'idle');
  }

  hitTestXmasTree(clientX, clientY) {
    if (
      !this.active ||
      !this.christmasMode ||
      !this.xmasTreeBtn ||
      this.xmasTreeBtn.classList.contains('hidden')
    ) {
      return false;
    }
    const r = this.xmasTreeBtn.getBoundingClientRect();
    return (
      r.width > 0 &&
      clientX >= r.left &&
      clientX <= r.right &&
      clientY >= r.top &&
      clientY <= r.bottom
    );
  }

  toggleXmasTree() {
    if (!this.xmasTreeBtn) return;
    this.xmasTreeLit = !this.xmasTreeLit;
    this.xmasTreeBtn.classList.toggle('is-lit', this.xmasTreeLit);
    this.cb.onTreeClick?.(this.xmasTreeLit);
  }

  hitTestXmasCocoa(clientX, clientY) {
    if (
      !this.active ||
      !this.christmasMode ||
      !this.xmasCocoaBtn ||
      this.xmasCocoaBtn.classList.contains('hidden')
    ) {
      return false;
    }
    const r = this.xmasCocoaBtn.getBoundingClientRect();
    return (
      r.width > 0 &&
      clientX >= r.left &&
      clientX <= r.right &&
      clientY >= r.top &&
      clientY <= r.bottom
    );
  }

  sipXmasCocoa() {
    if (!this.xmasCocoaBtn) return;
    clearTimeout(this._cocoaPuffTimer);
    this.xmasCocoaBtn.classList.remove('is-puff');
    void this.xmasCocoaBtn.offsetWidth;
    this.xmasCocoaBtn.classList.add('is-puff');
    this._cocoaPuffTimer = setTimeout(() => {
      this.xmasCocoaBtn?.classList.remove('is-puff');
    }, 1500);
    this.cb.onCocoaClick?.();
  }

  _clearXmasTrio() {
    clearTimeout(this._trioTimer);
    this._trioTimer = null;
    this.xmasTrioEl?.classList.add('hidden');
    this.sceneEl?.classList.remove('is-xmas-trio');
  }

  _syncXmasVisuals() {
    const on = Boolean(this.christmasMode);
    this.sceneEl.classList.toggle('is-xmas', on);
    this.sceneEl.classList.toggle('xmas-scene-garland', on);
    const hasOverride =
      on && Boolean(getXmasDeskSpriteOverride(this.charId, this.pose, this._activeTreat));
    this.sceneEl.classList.toggle('is-xmas-costume', hasOverride);
    this.sceneEl.classList.toggle('is-xmas-lop', on && this.charId === 'usagi' && hasOverride);
    this.xmasWarmAuraEl?.classList.toggle('hidden', !on);
    this.xmasGarlandEl?.classList.toggle('hidden', !on);
    this.xmasSnowEl?.classList.toggle('hidden', !on || this.powerSave);
    this.xmasTreeBtn?.classList.toggle('hidden', !on);
    this.xmasGiftsEl?.classList.toggle('hidden', !on);
    this.xmasCocoaBtn?.classList.toggle('hidden', !on);
    this._syncDeskHatOverlay(on && !hasOverride);
  }

  _syncDeskHatOverlay(show) {
    if (!this.xmasAccEl) return;
    this.xmasAccEl.classList.toggle('hidden', !show);
    if (!show) return;
    if (!this.xmasAccEl.dataset.ready) {
      this.xmasAccEl.dataset.ready = '1';
      this.xmasAccEl.innerHTML = `<img class="xmas-hat-overlay-img" src="${XMAS_SPRITES.santa_hat}" alt="" draggable="false" />`;
    }
    this.xmasAccEl.classList.toggle('is-char-chiikawa', this.charId === 'chiikawa');
    this.xmasAccEl.classList.toggle('is-char-hachiware', this.charId === 'hachiware');
    this.xmasAccEl.classList.toggle('is-char-usagi', this.charId === 'usagi');
    this.xmasAccEl.classList.toggle('is-pose-eat', this.pose === 'eat');
    this.xmasAccEl.classList.toggle('is-pose-sleep', this.pose === 'sleep');
    this.xmasAccEl.classList.toggle('is-pose-break', this.pose === 'fish' || this.pose === 'phone' || this.pose === 'tea' || this.pose === 'startled');
  }

  setChristmasTheme(enabled) {
    this.christmasMode = Boolean(enabled);
    if (!this.christmasMode) {
      this._clearXmasTrio();
    }
    this._syncXmasVisuals();
    this._setSprite(this._spriteKeyForPose(this.pose));
  }

  triggerXmasTrioCelebrate(durationMs = 4800) {
    if (!this.active || !this.xmasTrioEl || !this.xmasTrioImg) return;
    this._clearXmasTrio();
    this.xmasTrioImg.src = XMAS_SPRITES.trio;
    this.xmasTrioEl.classList.remove('hidden');
    this.sceneEl.classList.add('is-xmas-trio');
    this._setCallout('圣诞快乐!', 'is-cheer');
    this.cb.onSpawnBurst?.('sparkle', 8, 0, -96);
    this.cb.onSpawnBurst?.('heart', 5, 0, -88);
    this._trioTimer = setTimeout(() => {
      this._clearXmasTrio();
      this._setCallout(null);
    }, durationMs);
  }

  _spriteKeyForPose(pose) {
    if (pose === 'idle' || pose === 'peek') return 'idle';
    if (pose === 'focus' || pose === 'typing') return 'work';
    if (pose === 'sweat') return 'effort';
    if (pose === 'cheer') return 'cheer';
    if (pose === 'sleep') return 'sleep';
    if (pose === 'pet') return 'pet';
    if (pose === 'tea') return 'tea';
    if (pose === 'fish') return 'fish';
    if (pose === 'phone') return 'phone';
    if (pose === 'startled') return 'startled';
    if (pose === 'eat') {
      const ch = this._getChar();
      const k = `eat_${this._activeTreat}`;
      return ch.sprites[k] ? k : 'pet';
    }
    return 'idle';
  }

  _setSprite(key) {
    const ch = this._getChar();
    const effectivePose = key === 'blink' ? 'blink' : this.pose;
    const xmasOverride = this.christmasMode
      ? getXmasDeskSpriteOverride(this.charId, effectivePose, this._activeTreat)
      : null;
    const url = xmasOverride || ch.sprites[key] || ch.sprites.idle;
    if (this.charImg.getAttribute('src') !== url) {
      this.charImg.src = url;
    }
    if (this.christmasMode) {
      const hasOverride = Boolean(xmasOverride);
      this.sceneEl.classList.toggle('is-xmas-costume', hasOverride);
      this.sceneEl.classList.toggle('is-xmas-lop', this.charId === 'usagi' && hasOverride);
      this._syncDeskHatOverlay(!hasOverride);
    }
  }

  _setCallout(text, variant = '') {
    if (!text) {
      this.calloutEl.classList.add('hidden');
      this.calloutEl.className = 'desk-callout hidden';
      return;
    }
    this.calloutEl.textContent = t(text);
    this.calloutEl.className = `desk-callout ${variant}`.trim();
  }

  _clearBlinkTimers() {
    clearTimeout(this._blinkTimer);
    clearTimeout(this._blinkEndTimer);
    this._blinkTimer = null;
    this._blinkEndTimer = null;
  }

  /**
   * Distraction-free interaction-triggered blink (no periodic timer while idle!).
   * Fires only once on natural moments (e.g. relaxing after typing, or cursor hover).
   */
  triggerGentleBlink(delayMs = 0, cooldownMs = 0) {
    if (!this.active || this.pose !== 'idle') return;
    const now = Date.now();
    if (cooldownMs > 0 && now - this._lastBlinkMs < cooldownMs) return;
    this._clearBlinkTimers();
    const run = () => {
      if (!this.active || this.pose !== 'idle') return;
      this._lastBlinkMs = Date.now();
      this._setSprite('blink');
      this._blinkEndTimer = setTimeout(() => {
        if (!this.active || this.pose !== 'idle') return;
        this._setSprite('idle');
      }, 125);
    };
    if (delayMs > 0) {
      this._blinkTimer = setTimeout(run, delayMs);
    } else {
      run();
    }
  }

  _setPoseState(nextPose) {
    if (
      nextPose !== 'eat' &&
      this.pose === nextPose &&
      this.sceneEl.classList.contains(`is-${nextPose}`)
    ) {
      return;
    }
    if (this.pose === 'eat' && nextPose !== 'eat') {
      clearTimeout(this._eatTimer);
      this._eatTimer = null;
    }
    this.pose = nextPose;
    const states = [
      'is-idle',
      'is-focus',
      'is-typing',
      'is-sweat',
      'is-cheer',
      'is-sleep',
      'is-pet',
      'is-eat',
      'is-eat-classic',
      'is-tea',
      'is-fish',
      'is-phone',
      'is-startled',
      'is-peek',
      'is-handoff',
      'is-offwork',
    ];
    this.sceneEl.classList.remove(...states);
    this.sceneEl.classList.add(`is-${nextPose}`);

    const showPaws =
      nextPose === 'idle' ||
      nextPose === 'focus' ||
      nextPose === 'typing' ||
      nextPose === 'sweat' ||
      nextPose === 'cheer';
    this.pawsEl.classList.toggle('is-hidden', !showPaws);
    this.zzzEl.classList.toggle('is-active', nextPose === 'sleep');
    const isHotEat =
      nextPose === 'eat' && (this._activeTreat === 'milk' || this._activeTreat === 'ramen');
    const isHotTea = nextPose === 'tea' && this.charId !== 'usagi';
    this.steamEl.classList.toggle('is-active', isHotTea || isHotEat);
    this.sweatFxEl?.classList.toggle('is-active', nextPose === 'sweat');

    if (nextPose !== 'eat' && this.treatPropEl) {
      this.treatPropEl.classList.add('hidden');
      this.treatPropEl.innerHTML = '';
    }

    if (nextPose !== 'idle') {
      this._clearBlinkTimers();
    }

    // Silhouette-locked facial progression: idle -> focus/work (typing) -> effort (sprint) -> cheer (Enter!)
    // Zero periodic blink timer in idle so peripheral vision stays 100% distraction-free!
    if (nextPose === 'idle' || nextPose === 'peek') {
      this._setSprite('idle');
    } else if (nextPose === 'focus' || nextPose === 'typing') {
      this._setSprite('work');
    } else if (nextPose === 'sweat') {
      this._setSprite('effort');
    } else if (nextPose === 'cheer') {
      this._setSprite('cheer');
    } else if (nextPose === 'sleep') {
      this._setSprite('sleep');
    } else if (nextPose === 'pet') {
      this._setSprite('pet');
    } else if (nextPose === 'eat') {
      const ch = this._getChar();
      const dedicatedKey = `eat_${this._activeTreat}`;
      if (ch.sprites[dedicatedKey]) {
        this._setSprite(dedicatedKey);
        this.sceneEl.classList.add('is-eat-classic');
        if (this.treatPropEl) {
          this.treatPropEl.classList.add('hidden');
          this.treatPropEl.innerHTML = '';
        }
      } else {
        this._setSprite('pet');
        if (this.treatPropEl) {
          this.treatPropEl.innerHTML = buildTreatPropSvg(this._activeTreat);
          this.treatPropEl.classList.remove('hidden');
        }
      }
    } else if (nextPose === 'tea') {
      this._setSprite('tea');
    } else if (nextPose === 'fish') {
      this._setSprite('fish');
    } else if (nextPose === 'phone') {
      this._setSprite('phone');
    } else if (nextPose === 'startled') {
      this._setSprite('startled');
    }
  }

  setCharacter(charId) {
    if (!DESK_CHARACTERS[charId]) return;
    this.charId = charId;
    this._preloadCoreForChar(this.charId);
    this._applyCharacterVisuals();
  }

  _restPose() {
    if (this.powerSave) return 'sleep';
    return this.focusActive ? 'focus' : 'idle';
  }

  /**
   * 🌙 P0.1: 省电休眠联动工位模式（直接趴桌打盹并暂停后台空闲轮询，零 CPU 占用）
   */
  setPowerSave(enabled) {
    this.powerSave = Boolean(enabled);
    this.xmasSnowEl?.classList.toggle('hidden', !this.christmasMode || this.powerSave);
    if (!this.active) return;
    if (this.powerSave) {
      this._clearXmasTrio();
      clearInterval(this._idlePollInterval);
      this._idlePollInterval = null;
      this._clearSeqTimers();
      clearTimeout(this._typingResetTimer);
      clearTimeout(this._sweatEndTimer);
      clearTimeout(this._cheerTimer);
      clearTimeout(this._petTimer);
      clearTimeout(this._eatTimer);
      this.busySequence = false;
      this.petHandEl.classList.add('hidden');
      this._setCallout('');
      this._setPoseState('sleep');
    } else {
      this._lastActivityMs = Date.now();
      this._setCallout('');
      this._setPoseState(this._restPose());
      this.triggerGentleBlink(200, 0);
      this._startIdleMonitor();
    }
  }

  /**
   * 📖 P0.2: 番茄专注钟联动工位模式（专注期间保持认真工作姿态，屏蔽自动摸鱼与偷玩手机）
   */
  setFocusActive(active) {
    this.focusActive = Boolean(active);
    if (!this.active || this.busySequence || this.powerSave) return;
    if (this.focusActive) {
      if (this.pose === 'fish' || this.pose === 'phone' || this.pose === 'tea' || this.pose === 'sleep' || this.pose === 'idle') {
        this._setCallout('');
        this._setPoseState('focus');
      }
    } else if (this.pose === 'focus') {
      this._setPoseState('idle');
    }
  }

  /**
   * 🎉 P0.4: 通用开心欢呼联动（专注完成 / 抽签 / 拍板做决定 / 完成今日小事 / 敲键里程碑）
   */
  triggerCheer(speech = null, callout = '') {
    if (!this.active || this.busySequence || this.powerSave) return;
    this._lastActivityMs = Date.now();
    this._breakCooldownUntilMs = Date.now() + 18000;
    clearTimeout(this._cheerTimer);
    clearTimeout(this._typingResetTimer);
    this._setPoseState('cheer');
    if (callout) {
      this._setCallout(callout, 'is-clap');
    }
    if (speech) {
      this.cb.onSay?.(speech, 2400);
    }
    this.cb.onSpawnBurst?.('sparkle', 6, 0, -104);
    this.cb.onSpawnBurst?.('heart', 4, 0, -96);
    this._cheerTimer = setTimeout(() => {
      if (this.pose === 'cheer') {
        this._setPoseState(this._restPose());
        if (callout) this._setCallout('');
      }
    }, 2400);
  }

  activate(charId = null, playEntrance = true) {
    if (charId && DESK_CHARACTERS[charId]) {
      this.charId = charId;
    }
    this.active = true;
    this.rootEl.classList.remove('hidden');
    this._preloadCoreForChar(this.charId);
    this._syncScale();
    this._applyCharacterVisuals();
    this._lastActivityMs = Date.now();
    if (this.powerSave) {
      this._setPoseState('sleep');
      this._setCallout('');
      return;
    }
    this._startIdleMonitor();

    if (playEntrance) {
      this.playPeekEntrance();
    } else {
      this._setPoseState(this._restPose());
      this._setCallout('');
    }
  }

  deactivate() {
    this.active = false;
    this.busySequence = false;
    this._clearSeqTimers();
    this._clearBlinkTimers();
    this._clearXmasTrio();
    clearTimeout(this._typingResetTimer);
    clearTimeout(this._sweatEndTimer);
    clearTimeout(this._cheerTimer);
    clearTimeout(this._petTimer);
    clearTimeout(this._eatTimer);
    clearTimeout(this._mouseWiggleTimer);
    if (this.treatPropEl) {
      this.treatPropEl.classList.add('hidden');
      this.treatPropEl.innerHTML = '';
    }
    clearTimeout(this.pawL?._tapTimer);
    clearTimeout(this.pawR?._tapTimer);
    for (const { el } of this._keyElMap.values()) {
      clearTimeout(el._litTimer);
      el.classList.remove('is-lit');
    }
    for (const el of this.projEls) {
      clearTimeout(el._projTimer);
      el.classList.remove('is-pop-a', 'is-pop-b');
    }
    this._keyTimestamps.length = 0;
    clearInterval(this._idlePollInterval);
    this._idlePollInterval = null;
    this._idleChecking = false;
    this._setCallout('');
    this.petHandEl.classList.add('hidden');
    this.partnerWrap.classList.add('hidden');
    this.rootEl.classList.add('hidden');
  }

  /**
   * 🎬 开机「粗现」仪式感入场：先从键盘后探出小脑袋和小爪子，然后丝滑弹入转椅开工！
   */
  playPeekEntrance() {
    if (!this.active) return;
    this._clearSeqTimers();
    this.busySequence = true;
    this.partnerWrap.classList.add('hidden');
    this.petHandEl.classList.add('hidden');
    this._setPoseState('peek');
    this._setCallout('');
    this.sceneEl.classList.remove('peek-pop');
    void this.sceneEl.offsetWidth;

    this._after(80, () => {
      this.sceneEl.classList.add('peek-pop');
      this._setCallout('粗现', 'is-pop');
      this.cb.onSound?.('chirp');
    });

    this._after(1050, () => {
      this.sceneEl.classList.remove('peek-pop');
      this.busySequence = false;
      this._setPoseState(this._restPose());
    });

    this._after(1750, () => {
      if (this.pose === 'idle') this._setCallout('');
    });
  }

  /**
   * ⌨️ 实时敲键响应：点亮对应 3D 键帽 + 弹出粉/蓝光投影 + 小手交替敲击 + 高频连击爆汗！
   */
  handleKeyPress(keyLabel = '✦', zone = 'mid') {
    if (!this.active || this.busySequence || this.powerSave) return;
    const now = Date.now();
    const wasResting =
      this.pose === 'sleep' ||
      this.pose === 'fish' ||
      this.pose === 'phone' ||
      this.pose === 'tea';
    this._lastActivityMs = now;

    // Wake up startled if sleeping or slacking!
    if (wasResting) {
      this._wakeUpStartled();
    }

    const norm = String(keyLabel || '✦').toUpperCase();
    const isEnterCelebrate = norm === '↵' && this._typedSinceEnter >= 4;
    if (norm === '↵') {
      this._typedSinceEnter = 0;
    } else {
      this._typedSinceEnter += 1;
    }
    this._typingBurstCount += 1;

    // Track rolling 1.4s sprint speed for brief, cute high-APM effort+sweat burst!
    this._keyTimestamps.push(now);
    const cutoff = now - 1400;
    while (this._keyTimestamps.length && this._keyTimestamps[0] < cutoff) {
      this._keyTimestamps.shift();
    }
    const apmNow = Math.round((this._keyTimestamps.length / 1.4) * 60);
    this.cb.onKeyMetric?.(zone, apmNow);
    const isSprint = this._keyTimestamps.length >= 11;

    if (this.pose === 'eat' && now - this._eatStartedAtMs < 1400) {
      return;
    }

    if (!wasResting && this.pose !== 'pet') {
      if (isEnterCelebrate && this.pose !== 'sweat') {
        clearTimeout(this._cheerTimer);
        this._setPoseState('cheer');
        this._setCallout('');
        this._cheerTimer = setTimeout(() => {
          if (this.pose === 'cheer') {
            this._setPoseState(this._restPose());
          }
        }, 620);
      } else if (isSprint && this.pose !== 'sweat' && now >= this._sweatCooldownUntilMs) {
        clearTimeout(this._cheerTimer);
        this._setPoseState('sweat');
        this._setCallout('');
        this._sweatCooldownUntilMs = now + 12000;
        clearTimeout(this._sweatEndTimer);
        this._sweatEndTimer = setTimeout(() => {
          if (this.pose === 'sweat') {
            const recentlyTyped = Date.now() - this._lastActivityMs < 450;
            this._setPoseState(recentlyTyped ? 'typing' : this._restPose());
          }
        }, 1750);
      } else if (this.pose !== 'sweat') {
        clearTimeout(this._cheerTimer);
        this._setPoseState('typing');
        this._setCallout('');
      }
    }

    // Alternate / zone-matched typing paws
    let useLeft = zone === 'left';
    if (zone === 'mid') {
      this._altPaw = 1 - this._altPaw;
      useLeft = this._altPaw === 0;
    }
    if (!this.sceneEl.classList.contains('is-xmas-trio')) {
      this._tapPaw(useLeft ? this.pawL : this.pawR);
    }

    // Light up cached SVG keycap + launch 3D glowing projection (ZERO forced layout reflows!)
    let keyInfo = this._keyElMap.get(norm);
    if (!keyInfo) {
      const fallbacks =
        zone === 'left'
          ? ['A', 'S', 'D', 'F', 'E', 'W']
          : zone === 'right'
            ? ['J', 'K', 'L', 'I', 'O', '↵']
            : ['SPACE', 'G', 'H', 'T', 'N'];
      const pick = fallbacks[Math.floor(Math.random() * fallbacks.length)];
      keyInfo = this._keyElMap.get(pick);
    }
    if (keyInfo) {
      const { el: keyEl, x, y } = keyInfo;
      keyEl.classList.add('is-lit');
      clearTimeout(keyEl._litTimer);
      keyEl._litTimer = setTimeout(() => keyEl.classList.remove('is-lit'), 160);
      this._launchKeyProjection(norm === 'SPACE' ? '␣' : norm, x, y);
    }

    clearTimeout(this._typingResetTimer);
    this._typingResetTimer = setTimeout(() => {
      const hadBurst = this._typingBurstCount >= 3;
      this._typingBurstCount = 0;
      if (this.pose === 'typing' || this.pose === 'sweat') {
        clearTimeout(this._sweatEndTimer);
        this._setPoseState(this._restPose());
        if (hadBurst && !this.focusActive) {
          this.triggerGentleBlink(180, 4500);
        }
      }
    }, 680);
  }

  _tapPaw(pawEl) {
    if (!pawEl) return;
    pawEl.classList.add('is-tap');
    clearTimeout(pawEl._tapTimer);
    pawEl._tapTimer = setTimeout(() => pawEl.classList.remove('is-tap'), 105);
  }

  _launchKeyProjection(text, svgX, svgY) {
    const el = this.projEls[this._projPoolIdx];
    this._projPoolIdx = (this._projPoolIdx + 1) % this.projEls.length;
    if (!el) return;
    // Alternate two identical animation classes (is-pop-a / is-pop-b) -> restarts animation with 0 forced reflow!
    const useA = !el.classList.contains('is-pop-a');
    const drift = ((Math.random() - 0.5) * 14).toFixed(1);
    el.textContent = text;
    el.style.left = `${svgX.toFixed(1)}px`;
    el.style.top = `${(svgY - 4).toFixed(1)}px`;
    el.style.setProperty('--proj-dx', `${drift}px`);
    el.classList.remove('is-pop-a', 'is-pop-b');
    el.classList.add(useA ? 'is-pop-a' : 'is-pop-b');
    clearTimeout(el._projTimer);
    el._projTimer = setTimeout(() => el.classList.remove('is-pop-a', 'is-pop-b'), 560);
  }

  /**
   * 🖱️ 全局鼠标点击微联动
   */
  handleMouseClick(button = 'left') {
    if (!this.active || this.busySequence || this.powerSave) return;
    const wasResting =
      this.pose === 'sleep' ||
      this.pose === 'fish' ||
      this.pose === 'phone' ||
      this.pose === 'tea';
    this._lastActivityMs = Date.now();
    this.cb.onMouseMetric?.(button);
    if (wasResting) {
      this._wakeUpStartled();
    }

    const btnEl = button === 'right' ? this.mouseBtnR : this.mouseBtnL;
    if (btnEl) {
      btnEl.classList.add('is-clicked');
      clearTimeout(btnEl._mTimer);
      btnEl._mTimer = setTimeout(() => btnEl.classList.remove('is-clicked'), 160);
    }
    if (this.mouseSvg) {
      this.mouseSvg.classList.add('is-wiggle');
      clearTimeout(this._mouseWiggleTimer);
      this._mouseWiggleTimer = setTimeout(
        () => this.mouseSvg.classList.remove('is-wiggle'),
        190
      );
    }
  }

  _wakeUpStartled() {
    this._setPoseState('startled');
    this._setCallout('！', 'is-alert');
    this.cb.onSound?.('squeak');
    this._breakCooldownUntilMs = Date.now() + 18000;
    this._after(520, () => {
      if (this.pose === 'startled') {
        this._setPoseState(this._restPose());
        this._setCallout('');
      }
    });
  }

  /**
   * 🖐️ 治愈揉头手动画
   */
  triggerHeadPet() {
    if (!this.active || this.busySequence) return;
    this._lastActivityMs = Date.now();
    this._breakCooldownUntilMs = Date.now() + 15000;
    this._setPoseState('pet');
    this._setCallout('');
    this.petHandEl.classList.remove('hidden', 'is-stroking');
    void this.petHandEl.offsetWidth;
    this.petHandEl.classList.add('is-stroking');

    this.cb.onSpawnBurst?.('heart', 4, 0, -108);
    this.cb.onSound?.('chirp');

    clearTimeout(this._petTimer);
    this._petTimer = setTimeout(() => {
      this.petHandEl.classList.add('hidden');
      this.petHandEl.classList.remove('is-stroking');
      if (this.pose === 'pet') {
        this._setPoseState(this._restPose());
      }
    }, 2200);
  }

  /**
   * 🍰 工位投喂零食动画（吉伊专属手绘进食立绘 / 小八手绘零食道具 + 软萌嚼嚼动效 + 热气蒸汽）
   */
  triggerFeedTreat(treatKey = 'cake') {
    if (!this.active || this.busySequence) return;
    const key = TREAT_CALLOUTS[treatKey] ? treatKey : 'cake';
    const now = Date.now();
    this._lastActivityMs = now;
    this._eatStartedAtMs = now;
    this._breakCooldownUntilMs = now + 30000;
    this._activeTreat = key;

    clearTimeout(this._petTimer);
    clearTimeout(this._cheerTimer);
    clearTimeout(this._sweatEndTimer);
    clearTimeout(this._typingResetTimer);
    clearTimeout(this._eatTimer);
    this.petHandEl.classList.add('hidden');
    this.petHandEl.classList.remove('is-stroking');

    this._setPoseState('eat');
    this._setCallout(TREAT_CALLOUTS[key], 'is-eat');

    const ch = this._getChar();
    const xmasSpeechMap = {
      gingerbread: '🍪 糖霜姜饼人脆脆甜甜♪',
      milk: '☕ 棉花糖热可可暖呼呼♪',
      cake: '🍰 圣诞草莓糕好甜呀♪',
      ramen: '🍜 冬夜吸溜热拉面太幸福啦♪',
    };
    const speech =
      (this.christmasMode && xmasSpeechMap[key]) ||
      ch.treatSpeech?.[key] ||
      '嚼嚼…好吃♪';
    this.cb.onSay?.(speech, 2400);
    this.cb.onSpawnBurst?.('heart', 4, 0, -106);
    this.cb.onSound?.('munch');

    this._eatTimer = setTimeout(() => {
      this._eatTimer = null;
      if (this.pose === 'eat') {
        this._setPoseState(this._restPose());
        this._setCallout('');
        if (!this.focusActive) {
          this.triggerGentleBlink(220, 0);
        }
      }
    }, 5800);
  }

  /**
   * ☕ 喝热茶（吉伊） / 🧋 吸珍珠奶茶（小八）
   */
  triggerTeaBreak(manual = false) {
    if (!this.active || this.busySequence) return;
    const ch = this._getChar();
    this._setPoseState('tea');
    this._setCallout(this.christmasMode ? '热可可♪' : ch.teaText, 'is-sip');
    if (manual) {
      this.cb.onSay?.(
        this.christmasMode ? '☕ 圣诞茶歇！抿一口棉花糖热可可暖暖手♪' : ch.teaSpeech,
        2000
      );
      this.cb.onSound?.('chirp');
    }
    this._breakCooldownUntilMs = Date.now() + 35000;
    this._after(6500, () => {
      if (this.pose === 'tea') {
        this._setPoseState(this._restPose());
        this._setCallout('');
      }
    });
  }

  /**
   * 🐟 转椅摸鱼「摸鱼中…」
   */
  triggerSlackFish(manual = false) {
    if (!this.active || this.busySequence) return;
    const ch = this._getChar();
    this._setPoseState('fish');
    this._setCallout(this.christmasMode ? '圣诞摸鱼…' : '摸鱼中…', 'is-vertical');
    if (manual) {
      this.cb.onSay?.(
        this.christmasMode ? '❄️ 圣诞摸鱼中…看看窗外飘雪歇一会儿♪' : ch.fishSpeech,
        2200
      );
      this.cb.onSound?.('chirp');
    }
  }

  /**
   * 📱 左右放风 · 偷偷玩手机
   */
  triggerSneakPhone(manual = false) {
    if (!this.active || this.busySequence) return;
    const ch = this._getChar();
    this._setPoseState('phone');
    this._setCallout('👀', 'is-sneak');
    if (manual) {
      this.cb.onSay?.(ch.phoneSpeech, 2200);
      this.cb.onSound?.('chirp');
    }
  }

  /**
   * 💤 趴桌打盹
   */
  triggerDeskSleep(manual = false) {
    if (!this.active || this.busySequence) return;
    this._setPoseState('sleep');
    this._setCallout('');
    if (manual) {
      this.cb.onSay?.('趴一会儿…敲键盘就会醒哦 zZz', 2200);
    }
  }

  /**
   * 🤝 4.4s 吉伊 ↔ 小八 ↔ 乌萨奇 击掌交接换班完整动画（专属粉/蓝/奶油黄转椅与键盘无缝切换！）
   */
  triggerShiftHandoff(targetCharId = null) {
    if (!this.active || this.busySequence) return;
    this._clearSeqTimers();
    this._clearXmasTrio();
    this.busySequence = true;
    this._lastActivityMs = Date.now();
    this._breakCooldownUntilMs = Date.now() + 25000;
    this.petHandEl.classList.add('hidden');

    const prevChar = this._getChar();
    let nextId = targetCharId && DESK_CHARACTERS[targetCharId] && targetCharId !== this.charId
      ? targetCharId
      : DESK_CHAR_ORDER[(DESK_CHAR_ORDER.indexOf(this.charId) + 1) % DESK_CHAR_ORDER.length];
    const nextChar = DESK_CHARACTERS[nextId];

    // Prepare incoming partner sprite on the left (matching Christmas costume if enabled)
    this.partnerImg.src =
      (this.christmasMode && getXmasDeskStandSprite(nextId)) ||
      nextChar.sprites.stand;
    this.partnerWrap.classList.remove('hidden', 'phase-enter', 'phase-clap', 'phase-sit');
    this.sceneEl.classList.remove('ho-prep', 'ho-clap', 'ho-swap', 'ho-settle');

    this._setPoseState('handoff');
    this.charImg.src =
      (this.christmasMode && getXmasDeskStandSprite(this.charId)) ||
      prevChar.sprites.stand;
    this.xmasAccEl?.classList.add('hidden');
    this._setCallout('');

    // Phase 1 (0.05s): Outgoing pet hops off chair toward center; chair glides right; keyboard lowers gently
    this._after(50, () => {
      this.sceneEl.classList.add('ho-prep');
      this.partnerWrap.classList.remove('hidden');
      void this.partnerWrap.offsetWidth;
      this.partnerWrap.classList.add('phase-enter');
    });

    // Phase 2 (1.15s): HIGH-FIVE CLAP!! Golden sparkles + hearts + "拍!!" callout!
    this._after(1150, () => {
      this.sceneEl.classList.add('ho-clap');
      this.partnerWrap.classList.add('phase-clap');
      this._setCallout('拍!!', 'is-clap');
      this.cb.onSpawnBurst?.('sparkle', 8, -4, -98);
      this.cb.onSpawnBurst?.('heart', 5, -4, -92);
      this.cb.onSound?.('chime');
    });

    // Phase 3 (2.15s): Outgoing pet exits left waving; chair morphs to incoming partner's pastel theme!
    this._after(2150, () => {
      this._setCallout('');
      this.sceneEl.classList.add('ho-swap');
      this.partnerWrap.classList.add('phase-sit');
      // Switch chair & keyboard theme seamlessly right as incoming partner climbs in!
      this.sceneEl.classList.remove(prevChar.themeClass);
      this.sceneEl.classList.add(nextChar.themeClass);
    });

    // Phase 4 (3.35s): Incoming partner settles in seat, keyboard rises back up!
    this._after(3350, () => {
      this.charId = nextId;
      this._setSprite('idle');
      this.partnerWrap.classList.add('hidden');
      this.partnerWrap.classList.remove('phase-enter', 'phase-clap', 'phase-sit');
      this.sceneEl.classList.remove('ho-prep', 'ho-clap', 'ho-swap');
      this.sceneEl.classList.add('ho-settle');
      this.cb.onCharChanged?.(nextId);
      const xmasHandoffMap = {
        chiikawa: '🎄 圣诞吉伊回来陪你敲键盘啦♪',
        hachiware: '🎄 圣诞小八来接班过节啦♪',
        usagi: '🎄 垂耳圣诞乌萨奇：呀哈!! 换我值班♪',
      };
      this.cb.onSay?.(
        (this.christmasMode && xmasHandoffMap[nextId]) || nextChar.handoffLine,
        2200
      );
      this.cb.onSound?.('chirp');
    });

    // Finish (4.1s): Ready to type!
    this._after(4100, () => {
      this.sceneEl.classList.remove('ho-settle');
      this.busySequence = false;
      this._setPoseState(this._restPose());
    });
  }

  /**
   * 🚪 蹬桌下班动画：一脚蹬开转椅潇洒滑出屏幕 + 手写大字「下班!!」
   * @param {boolean} stayGone - true when exiting app; false when demo/offwork celebration (returns gently after 3.2s)
   */
  triggerOffworkKick(stayGone = false) {
    if (!this.active) return;
    this._clearSeqTimers();
    this._clearXmasTrio();
    this.busySequence = true;
    this.petHandEl.classList.add('hidden');
    this.partnerWrap.classList.add('hidden');

    this._setPoseState('offwork');
    this._setSprite('effort');
    this.sceneEl.classList.remove('kick-go');
    void this.sceneEl.offsetWidth;

    this._after(140, () => {
      this.charImg.src =
        (this.christmasMode && getXmasDeskStandSprite(this.charId)) ||
        this._getChar().sprites.stand;
      this.xmasAccEl?.classList.add('hidden');
      this.sceneEl.classList.add('kick-go');
      this._setCallout('下班！', 'is-offwork');
      this.cb.onSpawnBurst?.('sparkle', 9, 0, -96);
      this.cb.onSound?.('chime');
    });

    if (!stayGone) {
      this._after(2900, () => {
        this.sceneEl.classList.remove('kick-go');
        this.busySequence = false;
        this.playPeekEntrance();
      });
    }
  }

  /**
   * Background natural worker rhythm (uses real OS idle seconds when on desktop!)
   */
  _startIdleMonitor() {
    clearInterval(this._idlePollInterval);
    this._idlePollInterval = setInterval(async () => {
      if (!this.active || this.busySequence || this.powerSave || this._idleChecking || document.hidden) return;
      this._idleChecking = true;
      try {
        const now = Date.now();
        let idleMs = now - this._lastActivityMs;
        if (this.cb.getOsIdleSecs) {
          const osIdleSec = await this.cb.getOsIdleSecs();
          if (!this.active || this.busySequence || this.powerSave) return;
          // If user moved mouse/typed globally even without Input Monitoring permission, sync!
          if (osIdleSec < 2.2) {
            if (
              this.pose === 'sleep' ||
              this.pose === 'fish' ||
              this.pose === 'phone'
            ) {
              this._lastActivityMs = now;
              this._wakeUpStartled();
              return;
            }
            this._lastActivityMs = now;
            idleMs = 0;
          } else {
            idleMs = Math.max(idleMs, osIdleSec * 1000);
          }
        }

        // During Pomodoro Focus, keep desk buddy focused (no automatic slacking, phone, or dozing!)
        if (this.focusActive) return;

        const hour = new Date().getHours();
        const isLateNight = hour >= 23 || hour < 6;

        // Deep idle (5 min daytime / 90s late night) -> doze off on keyboard
        if (idleMs >= (isLateNight ? 90000 : 300000)) {
          if (this.pose !== 'sleep') {
            this.triggerDeskSleep(false);
          }
          return;
        }

        // Long idle (2 min) -> swivel chair slacking ("摸鱼中…" or sneaky phone; pure Christmas skips phone!)
        if (idleMs >= 120000 && this.pose === 'idle') {
          if (this.christmasMode || Math.random() < 0.55) {
            this.triggerSlackFish(false);
          } else {
            this.triggerSneakPhone(false);
          }
          return;
        }

        // Short idle (25–45s) -> cozy tea / boba break
        if (
          idleMs >= this._nextBreakAfterMs &&
          now >= this._breakCooldownUntilMs &&
          this.pose === 'idle'
        ) {
          this._nextBreakAfterMs = 28000 + Math.random() * 18000;
          this.triggerTeaBreak(false);
        }
      } finally {
        this._idleChecking = false;
      }
    }, 5000);
  }
}
