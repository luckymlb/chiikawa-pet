/**
 * Complete Simplified Chinese (zh-CN) <-> Traditional Chinese (zh-TW) i18n module.
 * - Zero external dependencies, instant live switching across main pet window & side panel.
 * - Covers 100% of static DOM text, placeholders, tooltips, dynamic speech lines,
 *   fortunes, badges, todos, onboarding, What's New tours, and Desk Mode callouts.
 */

const LANG_KEY = 'chiikawa-lang';

function detectDefaultLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'zh-TW' || saved === 'zh-CN') return saved;
    const nav = (navigator.language || '').toLowerCase();
    if (nav.includes('hant') || nav.includes('tw') || nav.includes('hk') || nav.includes('mo')) {
      return 'zh-TW';
    }
  } catch {
    // ignore
  }
  return 'zh-CN';
}

let currentLang = detectDefaultLang();

export function getLang() {
  return currentLang;
}

export function setLang(nextLang) {
  const normalized = nextLang === 'zh-TW' ? 'zh-TW' : 'zh-CN';
  currentLang = normalized;
  try {
    localStorage.setItem(LANG_KEY, normalized);
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = normalized;
    applyDomI18n(document.body);
    document.title = t('Chiikawa 桌宠 · 吉伊');
  }
  return currentLang;
}

// Ordered phrase-level replacements for natural Traditional Chinese terminology & polyphones
const PHRASE_MAP = [
  ['快捷菜单', '快捷選單'],
  ['菜单', '選單'],
  ['实时', '即時'],
  ['界面语言', '介面語言'],
  ['简体中文', '簡體中文'],
  ['繁体中文', '繁體中文'],
  ['郎拉面', '郎拉麵'],
  ['拉面', '拉麵'],
  ['鼠标', '滑鼠'],
  ['屏幕', '螢幕'],
  ['默认', '預設'],
  ['设置', '設定'],
  ['窗口', '視窗'],
  ['软件', '軟體'],
  ['界面', '介面'],
  ['倒计时', '倒數計時'],
  ['饼干', '餅乾'],
  ['姜饼人', '薑餅人'],
  ['老板键', '老闆鍵'],
  ['敲键音效', '敲鍵音效'],
  ['检查更新', '檢查更新'],
  ['键盘冒烟打工人', '鍵盤冒煙打工人'],
  ['圣诞限定氛围', '聖誕限定氛圍'],
  ['圣诞平安夜搭档', '聖誕平安夜搭檔'],
  ['圣诞红斗篷', '聖誕紅斗篷'],
  ['软塌圣诞帽', '軟塌聖誕帽'],
  ['奶油糖霜姜饼人衣', '奶油糖霜薑餅人衣'],
  ['毛绒圣诞树', '毛絨聖誕樹'],
  ['垂耳兔', '垂耳兔'],
  ['趣味圣诞装', '趣味聖誕裝'],
  ['桌面顶部彩灯', '桌面頂部彩燈'],
  ['乌萨奇', '烏薩奇'],
  ['干劲', '幹勁'],
  ['干杯', '乾杯'],
  ['复习', '複習'],
  ['重复', '重複'],
  ['恢复', '恢復'],
  ['复杂', '複雜'],
  ['记录', '紀錄'],
  ['之后', '之後'],
  ['以后', '以後'],
  ['后面', '後面'],
  ['然后', '然後'],
  ['最后', '最後'],
  ['后面', '後面'],
  ['后方', '後方'],
  ['里面', '裡面'],
  ['心里', '心裡'],
  ['这里', '這裡'],
  ['那里', '那裡'],
  ['哪里', '哪裡'],
  ['家里', '家裡'],
  ['手里', '手裡'],
  ['眼里', '眼裡'],
  ['脑海里', '腦海裡'],
  ['嘴里', '嘴裡'],
  ['口袋里', '口袋裡'],
  ['梦里', '夢裡'],
  ['松弛', '鬆弛'],
  ['轻松', '輕鬆'],
  ['放松', '放鬆'],
  ['发呆', '發呆'],
  ['出发', '出發'],
  ['触发', '觸發'],
  ['发现', '發現'],
  ['发送', '發送'],
  ['头发', '頭髮'],
  ['一只', '一隻'],
  ['两只', '兩隻'],
  ['不准', '不準'],
  ['准备', '準備'],
  ['标准', '標準'],
  ['精准', '精準'],
  ['分钟', '分鐘'],
  ['专注钟', '專注鐘'],
  ['番茄钟', '番茄鐘'],
  ['闹钟', '鬧鐘'],
  ['云端', '雲端'],
  ['乌云', '烏雲'],
  ['幸运', '幸運'],
  ['好运', '好運'],
  ['运势', '運勢'],
  ['欧气', '歐氣'],
  ['福气', '福氣'],
  ['热气', '熱氣'],
  ['吹气', '吹氣'],
  ['生气', '生氣'],
  ['勇气', '勇氣'],
  ['元气', '元氣'],
  ['力气', '力氣'],
  ['脾气', '脾氣'],
  ['叹气', '嘆氣'],
  ['天气', '天氣'],
  ['暖气', '暖氣'],
  ['香气', '香氣'],
  ['客气', '客氣'],
  ['淘气', '淘氣'],
  ['傲娇', '傲嬌'],
  ['敲键', '敲鍵'],
  ['键盘', '鍵盤'],
  ['按键', '按鍵'],
  ['一键', '一鍵'],
  ['托盘', '系統列'],
  ['右键', '右鍵'],
  ['双击', '雙擊'],
  ['点击', '點擊'],
  ['出击', '出擊'],
  ['反击', '反擊'],
  ['连击', '連擊'],
  ['系统设置', '系統設定'],
  ['输入监控', '輸入監控'],
  ['辅助功能', '輔助使用'],
];

