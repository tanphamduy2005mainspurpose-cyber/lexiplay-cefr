'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'raw');
const OUT_JSON = path.join(ROOT, 'data', 'vocab_cefr.json');
const OUT_JS = path.join(ROOT, 'src', 'vocabCefrData.js');

const LEVEL_META = [
  {
    id: 'A1',
    code: 'A1',
    title: 'Cambridge CEFR A1 · Foundation',
    cambridgeLabel: 'A1 Beginner',
    description: 'Từ vựng giao tiếp nền tảng hằng ngày, dễ nhớ và phản xạ nhanh.',
    unlockHint: 'Mở sẵn 60 từ · Nâng cấp lên ~300 từ bằng Vàng',
  },
  {
    id: 'A2',
    code: 'A2',
    title: 'Cambridge CEFR A2 · Key',
    cambridgeLabel: 'A2 Elementary',
    description: 'Mở rộng chủ đề đời sống, du lịch, học tập và công việc cơ bản.',
    unlockHint: 'Phù hợp sau khi hoàn thành A1 Foundation',
  },
  {
    id: 'B1',
    code: 'B1',
    title: 'Cambridge CEFR B1 · Preliminary',
    cambridgeLabel: 'B1 Intermediate',
    description: 'Giao tiếp độc lập, công sở, truyền thông và xã hội phổ thông.',
    unlockHint: 'Trình độ trung cấp — tốc độ game vừa phải',
  },
  {
    id: 'B2',
    code: 'B2',
    title: 'Cambridge CEFR B2 · First',
    cambridgeLabel: 'B2 Upper-Int',
    description: 'Từ vựng học thuật, kinh doanh, khoa học và lập luận sắc nét.',
    unlockHint: 'Trung cấp cao — chuẩn luyện thi B2 / IELTS 6.0+',
  },
  {
    id: 'C1',
    code: 'C1',
    title: 'Cambridge CEFR C1 · Advanced',
    cambridgeLabel: 'C1 Advanced',
    description: 'Từ vựng học thuật nâng cao, chính sách, phân tích và sắc thái.',
    unlockHint: 'Cao cấp — tốc độ phản xạ cao',
  },
  {
    id: 'C2',
    code: 'C2',
    title: 'Cambridge CEFR C2 · Proficiency',
    cambridgeLabel: 'C2 Proficiency',
    description: 'Từ vựng tinh tế, văn chương, học giả và tu từ ở mức thành thạo.',
    unlockHint: 'Đỉnh cao Cambridge CEFR — thử thách tối đa',
  },
];

// Tier boundaries per level (cumulative words unlocked):
// Tier 1 (Free): 0..59 (60 words)
// Tier 2 (500 Gold): 60..139 (+80 = 140 words)
// Tier 3 (900 Gold): 140..219 (+80 = 220 words)
// Tier 4 (1200 Gold): 220..end (+80 = ~300 words)
const TIER_DEFS = [
  { tier: 1, name: 'Gói Khởi Đầu', cost: 0, limit: 60 },
  { tier: 2, name: 'Mở Rộng I', cost: 500, limit: 140 },
  { tier: 3, name: 'Mở Rộng II', cost: 900, limit: 220 },
  { tier: 4, name: 'Mở Rộng III (Full)', cost: 1200, limit: 999 },
];

const globalSeen = new Set();
const allWords = [];
const summary = {};

