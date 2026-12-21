import { t } from '../i18n.js';

export const DECIDE_PRESETS = {
  lunch: '拉面, 轻食沙拉, 盖饭, 饺子, 烤肉, 汉堡',
  tea: '奶茶, 冰拿铁, 水果茶, 草莓蛋糕, 喝白水',
  buy: '买它！, 再想两天, 先加购物车, 省钱忍住！',
};

const DECIDE_STORAGE_KEY = 'chiikawa-decide-custom-v1';

export function loadDecideCustom(preset) {
  try {
    const saved = JSON.parse(localStorage.getItem(DECIDE_STORAGE_KEY) || '{}');
    if (saved[preset]) return saved[preset];
  } catch {
    // ignore
  }
  return t(DECIDE_PRESETS[preset] || DECIDE_PRESETS.lunch);
}

export function saveDecideCustom(preset, val) {
  try {
    const saved = JSON.parse(localStorage.getItem(DECIDE_STORAGE_KEY) || '{}');
    saved[preset] = val;
    localStorage.setItem(DECIDE_STORAGE_KEY, JSON.stringify(saved));
  } catch {
    // ignore
  }
}

export function parseDecideOptions(rawText) {
  return String(rawText || '')
    .split(/[,，、\s/]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