// Complete character-level Simplified -> Traditional map covering every Simplified char in the app
const CHAR_MAP = {
  么: '麼',
  云: '雲',
  后: '後',
  姜: '薑',
  松: '鬆',
  里: '裡',
  与: '與',
  专: '專',
  丛: '叢',
  东: '東',
  丝: '絲',
  两: '兩',
  个: '個',
  临: '臨',
  为: '為',
  举: '舉',
  乌: '烏',
  乐: '樂',
  习: '習',
  买: '買',
  于: '於',
  亲: '親',
  仅: '僅',
  从: '從',
  仪: '儀',
  价: '價',
  优: '優',
  伙: '夥',
  会: '會',
  体: '體',
  余: '餘',
  侣: '侶',
  俩: '倆',
  儿: '兒',
  关: '關',
  内: '內',
  写: '寫',
  决: '決',
  准: '準',
  击: '擊',
  则: '則',
  刚: '剛',
  删: '刪',
  别: '別',
  动: '動',
  励: '勵',
  劳: '勞',
  势: '勢',
  勤: '勤',
  单: '單',
  即: '即',
  却: '卻',
  厉: '厲',
  压: '壓',
  双: '雙',
  发: '發',
  变: '變',
  叠: '疊',
  叶: '葉',
  号: '號',
  听: '聽',
  启: '啟',
  呜: '嗚',
  响: '響',
  唤: '喚',
  团: '團',
  围: '圍',
  场: '場',
  块: '塊',
  声: '聲',
  壳: '殼',
  处: '處',
  备: '備',
  复: '複',
  头: '頭',
  夸: '誇',
  奖: '獎',
  实: '實',
  宠: '寵',
  审: '審',
  对: '對',
  导: '導',
  尔: '爾',
  属: '屬',
  岁: '歲',
  岛: '島',
  带: '帶',
  帧: '幀',
  帮: '幫',
  广: '廣',
  庆: '慶',
  应: '應',
  开: '開',
  异: '異',
  弹: '彈',
  归: '歸',
  当: '當',
  录: '錄',
  彻: '徹',
  态: '態',
  总: '總',
  悬: '懸',
  惊: '驚',
  惫: '憊',
  愈: '癒',
  愿: '願',
  懒: '懶',
  戏: '戲',
  战: '戰',
  抚: '撫',
  抢: '搶',
  护: '護',
  报: '報',
  拟: '擬',
  拥: '擁',
  择: '擇',
  挡: '擋',
  换: '換',
  据: '據',
  挤: '擠',
  攒: '攢',
  数: '數',
  无: '無',
  旧: '舊',
  时: '時',
  暂: '暫',
  晓: '曉',
  晕: '暈',
  术: '術',
  机: '機',
  权: '權',
  条: '條',
  来: '來',
  极: '極',
  构: '構',
  标: '標',
  样: '樣',
  档: '檔',
  梦: '夢',
  检: '檢',
  欢: '歡',
  欧: '歐',
  残: '殘',
  气: '氣',
  汉: '漢',
  没: '沒',
  泽: '澤',
  洁: '潔',
  浅: '淺',
  测: '測',
  济: '濟',
  润: '潤',
  涨: '漲',
  涩: '澀',
  温: '溫',
  满: '滿',
  滤: '濾',
  滥: '濫',
  滚: '滾',
  潇: '瀟',
  灯: '燈',
  灵: '靈',
  炉: '爐',
  点: '點',
  烁: '爍',
  烧: '燒',
  热: '熱',
  爱: '愛',
  爷: '爺',
  特: '特',
  独: '獨',
  狮: '獅',
  奖: '獎',
  现: '現',
  环: '環',
  电: '電',
  画: '畫',
  畅: '暢',
  痒: '癢',
  监: '監',
  盖: '蓋',
  盘: '盤',
  码: '碼',
  确: '確',
  离: '離',
  种: '種',
  积: '積',
  稳: '穩',
  窝: '窩',
  窗: '窗',
  笔: '筆',
  简: '簡',
  签: '簽',
  类: '類',
  紧: '緊',
  级: '級',
  纯: '純',
  线: '線',
  细: '細',
  终: '終',
  经: '經',
  结: '結',
  绘: '繪',
  给: '給',
  继: '繼',
  续: '續',
  绷: '繃',
  绿: '綠',
  缓: '緩',
  编: '編',
  缝: '縫',
  缩: '縮',
  网: '網',
  罗: '羅',
  罢: '罷',
  联: '聯',
  聪: '聰',
  胆: '膽',
  胜: '勝',
  脑: '腦',
  脚: '腳',
  脸: '臉',
  腾: '騰',
  节: '節',
  范: '範',
  荣: '榮',
  药: '藥',
  获: '獲',
  萨: '薩',
  蓝: '藍',
  藏: '藏',
  补: '補',
  装: '裝',
  裤: '褲',
  见: '見',
  观: '觀',
  规: '規',
  览: '覽',
  觉: '覺',
  触: '觸',
  计: '計',
  认: '認',
  讨: '討',
  让: '讓',
  记: '記',
  许: '許',
  设: '設',
  证: '證',
  评: '評',
  识: '識',
  词: '詞',
  试: '試',
  话: '話',
  询: '詢',
  该: '該',
  详: '詳',
  语: '語',
  误: '誤',
  说: '說',
  请: '請',
  读: '讀',
  课: '課',
  调: '調',
  谢: '謝',
  谨: '謹',
  贝: '貝',
  负: '負',
  贡: '貢',
  财: '財',
  责: '責',
  货: '貨',
  质: '質',
  购: '購',
  贴: '貼',
  贵: '貴',
  费: '費',
  贺: '賀',
  资: '資',
  赏: '賞',
  赖: '賴',
  赚: '賺',
  赶: '趕',
  跃: '躍',
  车: '車',
  转: '轉',
  轮: '輪',
  软: '軟',
  轻: '輕',
  载: '載',
  辅: '輔',
  辆: '輛',
  输: '輸',
  辞: '辭',
  边: '邊',
  达: '達',
  迁: '遷',
  过: '過',
  运: '運',
  还: '還',
  这: '這',
  进: '進',
  远: '遠',
  违: '違',
  连: '連',
  迟: '遲',
  适: '適',
  选: '選',
  递: '遞',
  逻: '邏',
  遗: '遺',
  邻: '鄰',
  鉴: '鑑',
  钟: '鐘',
  钢: '鋼',
  钱: '錢',
  铁: '鐵',
  错: '錯',
  锡: '錫',
  锦: '錦',
  键: '鍵',
  镇: '鎮',
  镜: '鏡',
  长: '長',
  门: '門',
  闪: '閃',
  闭: '閉',
  问: '問',
  闲: '閒',
  间: '間',
  闷: '悶',
  闹: '鬧',
  闻: '聞',
  阅: '閱',
  队: '隊',
  际: '際',
  陆: '陸',
  陈: '陳',
  险: '險',
  随: '隨',
  隐: '隱',
  难: '難',
  雾: '霧',
  静: '靜',
  页: '頁',
  顶: '頂',
  项: '項',
  顺: '順',
  须: '須',
  顽: '頑',
  顾: '顧',
  顿: '頓',
  预: '預',
  领: '領',
  频: '頻',
  颗: '顆',
  题: '題',
  颜: '顏',
  风: '風',
  飘: '飄',
  飞: '飛',
  餐: '餐',
  饭: '飯',
  饮: '飲',
  饰: '飾',
  饱: '飽',
  饺: '餃',
  饼: '餅',
  馆: '館',
  马: '馬',
  驱: '驅',
  验: '驗',
  鱼: '魚',
  鲜: '鮮',
  鸣: '鳴',
  鸡: '雞',
  鸭: '鴨',
  麦: '麥',
  黄: '黃',
  默: '默',
  齐: '齊',
  齿: '齒',
  龙: '龍',
  铠: '鎧',
  锁: '鎖',
};