for (const meta of LEVEL_META) {
  const filePath = path.join(RAW_DIR, meta.id + '.txt');
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  const parsed = [];
  let dupSkipped = 0;
  let invalidSkipped = 0;

  for (const line of lines) {
    const parts = line.split('|').map(s => s.trim());
    if (parts.length < 4) { invalidSkipped++; continue; }
    const word = parts[0].toLowerCase();
    const phonetic = parts[1];
    const correct = parts[2];
    const example = parts.slice(3).join(' ').trim();

    if (!/^[a-z]{3,12}$/.test(word)) { invalidSkipped++; continue; }
    if (!correct || !example) { invalidSkipped++; continue; }
    if (globalSeen.has(word)) { dupSkipped++; continue; }

    // Ensure whole-word match in example for cloze
    const re = new RegExp('\\b' + word + '\\b', 'i');
    if (!re.test(example)) { invalidSkipped++; continue; }

    globalSeen.add(word);
    parsed.push({ word, phonetic, correct, example });
  }

  // Balance order so Tier 1 (first 60) ALWAYS has plenty of 3-letter, 4-letter, and 5-9 letter words
  // for 3x3, 4x4, and 9x9 Word Grid right from the start!
  const len3 = parsed.filter(w => w.word.length === 3);
  const len4 = parsed.filter(w => w.word.length === 4);
  const len5to9 = parsed.filter(w => w.word.length >= 5 && w.word.length <= 9);
  const len10p = parsed.filter(w => w.word.length >= 10);

  const ordered = [];
  const take = (arr, n) => arr.splice(0, Math.min(n, arr.length));
  // Tier 1 (60): up to 10 len3, 15 len4, 30 len5to9, 5 len10p (fill remainder from pools)
  ordered.push(...take(len3, 10));
  ordered.push(...take(len4, 15));
  ordered.push(...take(len5to9, 30));
  ordered.push(...take(len10p, 5));
  // Fill Tier 1 up to 60 if any bucket had fewer
  while (ordered.length < 60 && (len5to9.length || len4.length || len10p.length || len3.length)) {
    if (len5to9.length) ordered.push(len5to9.shift());
    else if (len4.length) ordered.push(len4.shift());
    else if (len10p.length) ordered.push(len10p.shift());
    else if (len3.length) ordered.push(len3.shift());
  }
  // Interleave remaining into Tiers 2, 3, 4
  const rem = [...len3, ...len4, ...len5to9, ...len10p];
  ordered.push(...rem);

  const lvPrefix = meta.id.toLowerCase();
  const levelItems = ordered.map((item, idx) => {
    let tier = 4;
    if (idx < 60) tier = 1;
    else if (idx < 140) tier = 2;
    else if (idx < 220) tier = 3;
    return {
      id: lvPrefix + '_' + String(idx + 1).padStart(3, '0'),
      level: meta.id,
      tier,
      word: item.word,
      phonetic: item.phonetic,
      correct: item.correct,
      example: item.example,
    };
  });

  // Assign 3 deterministic distinct distractors from the same level
  for (let i = 0; i < levelItems.length; i++) {
    const cur = levelItems[i];
    const used = new Set([cur.correct.toLowerCase()]);
    const dists = [];
    let step = (i * 17 + 7) % levelItems.length;
    let guard = 0;
    while (dists.length < 3 && guard < levelItems.length * 2) {
      const cand = levelItems[step];
      const key = cand.correct.toLowerCase();
      if (cand.id !== cur.id && !used.has(key)) {
        used.add(key);
        dists.push(cand.correct);
      }
      step = (step + 13) % levelItems.length;
      guard++;
    }
    cur.distractors = dists;
  }

  const t1 = levelItems.filter(w => w.tier === 1);
  summary[meta.id] = {
    total: levelItems.length,
    dupSkipped,
    invalidSkipped,
    len3Total: levelItems.filter(w => w.word.length === 3).length,
    len4Total: levelItems.filter(w => w.word.length === 4).length,
    tier1Count: t1.length,
    tier1Len3: t1.filter(w => w.word.length === 3).length,
    tier1Len4: t1.filter(w => w.word.length === 4).length,
  };

  allWords.push(...levelItems);
}

// Write full JSON (data/vocab_cefr.json)
const jsonPayload = {
  version: '3.0.0',
  levels: LEVEL_META,
  tiers: TIER_DEFS,
  words: allWords,
};
fs.writeFileSync(OUT_JSON, JSON.stringify(jsonPayload), 'utf8');

