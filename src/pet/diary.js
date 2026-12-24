/**
 * Cozy Companion Diary (📓 陪伴小本本), Daily 3-Item Mini-Todo (📝 今日小事),
 * Badge Progress & Unlock Detection, and Off-Work Countdown helper.
 */

const DIARY_KEY = 'chiikawa-companion-diary-v1';
const TODOS_KEY = 'chiikawa-daily-todos-v1';
const WORKER_STATS_KEY = 'chiikawa-worker-stats-v1';
const KEY_MILESTONES = [1000, 5000, 10000];

let _workerCache = null;
let _workerFlushTimer = null;

function loadRawWorkerStats() {
  const today = todayDateStr();
  if (_workerCache && _workerCache.date === today) {
    return _workerCache;
  }
  try {
    const parsed = JSON.parse(localStorage.getItem(WORKER_STATS_KEY) || '{}');
    const sameDay = parsed.date === today;
    _workerCache = {
      date: today,
      todayKeys: sameDay ? Number(parsed.todayKeys) || 0 : 0,
      todayClicks: sameDay ? Number(parsed.todayClicks) || 0 : 0,
      peakApm: sameDay ? Number(parsed.peakApm) || 0 : 0,
      totalKeys: Number(parsed.totalKeys) || 0,
      totalClicks: Number(parsed.totalClicks) || 0,
      celebratedToday: sameDay && Array.isArray(parsed.celebratedToday) ? parsed.celebratedToday : [],
    };
  } catch {
    _workerCache = {
      date: today,
      todayKeys: 0,
      todayClicks: 0,
      peakApm: 0,
      totalKeys: 0,
      totalClicks: 0,
      celebratedToday: [],
    };
  }
  return _workerCache;
}

export function flushWorkerStats() {
  clearTimeout(_workerFlushTimer);
  _workerFlushTimer = null;
  if (!_workerCache) return;
  try {
    localStorage.setItem(WORKER_STATS_KEY, JSON.stringify(_workerCache));
  } catch {
    // ignore
  }
}

function scheduleWorkerFlush() {
  if (_workerFlushTimer) return;
  _workerFlushTimer = setTimeout(flushWorkerStats, 2500);
}

/**
 * Records a live keystroke with batched localStorage persistence (zero typing jank!).
 * Returns { hitMilestone, unlockedTyperBadge } if a milestone or badge just triggered!
 */
export function recordWorkerKey(apmNow = 0) {
  const s = loadRawWorkerStats();
  const prevTotal = s.totalKeys;
  s.todayKeys += 1;
  s.totalKeys += 1;
  if (apmNow > s.peakApm) {
    s.peakApm = apmNow;
  }

  let hitMilestone = null;
  for (const m of KEY_MILESTONES) {
    if (s.todayKeys >= m && !s.celebratedToday.includes(m)) {
      s.celebratedToday.push(m);
      hitMilestone = m;
      break;
    }
  }

  const unlockedTyperBadge = prevTotal < 1000 && s.totalKeys >= 1000;
  if (hitMilestone || unlockedTyperBadge) {
    flushWorkerStats();
  } else {
    scheduleWorkerFlush();
  }
  return { hitMilestone, unlockedTyperBadge, todayKeys: s.todayKeys, totalKeys: s.totalKeys };
}

export function recordWorkerClick() {
  const s = loadRawWorkerStats();
  s.todayClicks += 1;
  s.totalClicks += 1;
  scheduleWorkerFlush();
}

export function getWorkerStats() {
  flushWorkerStats();
  const s = loadRawWorkerStats();
  return {
    todayKeys: s.todayKeys,
    todayClicks: s.todayClicks,
    peakApm: s.peakApm,
    totalKeys: s.totalKeys,
    totalClicks: s.totalClicks,
  };
}

