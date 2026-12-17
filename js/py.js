// Pinyin có xét ngữ cảnh: ưu tiên từ vựng trong bài, sửa 了 và các chữ đa âm hay sai.
(function () {
  const PUNC = { '，': ',', '。': '.', '！': '!', '？': '?', '、': ',', '；': ';', '：': ':', '“': '“', '”': '”' };
  // Từ/cụm cố định (đọc chuẩn), dùng để thư viện tách từ đúng.
  const FIX = {
    '参加': 'cān jiā', '人参加': 'rén cān jiā', '还是': 'hái shì', '还没': 'hái méi', '还有': 'hái yǒu', '还要': 'hái yào', '还想': 'hái xiǎng', '还不': 'hái bù',
    '觉得': 'jué de', '知道': 'zhī dào', '东西': 'dōng xi', '朋友': 'péng you', '喜欢': 'xǐ huan', '衣服': 'yī fu', '时候': 'shí hou', '事情': 'shì qing',
    '结婚': 'jié hūn', '结过婚': 'jié guo hūn', '结了婚': 'jié le hūn', '不少': 'bù shǎo', '多少': 'duō shao', '少喝': 'shǎo hē', '少吃': 'shǎo chī',
    '应该': 'yīng gāi', '合适': 'hé shì', '需要': 'xū yào', '重要': 'zhòng yào', '一份': 'yí fèn', '一件': 'yí jiàn', '一个': 'yí gè', '一起': 'yì qǐ', '一点儿': 'yì diǎnr',
    '不是': 'bú shì', '不会': 'bú huì', '不要': 'bú yào', '不去': 'bú qù', '不对': 'bú duì', '不客气': 'bú kè qi', '不太': 'bú tài', '不用': 'bú yòng', '对不起': 'duì bu qǐ',
    '好看': 'hǎo kàn', '长得': 'zhǎng de', '得到': 'dé dào', '为什么': 'wèi shén me', '什么': 'shén me', '怎么': 'zěn me', '我们': 'wǒ men', '他们': 'tā men', '她们': 'tā men', '你们': 'nǐ men',
    '谢谢': 'xiè xie', '妈妈': 'mā ma', '爸爸': 'bà ba', '哥哥': 'gē ge', '姐姐': 'jiě jie', '弟弟': 'dì di', '妹妹': 'mèi mei', '先生': 'xiān sheng', '漂亮': 'piào liang', '便宜': 'pián yi',
    '睡觉': 'shuì jiào', '行李': 'xíng li', '银行': 'yín háng', '音乐': 'yīn yuè', '快乐': 'kuài lè', '中国': 'Zhōng guó', '马丁': 'Mǎ dīng', '生日': 'shēng rì', '一下': 'yí xià',
    '中国人': 'Zhōng guó rén', '越南人': 'Yuè nán rén', '汉语': 'Hàn yǔ', '小明': 'Xiǎo Míng', '意思': 'yì si', '有意思': 'yǒu yì si', '没关系': 'méi guān xi', '玩儿': 'wánr', '名字': 'míng zi',
    '下个': 'xià ge', '这个': 'zhè ge', '那个': 'nà ge', '结过': 'jié guo', '去过': 'qù guo', '来过': 'lái guo', '吃过': 'chī guo', '看过': 'kàn guo'
  };
  let ready = false, VOC = new Map();
  const P = () => window.pinyinPro;
  function init() {
    if (ready || !P()) return; ready = true;
    const add = (hz, py) => { if (hz && /^[\u4e00-\u9fff]+$/.test(hz) && !FIX[hz]) { const auto = P().pinyin(hz, { toneType: 'symbol' }); if (!py || auto.replace(/\s/g, '') === String(py).replace(/\s/g, '').toLowerCase()) VOC.set(hz, auto); } };
    (window.COURSE || []).forEach(u => (u.words || []).forEach(w => add(w[0], w[1])));
    const B = window.B16; if (B) { (B.words || []).forEach(w => add(w[0], w[1])); (B.extra || []).forEach(w => add(w[0], w[1])); }
    Object.entries(FIX).forEach(([k, v]) => VOC.set(k, v));
    try { P().customPinyin(Object.fromEntries(VOC)); } catch (e) {}
  }
  // Sửa chữ 了 theo chữ đứng cạnh: chỉ đọc liǎo trong 了解, 了不起, …不了.
  function fixArr(arr) {
    return arr.map((o, i) => {
      const c = o.origin, n = arr[i + 1] && arr[i + 1].origin, p = arr[i - 1] && arr[i - 1].origin;
      const n2 = arr[i + 2] && arr[i + 2].origin;
      if (c === '了') return (n === '解' || (n === '不' && n2 === '起') || p === '不') ? 'liǎo' : 'le';
      if (c === '地' && /[\u4e00-\u9fff]/.test(n || '') && p && /[慢快好高认真]/.test(p)) return 'de';
      if (c === '着' && p && /[看听等拿穿坐站躺开]/.test(p)) return 'zhe';
      return o.pinyin;
    });
  }
  // Biến điệu 一 và 不 theo thanh của chữ đứng sau.
  const T4 = /[àèìòùǜ]/, T123 = /[āēīōūǖáéíóúǘǎěǐǒǔǚ]/;
  function sandhi(ps, ch) {
    return ps.map((p, i) => {
      const nx = ps[i + 1] || '', zh = /[\u4e00-\u9fff]/.test(ch[i + 1] || '');
      if (ch[i] === '不' && p === 'bù' && zh && T4.test(nx)) return 'bú';
      if (ch[i] === '一' && zh && !/[第期十二三四五六七八九月号]/.test(ch[i - 1] || '') && !/[二三四五六七八九十月号日]/.test(ch[i + 1] || '')) { if (T4.test(nx)) return 'yí'; if (T123.test(nx)) return 'yì'; }
      return p;
    });
  }
  function seg(s) { // pinyin cho một đoạn không có dấu cách
    init();
    if (VOC.has(s)) return VOC.get(s);
    const all = P().pinyin(s, { toneType: 'symbol', type: 'all', nonZh: 'consecutive' });
    const ps = sandhi(fixArr(all), all.map(o => o.origin));
    let out = ''; all.forEach((o, i) => { const z = /[\u4e00-\u9fff]/.test(o.origin); out += (z ? ' ' + ps[i] + ' ' : o.origin); });
    return out;
  }
  function PY(s) {
    try {
      s = String(s || '');
      const toks = s.split(/\s+/).filter(Boolean);
      // Câu có dấu cách (đã chia từ): tính từng từ, sửa 了 theo cả câu.
      let raw;
      if (toks.length > 1) {
        const joined = toks.join('');
        const parts = toks.map(t => seg(t));
        // 了 đứng riêng: xét chữ đứng sau trong câu
        raw = parts.map((p, i) => {
          const t = toks[i], nt = parts[i + 1] || '', first = nt.trim().split(' ')[0] || '';
          if (t === '了') return (toks[i + 1] || '')[0] === '解' ? 'liǎo' : 'le';
          if (t === '个' && /^[下这那]$/.test(toks[i - 1] || '')) return 'ge';
          if (t === '过' && /^[结去来吃看学做见听用]$/.test(toks[i - 1] || '')) return 'guo';
          if (t === '不' && /[\u4e00-\u9fff]/.test(toks[i + 1] || '') && T4.test(first)) return 'bú';
          if (t === '一' && /[\u4e00-\u9fff]/.test(toks[i + 1] || '') && !/[第期十]$/.test(toks[i - 1] || '')) return T4.test(first) ? 'yí' : T123.test(first) ? 'yì' : p;
          return p;
        }).join(' ');
        void joined;
      } else raw = seg(s);
      return raw.replace(/[，。！？、；：“”]/g, c => PUNC[c]).replace(/\s+([,.!?;:”])/g, '$1').replace(/“\s+/g, '“').replace(/\s+/g, ' ').trim();
    } catch (e) { return ''; }
  }
  function PYplain(s) {
    try { return PY(s).replace(/[,.!?;:"]/g, '').split(' ').filter(Boolean).map(x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ü/g, 'v')); } catch (e) { return [...s]; }
  }
  window.PYX = { PY, PYplain, init };
})();