export function toTraditional(text) {
  if (typeof text !== 'string' || !text) return text;
  let out = text;
  for (const [src, dst] of PHRASE_MAP) {
    if (out.includes(src)) {
      out = out.split(src).join(dst);
    }
  }
  let res = '';
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    res += CHAR_MAP[ch] || ch;
  }
  return res;
}

export function t(text) {
  if (typeof text !== 'string' || !text) return text;
  return currentLang === 'zh-TW' ? toTraditional(text) : text;
}

// Lossless DOM translator (preserves original zh-CN source so toggling zh-CN <-> zh-TW is instant!)
const NODE_ORIG = new WeakMap();
const NODE_LAST = new WeakMap();
const ATTR_ORIG = new WeakMap();
const ATTR_LAST = new WeakMap();
const I18N_ATTRS = ['title', 'placeholder', 'aria-label'];

export function applyDomI18n(root = document.body) {
  if (!root || typeof document === 'undefined') return;

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const parentTag = node.parentElement?.tagName;
    if (parentTag !== 'SCRIPT' && parentTag !== 'STYLE') {
      const cur = node.nodeValue || '';
      if (/[\u4e00-\u9fff]/.test(cur)) {
        const last = NODE_LAST.get(node);
        if (!NODE_ORIG.has(node) || (last !== undefined && cur !== last)) {
          NODE_ORIG.set(node, cur);
        }
        const orig = NODE_ORIG.get(node);
        const next = t(orig);
        if (cur !== next) {
          node.nodeValue = next;
        }
        NODE_LAST.set(node, next);
      }
    }
    node = walker.nextNode();
  }

  const els = root.querySelectorAll ? root.querySelectorAll('*') : [];
  for (const el of els) {
    let origMap = ATTR_ORIG.get(el);
    let lastMap = ATTR_LAST.get(el);
    for (const attr of I18N_ATTRS) {
      if (!el.hasAttribute(attr)) continue;
      const cur = el.getAttribute(attr) || '';
      if (!/[\u4e00-\u9fff]/.test(cur)) continue;
      if (!origMap) {
        origMap = {};
        ATTR_ORIG.set(el, origMap);
      }
      if (!lastMap) {
        lastMap = {};
        ATTR_LAST.set(el, lastMap);
      }
      if (!(attr in origMap) || (attr in lastMap && cur !== lastMap[attr])) {
        origMap[attr] = cur;
      }
      const next = t(origMap[attr]);
      if (cur !== next) {
        el.setAttribute(attr, next);
      }
      lastMap[attr] = next;
    }
  }
}
