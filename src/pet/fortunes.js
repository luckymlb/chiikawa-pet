/**
 * Chiikawa's legendary lucky Omikuji (欧皇抽签) — 18 authentic Chiikawa-lore fortunes
 * with daily date stamp persistence, non-repeating redraws, and daily lucky tips!
 */
export const FORTUNES = [
  {
    rank: '超大吉 ✦',
    title: '抽中梦想小屋级欧气！',
    desc: '吉伊把逆天抽奖运分你一半，今天做啥都会意外顺利。',
    tip: '今日宜：大胆许一个小愿望',
  },
  {
    rank: '大吉',
    title: '草莓蛋糕顶上最大那颗归你',
    desc: '会有甜甜的好消息悄悄降临，值得好好犒劳努力的自己。',
    tip: '今日宜：吃一口甜甜的小点心',
  },
  {
    rank: '除草大吉',
    title: '除草检定 5 级稳稳拿捏',
    desc: '今天专注力满格，卡壳的难题会像小草一样一拔就通！',
    tip: '今日宜：开个 25 分钟专注钟',
  },
  {
    rank: '酸奶大吉',
    title: '抽中超级酸奶特等奖！',
    desc: '原本以为平平无奇的小事，转角却藏着超惊喜的好结果。',
    tip: '今日宜：喝杯温热饮品暖暖胃',
  },
  {
    rank: '拉面大吉',
    title: '郎拉面蔬菜蒜香加量不加价',
    desc: '铠甲先生悄悄给你多加了一块叉烧，今天能量满满！',
    tip: '今日宜：认真吃一顿热乎正餐',
  },
  {
    rank: '讨伐大吉',
    title: '粉色讨伐棒一击即中！',
    desc: '所有烦心事和水逆都被吉伊鼓起勇气替你赶跑啦。',
    tip: '今日宜：先搞定最难的那件事',
  },
  {
    rank: '暖心吉',
    title: '被温柔与好运轻轻包围',
    desc: '累了就摸摸吉伊的脑袋歇五分钟，好事正在赶来的路上。',
    tip: '今日宜：抬头远眺放松眼睛',
  },
  {
    rank: '欧皇附体',
    title: '灵感与好运双双爆棚',
    desc: '吉伊举起小拳头为你打气：嗯…今天一定会超棒的！',
    tip: '今日宜：把闪过的灵感记下来',
  },
  {
    rank: '贴贴吉',
    title: '小八猫带着相机来记录好运',
    desc: '今天的人际运超温柔，会收到一句让你嘴角上扬的夸夸。',
    tip: '今日宜：给在意的人发条问候',
  },
  {
    rank: '呀哈大吉',
    title: '乌萨奇空投神秘好心情！',
    desc: '哪怕遇到小插曲也能笑着化解，快乐能量直接溢出屏幕。',
    tip: '今日宜：听一首轻快喜欢的歌',
  },
  {
    rank: '布丁吉',
    title: '滑溜溜焦糖布丁般顺心',
    desc: '日程推进丝滑无阻力，下班时间会比预想来得更轻松♪',
    tip: '今日宜：早点收工不硬熬夜',
  },
  {
    rank: '小确幸',
    title: '转角遇见暖呼呼的小幸运',
    desc: '也许是一路绿灯，也许是刚好抢到最后一份最爱的口味。',
    tip: '今日宜：慢下来感受当下 1 分钟',
  },
  {
    rank: '加薪吉',
    title: '打工报酬悄悄翻倍 buff',
    desc: '你认真付出的每一分努力，其实都在默默攒成大奖励。',
    tip: '今日宜：在陪伴小本本记 3 件小事',
  },
  {
    rank: '软糯吉',
    title: '像刚醒的糯米团一样松弛',
    desc: '不用逼自己每分钟都紧绷，松弛下来反而效率更高哦。',
    tip: '今日宜：伸个大大的懒腰',
  },
  {
    rank: '小熊包吉',
    title: '背上粉色小熊包出门遇好事',
    desc: '随身带着一点好心情，连通勤路上都会觉得风很温柔。',
    tip: '今日宜：整理一下桌面小角落',
  },
  {
    rank: '好眠吉',
    title: '今晚沾枕头就能香香入睡',
    desc: '白天的疲惫会被吉伊的呼噜声吹散，明天满血复活！',
    tip: '今日宜：睡前少刷十分钟手机',
  },
  {
    rank: '暴富小吉',
    title: '钱包稳稳守住还略有小盈余',
    desc: '理性种草不踩雷，买到的东西都会让你开心很久。',
    tip: '今日宜：买前让吉伊帮你拍个板',
  },
  {
    rank: '四叶草吉',
    title: '草丛里藏着属于你的四叶草',
    desc: '今天有极高概率遇到让你眼前一亮的意外小惊喜！',
    tip: '今日宜：陪吉伊拔一局小草试试手气',
  },
];

const DAILY_KEY = 'chiikawa-daily-fortune-v2';
let lastShownIndex = -1;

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
        const idx = ((saved.index % FORTUNES.length) + FORTUNES.length) % FORTUNES.length;
        lastShownIndex = idx;
        return {
          ...FORTUNES[idx],
          stamp: formatTodayStamp(),
          isExtra: false,
        };
      }
    } catch {
      // ignore
    }
  }

  // Guarantee non-repeating redraws!
  let index = Math.floor(Math.random() * FORTUNES.length);
  if (FORTUNES.length > 1 && index === lastShownIndex) {
    index = (index + 1 + Math.floor(Math.random() * (FORTUNES.length - 1))) % FORTUNES.length;
  }
  lastShownIndex = index;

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