export function todayDateStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function loadRawDiary() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DIARY_KEY) || '{}');
    return {
      activeDates: Array.isArray(parsed.activeDates) ? parsed.activeDates : [],
      pets: Number(parsed.pets) || 0,
      treats: Number(parsed.treats) || 0,
      focusSessions: Number(parsed.focusSessions) || 0,
      weedsPulled: Number(parsed.weedsPulled) || 0,
      fortunes: Number(parsed.fortunes) || 0,
      todosDone: Number(parsed.todosDone) || 0,
      luckyClovers: Number(parsed.luckyClovers) || 0,
      cameos: Number(parsed.cameos) || 0,
      xmasGifts: Number(parsed.xmasGifts) || 0,
    };
  } catch {
    return {
      activeDates: [],
      pets: 0,
      treats: 0,
      focusSessions: 0,
      weedsPulled: 0,
      fortunes: 0,
      todosDone: 0,
      luckyClovers: 0,
      cameos: 0,
      xmasGifts: 0,
    };
  }
}

function saveRawDiary(data) {
  try {
    localStorage.setItem(DIARY_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function buildBadges(d) {
  return [
    {
      id: 'meet',
      label: '🌱 初次相遇',
      unlocked: true,
      progress: '已解锁 ✓ · 和吉伊相遇啦',
    },
    {
      id: 'pet',
      label: '💕 摸头狂魔',
      unlocked: d.pets >= 10,
      progress: d.pets >= 10 ? `已解锁 ✓ · 累计摸头 ${d.pets} 次` : `摸头进度 ${d.pets}/10（还差 ${10 - d.pets} 次）`,
    },
    {
      id: 'cake',
      label: '🍰 甜品鉴赏家',
      unlocked: d.treats >= 5,
      progress: d.treats >= 5 ? `已解锁 ✓ · 累计投喂 ${d.treats} 次` : `投喂进度 ${d.treats}/5（还差 ${5 - d.treats} 次）`,
    },
    {
      id: 'weed',
      label: '🌿 除草5级搭档',
      unlocked: d.weedsPulled >= 10 || d.focusSessions >= 1,
      progress:
        d.weedsPulled >= 10 || d.focusSessions >= 1
          ? `已解锁 ✓ · 拔草 ${d.weedsPulled} / 专注 ${d.focusSessions}`
          : `拔草 ${d.weedsPulled}/10 或完成 1 次专注解锁`,
    },
    {
      id: 'luck',
      label: '✨ 欧皇认证',
      unlocked: d.fortunes >= 3,
      progress: d.fortunes >= 3 ? `已解锁 ✓ · 累计抽签 ${d.fortunes} 次` : `抽签进度 ${d.fortunes}/3（还差 ${3 - d.fortunes} 次）`,
    },
    {
      id: 'todo',
      label: '📝 行动小能手',
      unlocked: d.todosDone >= 3,
      progress: d.todosDone >= 3 ? `已解锁 ✓ · 搞定 ${d.todosDone} 件小事` : `完成小事 ${d.todosDone}/3（还差 ${3 - d.todosDone} 件）`,
    },
    {
      id: 'clover',
      label: '🍀 幸运四叶草',
      unlocked: d.luckyClovers >= 1,
      progress: d.luckyClovers >= 1 ? `已解锁 ✓ · 拔到 ${d.luckyClovers} 棵稀有草` : '拔草时偶遇闪光四叶草解锁',
    },
    {
      id: 'typer',
      label: '⌨️ 键盘冒烟打工人',
      unlocked: (d.totalKeys || 0) >= 1000,
      progress:
        (d.totalKeys || 0) >= 1000
          ? `已解锁 ✓ · 累计敲键 ${d.totalKeys} 次`
          : `工位敲键进度 ${d.totalKeys || 0}/1000（还差 ${Math.max(0, 1000 - (d.totalKeys || 0))} 次）`,
    },
    {
      id: 'xmas',
      label: '🎄 圣诞平安夜搭档',
      unlocked: (d.xmasGifts || 0) >= 1,
      progress:
        (d.xmasGifts || 0) >= 1
          ? `已解锁 ✓ · 已拆圣诞礼盒 ${d.xmasGifts} 次`
          : '开启圣诞限定并拆开 1 次圣诞礼盒解锁',
    },
  ];
}

export function touchDiaryToday() {
  const data = loadRawDiary();
  const today = todayDateStr();
  if (!data.activeDates.includes(today)) {
    data.activeDates.push(today);
    saveRawDiary(data);
  }
  return data;
}

/**
 * Records a diary counter increment and returns any newly unlocked badges!
 */
export function recordDiaryEvent(field, amount = 1) {
  const before = touchDiaryToday();
  const beforeUnlocked = new Set(buildBadges(before).filter((b) => b.unlocked).map((b) => b.id));

  const data = { ...before };
  if (typeof data[field] === 'number') {
    data[field] += amount;
    saveRawDiary(data);
  }

  const newlyUnlocked = buildBadges(data).filter((b) => b.unlocked && !beforeUnlocked.has(b.id));
  return { data, newlyUnlocked };
}

export function getDiarySummary() {
  const d = touchDiaryToday();
  const ws = getWorkerStats();
  const enriched = { ...d, totalKeys: ws.totalKeys };
  const days = Math.max(1, d.activeDates.length);
  const badges = buildBadges(enriched);

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const bestFriend = unlockedCount >= 5;
  const topTitle = bestFriend
    ? '🏆 吉伊最佳挚友'
    : [...badges].reverse().find((b) => b.unlocked)?.label || '🌱 初次相遇';

  return {
    days,
    pets: d.pets,
    treats: d.treats,
    focusSessions: d.focusSessions,
    weedsPulled: d.weedsPulled,
    fortunes: d.fortunes,
    todosDone: d.todosDone,
    luckyClovers: d.luckyClovers,
    todayKeys: ws.todayKeys,
    todayClicks: ws.todayClicks,
    peakApm: ws.peakApm,
    totalKeys: ws.totalKeys,
    topTitle,
    badges,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// DAILY 3-ITEM MINI TODO (📝 今日 3 件小事 — auto-refreshes cleanly each morning)
// ─────────────────────────────────────────────────────────────────────────────
export function loadTodayTodos() {
  const today = todayDateStr();
  try {
    const saved = JSON.parse(localStorage.getItem(TODOS_KEY) || 'null');
    if (saved && saved.date === today && Array.isArray(saved.items)) {
      return saved.items.slice(0, 3);
    }
  } catch {
    // ignore
  }
  return [];
}

function saveTodayTodos(items) {
  try {
    localStorage.setItem(
      TODOS_KEY,
      JSON.stringify({ date: todayDateStr(), items: items.slice(0, 3) })
    );
  } catch {
    // ignore
  }
}

export function addTodayTodo(text) {
  const clean = String(text || '').trim().slice(0, 26);
  const items = loadTodayTodos();
  if (!clean || items.length >= 3) return { items, added: false };
  const next = [...items, { id: String(Date.now()), text: clean, done: false }];
  saveTodayTodos(next);
  return { items: next, added: true };
}

export function toggleTodayTodo(id) {
  const items = loadTodayTodos();
  let completedNow = false;
  const next = items.map((item) => {
    if (item.id !== id) return item;
    const nextDone = !item.done;
    if (nextDone) completedNow = true;
    return { ...item, done: nextDone };
  });
  saveTodayTodos(next);
  return { items: next, completedNow };
}

export function deleteTodayTodo(id) {
  const next = loadTodayTodos().filter((item) => item.id !== id);
  saveTodayTodos(next);
  return next;
}

/**
 * Formats remaining time until user's daily off-work time ("HH:MM").
 */
export function getOffworkStatus(timeStr) {
  if (!timeStr || !/^\d{2}:\d{2}$/.test(timeStr)) return null;
  const [hh, mm] = timeStr.split(':').map(Number);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;

  const now = new Date();
  const target = new Date(now);
  target.setHours(hh, mm, 0, 0);

  const diffMs = target.getTime() - now.getTime();
  if (diffMs <= 0) {
    return {
      isDone: true,
      justReached: diffMs > -65000,
      text: '今天已经下班啦♪',
      shortText: '已下班',
    };
  }

  const totalMin = Math.ceil(diffMs / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return {
    isDone: false,
    justReached: false,
    text: h > 0 ? `距下班还有 ${h}小时${m}分` : `距下班还有 ${m} 分钟♪`,
    shortText: h > 0 ? `剩${h}h${m}m` : `剩${m}分`,
  };
}