// Write compact browser JS (src/vocabCefrData.js) that hydrates distractors & exposes full API
const compactRows = allWords.map(w => [w.id, w.level, w.tier, w.word, w.phonetic, w.correct, w.example]);
const jsSource = `(function () {
  'use strict';

  var LEVELS = ${JSON.stringify(LEVEL_META)};
  var TIERS = ${JSON.stringify(TIER_DEFS)};
  var COMPACT_WORDS = ${JSON.stringify(compactRows)};

  function hydrateWords(rows) {
    var byLevel = {};
    var words = rows.map(function (r) {
      var item = {
        id: r[0],
        level: r[1],
        tier: r[2],
        word: r[3],
        phonetic: r[4],
        correct: r[5],
        example: r[6],
        distractors: [],
      };
      if (!byLevel[item.level]) byLevel[item.level] = [];
      byLevel[item.level].push(item);
      return item;
    });

    Object.keys(byLevel).forEach(function (lv) {
      var arr = byLevel[lv];
      var n = arr.length;
      for (var i = 0; i < n; i++) {
        var cur = arr[i];
        var used = {};
        used[cur.correct.toLowerCase()] = true;
        var dists = [];
        var idx = (i * 17 + 7) % n;
        var guard = 0;
        while (dists.length < 3 && guard < n * 2) {
          var cand = arr[idx];
          var k = cand.correct.toLowerCase();
          if (cand.id !== cur.id && !used[k]) {
            used[k] = true;
            dists.push(cand.correct);
          }
          idx = (idx + 13) % n;
          guard++;
        }
        cur.distractors = dists;
      }
    });
    return words;
  }

  var FALLBACK_DATA = {
    version: '3.0.0',
    levels: LEVELS,
    tiers: TIERS,
    words: hydrateWords(COMPACT_WORDS),
  };

  window.VOCAB_CEFR_FALLBACK = FALLBACK_DATA;

  function escapeRegExp(str) {
    return str.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&');
  }

  function buildBlankedExample(wordObj) {
    if (!wordObj || !wordObj.example || !wordObj.word) return '_____';
    var re = new RegExp('\\\\b' + escapeRegExp(wordObj.word) + '\\\\b', 'i');
    if (re.test(wordObj.example)) {
      return wordObj.example.replace(re, '_____');
    }
    return wordObj.example;
  }

  function getLevelWords(data, levelCode, unlockedTier) {
    var src = (data && Array.isArray(data.words)) ? data.words : FALLBACK_DATA.words;
    var maxTier = unlockedTier || 4;
    return src.filter(function (w) {
      return w.level === levelCode && (w.tier || 1) <= maxTier;
    });
  }

  function getAllLevelWords(data, levelCode) {
    var src = (data && Array.isArray(data.words)) ? data.words : FALLBACK_DATA.words;
    return src.filter(function (w) {
      return w.level === levelCode;
    });
  }

  function buildSmartWordPool(data, levelCode, poolMode, storageState) {
    var unlockedTier = (storageState && storageState.levelTiers && storageState.levelTiers[levelCode]) || 1;
    var levelWords = getLevelWords(data, levelCode, unlockedTier);
    if (!levelWords.length) return { words: [], modeUsed: 'all', weakCount: 0, studiedCount: 0, unlockedCount: 0 };

    var byId = {};
    levelWords.forEach(function (w) { byId[w.id] = w; });

    var weakIds = (storageState && Array.isArray(storageState.weakIds)) ? storageState.weakIds : [];
    var studiedIds = (storageState && Array.isArray(storageState.studiedIds)) ? storageState.studiedIds : [];

    var weakList = [];
    var studiedList = [];
    var seen = {};

    weakIds.forEach(function (id) {
      if (byId[id] && !seen[id]) {
        seen[id] = true;
        weakList.push(byId[id]);
      }
    });

    studiedIds.forEach(function (id) {
      if (byId[id] && !seen[id]) {
        seen[id] = true;
        studiedList.push(byId[id]);
      }
    });

    if (poolMode === 'all') {
      return {
        words: levelWords.slice(),
        modeUsed: 'all',
        weakCount: weakList.length,
        studiedCount: studiedList.length,
        unlockedCount: levelWords.length,
      };
    }

    var combined = weakList.concat(studiedList);
    if (combined.length < 5) {
      // Fallback: fill with unlocked level words (keeping weak/studied first!)
      var rest = levelWords.filter(function (w) { return !seen[w.id]; });
      return {
        words: combined.concat(rest),
        modeUsed: 'fallback_all',
        weakCount: weakList.length,
        studiedCount: studiedList.length,
        unlockedCount: levelWords.length,
      };
    }

    return {
      words: combined,
      modeUsed: 'smart',
      weakCount: weakList.length,
      studiedCount: studiedList.length,
      unlockedCount: levelWords.length,
    };
  }

  function loadVocabPack() {
    if (typeof window.fetch !== 'function' || (window.location && window.location.protocol === 'file:')) {
      return Promise.resolve({ source: 'fallback', data: FALLBACK_DATA });
    }
    return window.fetch('./data/vocab_cefr.json')
      .then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      })
      .then(function (json) {
        if (!json || !Array.isArray(json.words) || json.words.length < 120) {
          return { source: 'fallback', data: FALLBACK_DATA };
        }
        return { source: 'fetch', data: json };
      })
      .catch(function () {
        return { source: 'fallback', data: FALLBACK_DATA };
      });
  }

  window.VocabCefrLoader = {
    LEVELS: LEVELS,
    TIERS: TIERS,
    FALLBACK_DATA: FALLBACK_DATA,
    loadVocabPack: loadVocabPack,
    getLevelWords: getLevelWords,
    getAllLevelWords: getAllLevelWords,
    buildSmartWordPool: buildSmartWordPool,
    buildBlankedExample: buildBlankedExample,
  };
})();
`;

fs.writeFileSync(OUT_JS, jsSource, 'utf8');

console.log('TOTAL_UNIQUE_WORDS:', allWords.length);
console.log('JSON_BYTES:', fs.statSync(OUT_JSON).size);
console.log('JS_BYTES:', fs.statSync(OUT_JS).size);
console.log(JSON.stringify(summary, null, 2));
