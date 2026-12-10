/**
 * Lightweight, cozy Companion Diary (📓 陪伴小本本) + Off-Work Countdown helper.
 * Tracks days together, pets, treats, focus sessions, weeds pulled, and unlocks cute titles.
 */

const DIARY_KEY = 'chiikawa-companion-diary-v1';

function todayDateStr() {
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
    };
  } catch {
    return {
      activeDates: [],
      pets: 0,
      treats: 0,
      focusSessions: 0,
      weedsPulled: 0,
      fortunes: 0,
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

export function touchDiaryToday() {
  const data = loadRawDiary();
  const today = todayDateStr();
  if (!data.activeDates.includes(today)) {
    data.activeDates.push(today);
    saveRawDiary(data);
  }
  return data;
}

export function recordDiaryEvent(field, amount = 1) {
  const data = touchDiaryToday();
  if (typeof data[field] === 'number') {
    data[field] += amount;
    saveRawDiary(data);
  }
  return data;
}

export function getDiarySummary() {
  const d = touchDiaryToday();
  const days = Math.max(1, d.activeDates.length);

  const badges = [
    { id: 'meet', label: '🌱 初次相遇', unlocked: true },
    { id: 'pet', label: '💕 摸头狂魔', unlocked: d.pets >= 10 },
    { id: 'cake', label: '🍰 甜品鉴赏家', unlocked: d.treats >= 5 },
    { id: 'weed', label: '🌿 除草5级搭档', unlocked: d.weedsPulled >= 10 || d.focusSessions >= 1 },
    { id: 'luck', label: '✨ 欧皇认证', unlocked: d.fortunes >= 3 },
  ];

  const unlockedCount = badges.filter((b) => b.unlocked).length;
  const bestFriend = unlockedCount >= 4;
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
    topTitle,
    badges,
  };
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
    };
  }

  const totalMin = Math.ceil(diffMs / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return {
    isDone: false,
    justReached: false,
    text: h > 0 ? `距下班还有 ${h}小时${m}分` : `距下班还有 ${m} 分钟♪`,
  };
}
