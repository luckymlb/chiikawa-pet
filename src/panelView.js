import { applyDomI18n, getLang, setLang, t } from './i18n.js';
import { getOrDrawDailyFortune } from './pet/fortunes.js';
import {
  addTodayTodo,
  deleteTodayTodo,
  getDiarySummary,
  getOffworkStatus,
  loadTodayTodos,
  toggleTodayTodo,
} from './pet/diary.js';
import {
  APP_VERSION,
  getLatestRelease,
  markCurrentVersionSeen,
} from './pet/releases.js';

import {
  DECIDE_PRESETS,
  loadDecideCustom,
  parseDecideOptions,
  saveDecideCustom,
} from './pet/decideCard.js';

/**
 * Dedicated zero-CPU companion card window controller (`index.html?view=panel`).
 * Renders fortune / diary & 3-item todos / decision spinner / offwork setup
 * snugly beside Chiikawa with a hand-drawn manga pointer arrow — 0% flash on main pet!
 */
export function initPanelView(desktop) {
  document.documentElement.classList.add('is-panel-view');
  document.body.classList.add('is-panel-view');
  setLang(getLang());

  const stageEl = document.getElementById('pet-stage');
  const fortuneCard = document.getElementById('fortune-card');
  const fortuneRank = document.getElementById('fortune-rank');
  const fortuneStamp = document.getElementById('fortune-stamp');
  const fortuneTitle = document.getElementById('fortune-title');
  const fortuneDesc = document.getElementById('fortune-desc');
  const fortuneTip = document.getElementById('fortune-tip');
  const btnFortuneClose = document.getElementById('btn-fortune-close');
  const btnFortuneRedraw = document.getElementById('btn-fortune-redraw');

  const diaryCard = document.getElementById('diary-card');
  const tabDiaryStats = document.getElementById('tab-diary-stats');
  const tabDiaryTodos = document.getElementById('tab-diary-todos');
  const todoCountBadge = document.getElementById('todo-count-badge');
  const diaryPaneStats = document.getElementById('diary-pane-stats');
  const diaryPaneTodos = document.getElementById('diary-pane-todos');
  const diaryTopTitle = document.getElementById('diary-top-title');
  const dsDays = document.getElementById('ds-days');
  const dsPets = document.getElementById('ds-pets');
  const dsTreats = document.getElementById('ds-treats');
  const dsWork = document.getElementById('ds-work');
  const dsKeys = document.getElementById('ds-keys');
  const dsClicks = document.getElementById('ds-clicks');
  const dsApm = document.getElementById('ds-apm');
  const diaryOffwork = document.getElementById('diary-offwork');
  const diaryBadges = document.getElementById('diary-badges');
  const diaryBadgeHint = document.getElementById('diary-badge-hint');
  const btnDiaryClose = document.getElementById('btn-diary-close');
  const todoListEl = document.getElementById('todo-list');
  const todoForm = document.getElementById('todo-form');
  const todoInput = document.getElementById('todo-input');
  const todoFullHint = document.getElementById('todo-full-hint');

  const decideCard = document.getElementById('decide-card');
  const btnDecideClose = document.getElementById('btn-decide-close');
  const decideInput = document.getElementById('decide-input');
  const decideResult = document.getElementById('decide-result');
  const btnDecideSpin = document.getElementById('btn-decide-spin');

  const offworkCard = document.getElementById('offwork-card');
  const offworkInput = document.getElementById('offwork-input');
  const offworkStatus = document.getElementById('offwork-status');
  const btnOffworkClose = document.getElementById('btn-offwork-close');
  const btnOffworkSave = document.getElementById('btn-offwork-save');
  const btnOffworkClear = document.getElementById('btn-offwork-clear');

  const whatsnewCard = document.getElementById('whatsnew-card');
  const wnBadge = document.getElementById('wn-badge');
  const wnSub = document.getElementById('wn-sub');
  const wnPageTitle = document.getElementById('wn-page-title');
  const wnList = document.getElementById('wn-list');
  const wnTryRow = document.getElementById('wn-try-row');
  const wnDots = document.getElementById('wn-dots');
  const btnWnClose = document.getElementById('btn-wn-close');
  const btnWnPrev = document.getElementById('btn-wn-prev');
  const btnWnNext = document.getElementById('btn-wn-next');

  let activeDiaryTab = 'stats';
  let activeDecidePreset = 'lunch';
  let decideSpinTimer = null;
  let decideSpinning = false;
  let currentOffworkTime = null;
  let wnPageIdx = 0;
  let wnFromVersion = null;

  function hideAll() {
    fortuneCard.classList.add('hidden');
    diaryCard.classList.add('hidden');
    decideCard.classList.add('hidden');
    offworkCard.classList.add('hidden');
    whatsnewCard.classList.add('hidden');
  }

  function closePanel() {
    clearTimeout(decideSpinTimer);
    decideSpinning = false;
    hideAll();
    desktop.closeCardPanel();
  }

  function renderFortune(f, shake = false) {
    fortuneRank.textContent = t(f.rank);
    fortuneStamp.textContent = t(f.stamp);
    fortuneTitle.textContent = t(f.title);
    fortuneDesc.textContent = t(f.desc);
    fortuneTip.textContent = t(f.tip || '今日宜：摸摸吉伊保持好心情');
    fortuneCard.classList.remove('hidden');
    if (shake) {
      fortuneCard.classList.remove('is-shaking');
      void fortuneCard.offsetWidth;
      fortuneCard.classList.add('is-shaking');
    }
  }

  function switchDiaryTab(tab) {
    activeDiaryTab = tab === 'todos' ? 'todos' : 'stats';
    tabDiaryStats.classList.toggle('is-active', activeDiaryTab === 'stats');
    tabDiaryTodos.classList.toggle('is-active', activeDiaryTab === 'todos');
    diaryPaneStats.classList.toggle('hidden', activeDiaryTab !== 'stats');
    diaryPaneTodos.classList.toggle('hidden', activeDiaryTab !== 'todos');
  }

  function renderTodoList(items = loadTodayTodos()) {
    const doneCount = items.filter((i) => i.done).length;
    todoCountBadge.textContent = items.length ? ` ${doneCount}/${items.length}` : '';

    if (items.length === 0) {
      todoListEl.innerHTML = `<div class="todo-empty">${t('今天还没有小事，写 1–3 件吧♪')}</div>`;
    } else {
      todoListEl.innerHTML = items
        .map(
          (item) => `
          <div class="todo-item${item.done ? ' is-done' : ''}" data-id="${item.id}">
            <button class="todo-check" type="button" title="${t('标记完成')}">${item.done ? '✓' : ''}</button>
            <span class="todo-text">${item.text.replace(/[<>&"]/g, '')}</span>
            <button class="todo-del" type="button" title="${t('删除')}">×</button>
          </div>`
        )
        .join('');
    }
    const isFull = items.length >= 3;
    todoForm.classList.toggle('hidden', isFull);
    todoFullHint.classList.toggle('hidden', !isFull);
  }

  function renderDiary(offworkTime, initialTab = null) {
    if (initialTab === 'todos' || initialTab === 'stats') {
      activeDiaryTab = initialTab;
    }
    currentOffworkTime = offworkTime || null;
    const s = getDiarySummary();
    diaryTopTitle.textContent = t(s.topTitle);
    dsDays.textContent = t(`${s.days}天`);
    dsPets.textContent = String(s.pets);
    dsTreats.textContent = String(s.treats);
    dsWork.textContent = `${s.focusSessions}/${s.weedsPulled}`;
    if (dsKeys) dsKeys.textContent = String(s.todayKeys || 0);
    if (dsClicks) dsClicks.textContent = String(s.todayClicks || 0);
    if (dsApm) dsApm.textContent = String(s.peakApm || 0);

    const ow = getOffworkStatus(currentOffworkTime);
    if (ow) {
      diaryOffwork.textContent = `🌇 ${t(ow.shortText)}`;
      diaryOffwork.classList.remove('hidden');
    } else {
      diaryOffwork.classList.add('hidden');
    }

    diaryBadges.innerHTML = s.badges
      .map(
        (b) =>
          `<button class="d-badge${b.unlocked ? '' : ' is-locked'}" type="button" data-progress="${t(b.progress)}">${t(b.label)}</button>`
      )
      .join('');
    diaryBadgeHint.textContent = t('轻点或悬停徽章查看解锁进度');
    renderTodoList();
    switchDiaryTab(activeDiaryTab);
    diaryCard.classList.remove('hidden');
  }

  function renderDecide() {
    clearTimeout(decideSpinTimer);
    decideSpinning = false;
    decideInput.value = loadDecideCustom(activeDecidePreset);
    decideResult.textContent = t('点下面让吉伊帮你拍板♪');
    decideResult.classList.remove('is-winner');
    decideCard.classList.remove('hidden');
  }

  function renderOffwork(offworkTime) {
    currentOffworkTime = offworkTime || null;
    offworkInput.value = currentOffworkTime || '18:00';
    if (currentOffworkTime) {
      const st = getOffworkStatus(currentOffworkTime);
      offworkStatus.textContent = st
        ? t(`已开启 (${currentOffworkTime}) · ${st.text}`)
        : t(`已设 ${currentOffworkTime}`);
      btnOffworkClear.classList.remove('hidden');
    } else {
      offworkStatus.textContent = t('未开启（默认静默）');
      btnOffworkClear.classList.add('hidden');
    }
    offworkCard.classList.remove('hidden');
  }

  function renderWhatsNew(fromVersion = null, pageIndex = 0) {
    const rel = getLatestRelease();
    wnFromVersion = fromVersion !== undefined ? fromVersion : wnFromVersion;
    wnPageIdx = Math.max(0, Math.min(rel.pages.length - 1, pageIndex));
    const page = rel.pages[wnPageIdx];

    wnBadge.textContent = t(`✨ ${rel.badge}`);
    wnSub.textContent =
      wnFromVersion && wnFromVersion !== APP_VERSION
        ? t(`已从 v${wnFromVersion} 升级至 v${APP_VERSION}`)
        : t(`当前版本 v${APP_VERSION} · 新增玩法一览`);
    wnPageTitle.textContent = t(page.title);

    wnList.innerHTML = page.items
      .map(
        (it) => `
        <div class="wn-item">
          <span class="wn-icon">${it.icon}</span>
          <div class="wn-body">
            <div class="wn-name">${t(it.name)}</div>
            <div class="wn-desc">${t(it.desc)}</div>
          </div>
        </div>`
      )
      .join('');

    wnTryRow.innerHTML = page.actions
      .map(
        (act) =>
          `<button class="wn-try-btn" type="button" data-action="${act.type}">${
            act.type === 'whatsnew-try-lang' && getLang() === 'zh-TW' ? '🌐 切回简体' : t(act.label)
          }</button>`
      )
      .join('');

    wnDots.innerHTML = rel.pages
      .map(
        (_, i) =>
          `<span class="g-dot${i === wnPageIdx ? ' is-active' : i < wnPageIdx ? ' is-done' : ''}"></span>`
      )
      .join('');

    btnWnPrev.classList.toggle('hidden', wnPageIdx === 0);
    btnWnNext.textContent = t(wnPageIdx === rel.pages.length - 1 ? '开始体验 ♪' : '下一页 →');
    whatsnewCard.classList.remove('hidden');
  }

  // Event listeners inside panel
  btnFortuneClose.addEventListener('click', closePanel);
  btnDiaryClose.addEventListener('click', closePanel);
  btnDecideClose.addEventListener('click', closePanel);
  btnOffworkClose.addEventListener('click', closePanel);
  btnWnClose.addEventListener('click', () => {
    markCurrentVersionSeen();
    closePanel();
  });

  btnWnPrev.addEventListener('click', () => {
    if (wnPageIdx > 0) renderWhatsNew(wnFromVersion, wnPageIdx - 1);
  });
  btnWnNext.addEventListener('click', () => {
    const rel = getLatestRelease();
    if (wnPageIdx < rel.pages.length - 1) {
      renderWhatsNew(wnFromVersion, wnPageIdx + 1);
    } else {
      markCurrentVersionSeen();
      desktop.sendPanelAction({ type: 'whatsnew-done' });
      closePanel();
    }
  });
  wnTryRow.addEventListener('click', (e) => {
    const btn = e.target.closest('.wn-try-btn');
    if (!btn) return;
    const type = btn.dataset.action;
    if (type === 'whatsnew-open-decide') {
      markCurrentVersionSeen();
      hideAll();
      renderDecide();
      return;
    }
    if (type === 'whatsnew-open-todos') {
      markCurrentVersionSeen();
      hideAll();
      renderDiary(currentOffworkTime, 'todos');
      return;
    }
    if (type === 'whatsnew-open-diary') {
      markCurrentVersionSeen();
      hideAll();
      renderDiary(currentOffworkTime, 'stats');
      return;
    }
    if (type === 'whatsnew-open-fortune') {
      markCurrentVersionSeen();
      hideAll();
      const f = getOrDrawDailyFortune(false);
      renderFortune(f, true);
      desktop.sendPanelAction({ type: 'fortune-redraw' });
      return;
    }
    desktop.sendPanelAction({ type, pageIndex: wnPageIdx });
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closePanel();
  });

  btnFortuneRedraw.addEventListener('click', () => {
    const f = getOrDrawDailyFortune(true);
    renderFortune(f, true);
    desktop.sendPanelAction({ type: 'fortune-redraw' });
  });

  tabDiaryStats.addEventListener('click', () => {
    renderDiary(currentOffworkTime);
    switchDiaryTab('stats');
  });
  tabDiaryTodos.addEventListener('click', () => {
    switchDiaryTab('todos');
    renderTodoList();
  });
  diaryBadges.addEventListener('mouseover', (e) => {
    const b = e.target.closest('.d-badge');
    if (b && b.dataset.progress) diaryBadgeHint.textContent = b.dataset.progress;
  });
  diaryBadges.addEventListener('click', (e) => {
    const b = e.target.closest('.d-badge');
    if (b && b.dataset.progress) diaryBadgeHint.textContent = b.dataset.progress;
  });

  todoForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const { items, added } = addTodayTodo(todoInput.value);
    if (added) {
      todoInput.value = '';
      renderTodoList(items);
    }
  });
  todoListEl.addEventListener('click', (e) => {
    const row = e.target.closest('.todo-item');
    if (!row) return;
    const id = row.dataset.id;
    if (e.target.closest('.todo-del')) {
      renderTodoList(deleteTodayTodo(id));
      return;
    }
    if (e.target.closest('.todo-check') || e.target.closest('.todo-text')) {
      const { items, completedNow } = toggleTodayTodo(id);
      renderTodoList(items);
      if (completedNow) {
        desktop.sendPanelAction({ type: 'todo-done' });
      }
    }
  });

  decideCard.querySelectorAll('.dec-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeDecidePreset = btn.dataset.preset || 'lunch';
      decideCard
        .querySelectorAll('.dec-preset')
        .forEach((b) => b.classList.toggle('is-active', b === btn));
      decideInput.value = loadDecideCustom(activeDecidePreset);
      decideResult.textContent = t('点下面让吉伊帮你拍板♪');
      decideResult.classList.remove('is-winner');
    });
  });

  btnDecideSpin.addEventListener('click', () => {
    if (decideSpinning) return;
    const raw = decideInput.value.trim() || DECIDE_PRESETS[activeDecidePreset];
    saveDecideCustom(activeDecidePreset, raw);
    const options = raw
      .split(/[,，、\s/]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (options.length === 0) return;

    decideSpinning = true;
    decideResult.classList.remove('is-winner');
    desktop.sendPanelAction({ type: 'decide-start' });

    const winner = options[Math.floor(Math.random() * options.length)];
    const totalSteps = 12;
    let step = 0;
    const nextTick = () => {
      step += 1;
      if (step < totalSteps) {
        const preview = options[(step + Math.floor(Math.random() * options.length)) % options.length];
        decideResult.textContent = `⚔️ ${preview}…`;
        decideSpinTimer = setTimeout(nextTick, 50 + step * 14);
      } else {
        decideSpinning = false;
        decideResult.textContent = t(`✨ 就选「${winner}」啦！`);
        decideResult.classList.add('is-winner');
        desktop.sendPanelAction({ type: 'decide-win', winner });
      }
    };
    clearTimeout(decideSpinTimer);
    nextTick();
  });

  offworkCard.querySelectorAll('.ow-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      offworkInput.value = btn.dataset.time;
      desktop.sendPanelAction({ type: 'offwork-saved', time: btn.dataset.time });
      closePanel();
    });
  });
  btnOffworkSave.addEventListener('click', () => {
    desktop.sendPanelAction({ type: 'offwork-saved', time: offworkInput.value || '18:00' });
    closePanel();
  });
  btnOffworkClear.addEventListener('click', () => {
    desktop.sendPanelAction({ type: 'offwork-saved', time: null });
    closePanel();
  });

  function applyPanelShow({ card, side, data }) {
    const payload = data || {};
    if (payload.lang) {
      setLang(payload.lang);
    }
    hideAll();
    stageEl.classList.toggle('side-left', side !== 'right');
    stageEl.classList.toggle('side-right', side === 'right');

    if (card === 'fortune') {
      renderFortune(payload.fortune || getOrDrawDailyFortune(false), false);
    } else if (card === 'diary') {
      renderDiary(payload.offworkTime || null, payload.tab || null);
    } else if (card === 'decide') {
      renderDecide();
    } else if (card === 'offwork') {
      renderOffwork(payload.offworkTime || null);
    } else if (card === 'whatsnew') {
      currentOffworkTime = payload.offworkTime || null;
      renderWhatsNew(payload.fromVersion || null, Number(payload.pageIndex) || 0);
    }
    applyDomI18n(document.body);
  }

  // Receive subsequent show requests while panel is warm (within 15s grace window)
  desktop.onPanelShow((evt) => {
    applyPanelShow(evt);
  });

  // Handshake for freshly spawned panel: flush DOM synchronously, then show window immediately!
  // (Never gate on requestAnimationFrame — macOS WKWebView suspends rAF while a window is hidden!)
  desktop.panelReady().then((initial) => {
    if (initial && initial.card) {
      applyPanelShow(initial);
      void document.body.offsetHeight;
      desktop.panelCommitShow();
    }
  });
}
