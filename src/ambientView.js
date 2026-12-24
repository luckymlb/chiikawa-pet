import xmasTopGarland from './assets/sprites/xmas/xmas_top_garland.png';
import xmasCornerSwag from './assets/sprites/xmas/xmas_corner_swag.png';
import xmasBottomSnowdrift from './assets/sprites/xmas/xmas_bottom_snowdrift.png';

/**
 * Dedicated Transparent Desktop Christmas Wonderland Overlay (?view=ambient) — Plan D.
 *
 * Pure DOM + Authentic Nagano Storybook Pine Garland, Cascading Corner Swags,
 * Bottom-Left Snowdrift & Gifts, Twinkling Warm Fairy Halos & Multi-Depth Snowfall:
 * - Zero JS animation frames (0% CPU)
 * - 100% click-through on macOS fullscreen; non-blocking top evergreen garland on Windows
 * - Destroyed immediately when turned OFF (0 MB memory when unused)
 */
export function initAmbientView() {
  document.documentElement.classList.add('is-ambient-window');
  document.body.classList.add('is-ambient-window');

  let lastSegCount = 0;
  let lastRibbon = null;

  function renderAmbient() {
    const vw = window.innerWidth || 1440;
    const isRibbonOnly = window.innerHeight < 160;
    // Repeat lush pine garland segments seamlessly across ultrawide/Retina monitors
    const segCount = Math.max(2, Math.ceil(vw / 560));
    if (segCount === lastSegCount && isRibbonOnly === lastRibbon) return;
    lastSegCount = segCount;
    lastRibbon = isRibbonOnly;

    let garlandSegments = '';
    for (let s = 0; s < segCount; s++) {
      garlandSegments += `
      <div class="amb-garland-seg">
        <img class="amb-garland-img" src="${xmasTopGarland}" alt="" draggable="false" />
        <span class="amb-twinkle t1"></span>
        <span class="amb-twinkle t2"></span>
        <span class="amb-twinkle t3"></span>
        <span class="amb-twinkle t4"></span>
        <span class="amb-twinkle t5"></span>
      </div>`;
    }

    let cornersMarkup = '';
    if (!isRibbonOnly) {
      cornersMarkup = `
      <img class="amb-corner-swag is-left" src="${xmasCornerSwag}" alt="" draggable="false" />
      <img class="amb-corner-swag is-right" src="${xmasCornerSwag}" alt="" draggable="false" />
      <img class="amb-bottom-snow" src="${xmasBottomSnowdrift}" alt="" draggable="false" />
    `;
    }

    let flakesMarkup = '';
    if (!isRibbonOnly) {
      const count = 26;
      for (let i = 0; i < count; i++) {
        const left = ((i * 3.85 + 1.8) % 97).toFixed(1);
        const isGold = i % 5 === 2;
        const size = isGold ? 5 + (i % 3) * 2 : 4 + (i % 4) * 2.2;
        const dur = (10.5 + (i % 7) * 2.1).toFixed(1);
        const delay = (-((i * 1.65) % 16)).toFixed(1);
        const drift = (i % 2 === 0 ? 1 : -1) * (16 + (i % 4) * 9);
        const opacity = (isGold ? 0.56 + (i % 3) * 0.14 : 0.52 + (i % 4) * 0.12).toFixed(2);
        flakesMarkup += `<span class="amb-flake${isGold ? ' is-gold' : ''}" style="left:${left}%;width:${size.toFixed(0)}px;height:${size.toFixed(0)}px;--amb-dur:${dur}s;--amb-delay:${delay}s;--amb-drift:${drift}px;--amb-op:${opacity};"></span>`;
      }
    }

    document.body.innerHTML = `
    <div class="ambient-root${isRibbonOnly ? ' is-ribbon' : ''}" aria-hidden="true">
      <div class="amb-garland-bar">${garlandSegments}</div>
      ${cornersMarkup}
      ${flakesMarkup ? `<div class="amb-snow-layer">${flakesMarkup}</div>` : ''}
    </div>
  `;
  }

  renderAmbient();

  // Adapt garland coverage automatically when moving between laptop and ultrawide external monitors!
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderAmbient, 140);
  });
}
