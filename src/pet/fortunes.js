/**
 * Chiikawa's legendary lucky Omikuji (欧皇抽签) draws with Daily Date Stamp persistence!
 * First draw each day locks in today's exclusive fortune; user can also click "再抽一支" for fun.
 */
export const FORTUNES = [
  {
    rank: '超大吉 ✦',
    title: '抽中梦想小屋级欧气！',
    desc: '吉伊把逆天抽奖运分你一半，今天做啥都会意外顺利。',
  },
  {
    rank: '大吉',
    title: '会有甜甜的好消息降临',
    desc: '像草莓蛋糕上最大那颗草莓，今天值得小小犒劳自己一下。',
  },
  {
    rank: '努力大吉',
    title: '除草检定必过 buff 加持',
    desc: '吉伊挥着粉色讨伐棒替你赶跑所有水逆和卡壳，稳稳拿捏！',
  },
  {
    rank: '暖心吉',
    title: '被温柔与好运包围的一天',
    desc: '累了就摸摸吉伊的脑袋歇五分钟，好事正在赶来的路上。',
  },
  {
    rank: '美食大吉',
    title: '宜吃热乎乎的美味大餐',
    desc: '郎拉面、热牛奶或草莓蛋糕都很旺你，记得好好吃饭♪',
  },
  {
    rank: '意外小吉',
    title: '转角会遇见小确幸',
    desc: '也许是一首刚好戳心的歌，也许是一句久违的暖心问候。',
  },
  {
    rank: '欧皇附体',
    title: '灵感与好运双双爆棚',
    desc: '吉伊举起小拳头为你打气：嗯…今天一定超棒的！',
  },
];

const DAILY_KEY = 'chiikawa-daily-fortune-v1';

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function formatTodayStamp() {
  const d = new Date();
  return `${d.getMonth() + 1}月${d.getDate()}日 · 今日运势`;
}

export function getOrDrawDailyFortune(forceRedraw = false) {
  const key = todayKey();
  if (!forceRedraw) {
    try {
      const saved = JSON.parse(localStorage.getItem(DAILY_KEY) || 'null');
      if (saved && saved.date === key && Number.isInteger(saved.index)) {
        return {
          ...FORTUNES[saved.index % FORTUNES.length],
          stamp: formatTodayStamp(),
          isExtra: false,
        };
      }
    } catch {
      // ignore
    }
  }

  const index = Math.floor(Math.random() * FORTUNES.length);
  if (!forceRedraw) {
    try {
      localStorage.setItem(DAILY_KEY, JSON.stringify({ date: key, index }));
    } catch {
      // ignore
    }
  }
  return {
    ...FORTUNES[index],
    stamp: forceRedraw ? `${formatTodayStamp()} (加抽)` : formatTodayStamp(),
    isExtra: forceRedraw,
  };
}
