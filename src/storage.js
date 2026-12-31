(function () {
  'use strict';

  var STORAGE_KEY = 'lexiplay_state_v5';
  var LEGACY_KEYS = ['lexiplay_state_v3', 'lexiplay_state_v2'];
  var VALID_LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  var VALID_RANKS = ['D', 'C', 'B', 'A', 'S'];

  function getLocalDateKey(offsetDays) {
    var d = new Date();
    if (offsetDays) d.setDate(d.getDate() + offsetDays);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function createDefaultCustomDeck() {
    return {
      enabled: false,
      name: 'Bộ từ lớp học',
      updatedAt: '',
      words: [],
    };
  }

  function createDefaultStreak() {
    return {
      count: 0,
      lastActiveDate: '',
      lastClaimDate: '',
      totalDays: 0,
    };
  }

  function createDefaultDailyQuests(dateKey) {
    return {
      date: dateKey || getLocalDateKey(),
      studyWords: 0,
      hillBestDist: 0,
      grammarExams: 0,
      claimed: {
        study10: false,
        hill200: false,
        grammar1: false,
      },
    };
  }

  var DAILY_QUEST_DEFS = [
    { id: 'study10', key: 'studyWords', title: 'Học 10 từ hôm nay', target: 10, reward: 150, unit: 'từ' },
    { id: 'hill200', key: 'hillBestDist', title: 'Chạy đạt 200m Hill Climb', target: 200, reward: 200, unit: 'm' },
    { id: 'grammar1', key: 'grammarExams', title: 'Hoàn thành 1 bài Ngữ pháp / Exam', target: 1, reward: 200, unit: 'bài' },
  ];

  function createDefaultPlaneStats() {
    return { firepower: 1, fireRate: 1, armor: 1 };
  }

  function createDefaultBikeStats() {
    return { maxSpeed: 1, nitro: 1, handling: 1 };
  }

  function createDefaultHillVehicleStats() {
    return { engine: 1, suspension: 1, tires: 1, fuel: 1 };
  }

  function createDefaultState() {
    return {
      version: 5,
      activeLevel: 'A1',
      poolMode: 'smart',
      gold: 0,
      levelTiers: { A1: 1, A2: 1, B1: 1, B2: 1, C1: 1, C2: 1 },
      studiedIds: [],
      masteredIds: [],
      weakIds: [],
      wordStats: {},
      studyBatchCount: 0,
      upgrades: {
        swift_boots: 0,
        pulse_core: 0,
        resonance_amp: 0,
        focus_clock: 0,
      },
      // v5 Hangar (Game #1 Echo Invaders)
      planes: {
        activePlaneId: 'viper',
        owned: ['viper'],
        upgrades: {
          viper: createDefaultPlaneStats(),
          falcon: createDefaultPlaneStats(),
          tempest: createDefaultPlaneStats(),
          aegis: createDefaultPlaneStats(),
        },
      },
      // v5 Garage (Game #3 Turbo Rider)
      bikes: {
        activeBikeId: 'urban',
        owned: ['urban'],
        upgrades: {
          urban: createDefaultBikeStats(),
          street: createDefaultBikeStats(),
          apex: createDefaultBikeStats(),
          hyperion: createDefaultBikeStats(),
        },
        milestones: { km3: false, km5: false, km10: false },
      },
      // v6 Hill Climb (Game #3: 5 Maps + 4 Vehicles + 4 Parts)
      hillClimb: {
        activeMapId: 'countryside',
        unlockedMaps: ['countryside'],
        activeVehicleId: 'jeep',
        ownedVehicles: ['jeep'],
        upgrades: {
          jeep: createDefaultHillVehicleStats(),
          motocross: createDefaultHillVehicleStats(),
          monster: createDefaultHillVehicleStats(),
          rally: createDefaultHillVehicleStats(),
        },
        bestDistByMap: {},
      },
      // v5 Driving License & English 15-Question Exam
      licenseRank: 'D',
      examStats: {
        totalTaken: 0,
        totalPassed: 0,
        bestScore: 0,
        lastScore: 0,
      },
      stats: {
        echoSurvivor: { bestWave: 0, bestScore: 0, bossesDefeated: 0, totalRuns: 0, byLevel: {} },
        flashBlitz: { bestScore: 0, bestStreak: 0, totalRuns: 0, byLevel: {} },
        nitroLexicon: { bestDist: 0, bestScore: 0, bestNearMiss: 0, totalRuns: 0, byLevel: {} },
        wordGrid: { bestScore: 0, bestBoards: 0, totalRuns: 0, byLevel: {} },
      },
      milestones: { wave5: false, wave10: false },
      studyGoldBuff: false,
      dailyQuests: createDefaultDailyQuests(),
      customDeck: createDefaultCustomDeck(),
      streak: createDefaultStreak(),
      achievements: { unlocked: {}, claimed: {} },
      dailyGridDoneDate: '',
      dailyGridCount: 0,
      settings: { silent: false, hard: false, simOffline: false, theme: 'day', bgm: true, haptic: true },
    };
  }

  function cleanIdArray(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {};
    return arr.filter(function (id) {
      if (typeof id !== 'string' || !id || seen[id]) return false;
      seen[id] = true;
      return true;
    });
  }

  function clampInt(v, min, max, fallback) {
    var n = Math.floor(Number(v));
    if (isNaN(n)) return fallback;
    return n < min ? min : n > max ? max : n;
  }

  function mergeState(raw) {
    var def = createDefaultState();
    if (!raw || typeof raw !== 'object') return def;

    if (VALID_LEVELS.indexOf(raw.activeLevel) !== -1) def.activeLevel = raw.activeLevel;
    if (raw.poolMode === 'smart' || raw.poolMode === 'all') def.poolMode = raw.poolMode;
    if (VALID_RANKS.indexOf(raw.licenseRank) !== -1) def.licenseRank = raw.licenseRank;

    def.gold = clampInt(raw.gold, 0, 9999999, 0);
    def.studyBatchCount = clampInt(raw.studyBatchCount, 0, 100, 0);
    def.studiedIds = cleanIdArray(raw.studiedIds);
    def.masteredIds = cleanIdArray(raw.masteredIds);
    def.weakIds = cleanIdArray(raw.weakIds);

    var rawTiers = raw.levelTiers || raw.unlockedTiers;
    if (rawTiers && typeof rawTiers === 'object') {
      VALID_LEVELS.forEach(function (lv) {
        def.levelTiers[lv] = clampInt(rawTiers[lv], 1, 4, 1);
      });
    }

    if (raw.wordStats && typeof raw.wordStats === 'object') {
      Object.keys(raw.wordStats).forEach(function (id) {
        var e = raw.wordStats[id];
        if (e && typeof e === 'object') {
          def.wordStats[id] = {
            right: clampInt(e.right, 0, 9999, 0),
            wrong: clampInt(e.wrong, 0, 9999, 0),
            streak: clampInt(e.streak, 0, 9999, 0),
          };
        }
      });
    }

    if (raw.upgrades && typeof raw.upgrades === 'object') {
      Object.keys(def.upgrades).forEach(function (k) {
        def.upgrades[k] = clampInt(raw.upgrades[k], 0, 5, 0);
      });
    }

    // Planes (Hangar)
    if (raw.planes && typeof raw.planes === 'object') {
      var validPlanes = ['viper', 'falcon', 'tempest', 'aegis'];
      var ownedP = cleanIdArray(raw.planes.owned).filter(function (id) { return validPlanes.indexOf(id) !== -1; });
      if (ownedP.indexOf('viper') === -1) ownedP.unshift('viper');
      def.planes.owned = ownedP;
      if (validPlanes.indexOf(raw.planes.activePlaneId) !== -1 && ownedP.indexOf(raw.planes.activePlaneId) !== -1) {
        def.planes.activePlaneId = raw.planes.activePlaneId;
      }
      if (raw.planes.upgrades && typeof raw.planes.upgrades === 'object') {
        validPlanes.forEach(function (pid) {
          var pu = raw.planes.upgrades[pid];
          if (pu && typeof pu === 'object') {
            def.planes.upgrades[pid] = {
              firepower: clampInt(pu.firepower, 1, 5, 1),
              fireRate: clampInt(pu.fireRate, 1, 5, 1),
              armor: clampInt(pu.armor, 1, 5, 1),
            };
          }
        });
      }
    }

    // Bikes (Garage)
    if (raw.bikes && typeof raw.bikes === 'object') {
      var validBikes = ['urban', 'street', 'apex', 'hyperion'];
      var ownedB = cleanIdArray(raw.bikes.owned).filter(function (id) { return validBikes.indexOf(id) !== -1; });
      if (ownedB.indexOf('urban') === -1) ownedB.unshift('urban');
      def.bikes.owned = ownedB;
      if (validBikes.indexOf(raw.bikes.activeBikeId) !== -1 && ownedB.indexOf(raw.bikes.activeBikeId) !== -1) {
        def.bikes.activeBikeId = raw.bikes.activeBikeId;
      }
      if (raw.bikes.upgrades && typeof raw.bikes.upgrades === 'object') {
        validBikes.forEach(function (bid) {
          var bu = raw.bikes.upgrades[bid];
          if (bu && typeof bu === 'object') {
            def.bikes.upgrades[bid] = {
              maxSpeed: clampInt(bu.maxSpeed, 1, 5, 1),
              nitro: clampInt(bu.nitro, 1, 5, 1),
              handling: clampInt(bu.handling, 1, 5, 1),
            };
          }
        });
      }
      if (raw.bikes.milestones && typeof raw.bikes.milestones === 'object') {
        def.bikes.milestones.km3 = Boolean(raw.bikes.milestones.km3);
        def.bikes.milestones.km5 = Boolean(raw.bikes.milestones.km5);
        def.bikes.milestones.km10 = Boolean(raw.bikes.milestones.km10);
      }
    }

    // v6 Hill Climb Maps & Vehicles
    if (raw.hillClimb && typeof raw.hillClimb === 'object') {
      var validMaps = ['countryside', 'canyon', 'desert', 'arctic', 'moon'];
      var validVehicles = ['jeep', 'motocross', 'monster', 'rally'];
      var unlM = cleanIdArray(raw.hillClimb.unlockedMaps).filter(function (id) { return validMaps.indexOf(id) !== -1; });
      if (unlM.indexOf('countryside') === -1) unlM.unshift('countryside');
      def.hillClimb.unlockedMaps = unlM;
      if (validMaps.indexOf(raw.hillClimb.activeMapId) !== -1) {
        def.hillClimb.activeMapId = raw.hillClimb.activeMapId;
      }

      var ownV = cleanIdArray(raw.hillClimb.ownedVehicles).filter(function (id) { return validVehicles.indexOf(id) !== -1; });
      if (ownV.indexOf('jeep') === -1) ownV.unshift('jeep');
      def.hillClimb.ownedVehicles = ownV;
      if (validVehicles.indexOf(raw.hillClimb.activeVehicleId) !== -1 && ownV.indexOf(raw.hillClimb.activeVehicleId) !== -1) {
        def.hillClimb.activeVehicleId = raw.hillClimb.activeVehicleId;
      }

      if (raw.hillClimb.upgrades && typeof raw.hillClimb.upgrades === 'object') {
        validVehicles.forEach(function (vid) {
          var vu = raw.hillClimb.upgrades[vid];
          if (vu && typeof vu === 'object') {
            def.hillClimb.upgrades[vid] = {
              engine: clampInt(vu.engine, 1, 5, 1),
              suspension: clampInt(vu.suspension, 1, 5, 1),
              tires: clampInt(vu.tires, 1, 5, 1),
              fuel: clampInt(vu.fuel, 1, 5, 1),
            };
          }
        });
      }

      if (raw.hillClimb.bestDistByMap && typeof raw.hillClimb.bestDistByMap === 'object') {
        validMaps.forEach(function (mid) {
          if (raw.hillClimb.bestDistByMap[mid] !== undefined) {
            def.hillClimb.bestDistByMap[mid] = clampInt(raw.hillClimb.bestDistByMap[mid], 0, 9999999, 0);
          }
        });
      }
    }

    // Exam stats
    if (raw.examStats && typeof raw.examStats === 'object') {
      def.examStats.totalTaken = clampInt(raw.examStats.totalTaken, 0, 9999, 0);
      def.examStats.totalPassed = clampInt(raw.examStats.totalPassed, 0, 9999, 0);
      def.examStats.bestScore = clampInt(raw.examStats.bestScore, 0, 15, 0);
      def.examStats.lastScore = clampInt(raw.examStats.lastScore, 0, 15, 0);
    }

    // Per-game stats
    if (raw.stats && typeof raw.stats === 'object') {
      if (raw.stats.echoSurvivor) {
        var es = raw.stats.echoSurvivor;
        def.stats.echoSurvivor.bestWave = clampInt(es.bestWave, 0, 999, 0);
        def.stats.echoSurvivor.bestScore = clampInt(es.bestScore, 0, 99999999, 0);
        def.stats.echoSurvivor.bossesDefeated = clampInt(es.bossesDefeated, 0, 9999, 0);
        def.stats.echoSurvivor.totalRuns = clampInt(es.totalRuns, 0, 99999, 0);
        if (es.byLevel) {
          VALID_LEVELS.forEach(function (lv) {
            if (es.byLevel[lv]) {
              def.stats.echoSurvivor.byLevel[lv] = {
                bestWave: clampInt(es.byLevel[lv].bestWave, 0, 999, 0),
                bestScore: clampInt(es.byLevel[lv].bestScore, 0, 99999999, 0),
              };
            }
          });
        }
      }
      if (raw.stats.flashBlitz) {
        var fb = raw.stats.flashBlitz;
        def.stats.flashBlitz.bestScore = clampInt(fb.bestScore, 0, 99999999, 0);
        def.stats.flashBlitz.bestStreak = clampInt(fb.bestStreak, 0, 9999, 0);
        def.stats.flashBlitz.totalRuns = clampInt(fb.totalRuns, 0, 99999, 0);
        if (fb.byLevel) {
          VALID_LEVELS.forEach(function (lv) {
            if (fb.byLevel[lv]) {
              def.stats.flashBlitz.byLevel[lv] = {
                bestScore: clampInt(fb.byLevel[lv].bestScore, 0, 99999999, 0),
                bestStreak: clampInt(fb.byLevel[lv].bestStreak, 0, 9999, 0),
              };
            }
          });
        }
      }
      if (raw.stats.nitroLexicon) {
        var nl = raw.stats.nitroLexicon;
        def.stats.nitroLexicon.bestDist = clampInt(nl.bestDist, 0, 9999999, 0);
        def.stats.nitroLexicon.bestScore = clampInt(nl.bestScore, 0, 99999999, 0);
        def.stats.nitroLexicon.bestNearMiss = clampInt(nl.bestNearMiss, 0, 9999, 0);
        def.stats.nitroLexicon.totalRuns = clampInt(nl.totalRuns, 0, 99999, 0);
        if (nl.byLevel) {
          VALID_LEVELS.forEach(function (lv) {
            if (nl.byLevel[lv]) {
              def.stats.nitroLexicon.byLevel[lv] = {
                bestDist: clampInt(nl.byLevel[lv].bestDist, 0, 9999999, 0),
                bestScore: clampInt(nl.byLevel[lv].bestScore, 0, 99999999, 0),
              };
            }
          });
        }
      }
      if (raw.stats.wordGrid) {
        var wg = raw.stats.wordGrid;
        def.stats.wordGrid.bestScore = clampInt(wg.bestScore, 0, 99999999, 0);
        def.stats.wordGrid.bestBoards = clampInt(wg.bestBoards, 0, 9999, 0);
        def.stats.wordGrid.totalRuns = clampInt(wg.totalRuns, 0, 99999, 0);
        if (wg.byLevel) {
          VALID_LEVELS.forEach(function (lv) {
            if (wg.byLevel[lv]) {
              def.stats.wordGrid.byLevel[lv] = {
                bestScore: clampInt(wg.byLevel[lv].bestScore, 0, 99999999, 0),
                bestBoards: clampInt(wg.byLevel[lv].bestBoards, 0, 9999, 0),
              };
            }
          });
        }
      }
    }

    if (raw.milestones && typeof raw.milestones === 'object') {
      def.milestones.wave5 = Boolean(raw.milestones.wave5);
      def.milestones.wave10 = Boolean(raw.milestones.wave10);
    }

    def.studyGoldBuff = Boolean(raw.studyGoldBuff);

    var todayKey = getLocalDateKey();
    if (raw.dailyQuests && typeof raw.dailyQuests === 'object' && raw.dailyQuests.date === todayKey) {
      def.dailyQuests.date = todayKey;
      def.dailyQuests.studyWords = clampInt(raw.dailyQuests.studyWords, 0, 9999, 0);
      def.dailyQuests.hillBestDist = clampInt(raw.dailyQuests.hillBestDist, 0, 999999, 0);
      def.dailyQuests.grammarExams = clampInt(raw.dailyQuests.grammarExams, 0, 999, 0);
      if (raw.dailyQuests.claimed && typeof raw.dailyQuests.claimed === 'object') {
        def.dailyQuests.claimed.study10 = Boolean(raw.dailyQuests.claimed.study10);
        def.dailyQuests.claimed.hill200 = Boolean(raw.dailyQuests.claimed.hill200);
        def.dailyQuests.claimed.grammar1 = Boolean(raw.dailyQuests.claimed.grammar1);
      }
    }

    // v9.0 Custom Deck
    if (raw.customDeck && typeof raw.customDeck === 'object') {
      def.customDeck.name = String(raw.customDeck.name || 'Bộ từ lớp học').slice(0, 48);
      def.customDeck.updatedAt = String(raw.customDeck.updatedAt || '');
      if (Array.isArray(raw.customDeck.words)) {
        var cleanWords = [];
        for (var cw = 0; cw < raw.customDeck.words.length && cleanWords.length < 100; cw++) {
          var item = raw.customDeck.words[cw];
          if (!item || typeof item.word !== 'string' || !item.word.trim()) continue;
          var mean = String(item.meaningVi || item.correct || '').trim();
          if (!mean) continue;
          cleanWords.push({
            id: String(item.id || ('cust_' + String(cleanWords.length + 1).padStart(2, '0'))),
            level: 'CUSTOM',
            tier: 1,
            word: item.word.trim(),
            phonetic: String(item.phonetic || ''),
            meaningVi: mean,
            correct: mean,
            distractors: Array.isArray(item.distractors) ? item.distractors.slice(0, 3) : [],
            example: String(item.example || ''),
          });
        }
        def.customDeck.words = cleanWords;
      }
      def.customDeck.enabled = Boolean(raw.customDeck.enabled) && def.customDeck.words.length >= 4;
    }

    // v9.0 Login Streak 7 Days
    if (raw.streak && typeof raw.streak === 'object') {
      def.streak.count = clampInt(raw.streak.count, 0, 7, 0);
      def.streak.lastActiveDate = String(raw.streak.lastActiveDate || '');
      def.streak.lastClaimDate = String(raw.streak.lastClaimDate || '');
      def.streak.totalDays = clampInt(raw.streak.totalDays, 0, 99999, 0);
    }

    // v9.0 Achievements
    if (raw.achievements && typeof raw.achievements === 'object') {
      if (raw.achievements.unlocked && typeof raw.achievements.unlocked === 'object') {
        Object.keys(raw.achievements.unlocked).forEach(function (k) {
          if (raw.achievements.unlocked[k]) def.achievements.unlocked[k] = true;
        });
      }
      if (raw.achievements.claimed && typeof raw.achievements.claimed === 'object') {
        Object.keys(raw.achievements.claimed).forEach(function (k) {
          if (raw.achievements.claimed[k]) def.achievements.claimed[k] = true;
        });
      }
    }

    // v9.0 Daily Word Grid Challenge
    def.dailyGridDoneDate = String(raw.dailyGridDoneDate || '');
    def.dailyGridCount = clampInt(raw.dailyGridCount, 0, 99999, 0);

    if (raw.settings && typeof raw.settings === 'object') {
      def.settings.silent = Boolean(raw.settings.silent);
      def.settings.hard = def.settings.silent ? false : Boolean(raw.settings.hard);
      def.settings.simOffline = Boolean(raw.settings.simOffline);
      if (raw.settings.theme === 'dusk' || raw.settings.theme === 'day') def.settings.theme = raw.settings.theme;
      if (typeof raw.settings.bgm === 'boolean') def.settings.bgm = raw.settings.bgm;
      if (typeof raw.settings.haptic === 'boolean') def.settings.haptic = raw.settings.haptic;
    }
    try {
      var savedTheme = window.localStorage.getItem('lexiplay_theme');
      if (savedTheme === 'dusk' || savedTheme === 'day') def.settings.theme = savedTheme;
    } catch (_e) {}

    return def;
  }

  var state = createDefaultState();

  function load() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        state = mergeState(JSON.parse(raw));
      } else {
        var migrated = null;
        for (var i = 0; i < LEGACY_KEYS.length; i++) {
          var leg = window.localStorage.getItem(LEGACY_KEYS[i]);
          if (leg) { migrated = leg; break; }
        }
        if (migrated) {
          state = mergeState(JSON.parse(migrated));
          save();
        } else {
          state = createDefaultState();
        }
      }
    } catch (_err) {
      state = createDefaultState();
    }
    return state;
  }

  function save() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (_err) {
      return false;
    }
  }

  function getState() { return state; }

  function addUnique(list, id) { if (id && list.indexOf(id) === -1) list.push(id); }
  function addFrontUnique(list, id) {
    if (!id) return;
    var idx = list.indexOf(id);
    if (idx !== -1) list.splice(idx, 1);
    list.unshift(id);
  }
  function removeItem(list, id) { var idx = list.indexOf(id); if (idx !== -1) list.splice(idx, 1); }

  function ensureDailyQuestsCurrent() {
    var today = getLocalDateKey();
    if (!state.dailyQuests || state.dailyQuests.date !== today) {
      state.dailyQuests = createDefaultDailyQuests(today);
      save();
    }
    return state.dailyQuests;
  }

  function getDailyQuests() {
    var dq = ensureDailyQuestsCurrent();
    return DAILY_QUEST_DEFS.map(function (def) {
      var cur = Math.min(def.target, dq[def.key] || 0);
      var claimed = Boolean(dq.claimed && dq.claimed[def.id]);
      return {
        id: def.id,
        title: def.title,
        progress: cur,
        rawProgress: dq[def.key] || 0,
        target: def.target,
        unit: def.unit,
        reward: def.reward,
        ready: cur >= def.target && !claimed,
        claimed: claimed,
      };
    });
  }

  function claimDailyQuest(questId) {
    var dq = ensureDailyQuestsCurrent();
    var def = null;
    for (var i = 0; i < DAILY_QUEST_DEFS.length; i++) {
      if (DAILY_QUEST_DEFS[i].id === questId) { def = DAILY_QUEST_DEFS[i]; break; }
    }
    if (!def) return { ok: false, reason: 'invalid' };
    if (dq.claimed[def.id]) return { ok: false, reason: 'already_claimed' };
    if ((dq[def.key] || 0) < def.target) return { ok: false, reason: 'not_ready' };
    dq.claimed[def.id] = true;
    state.gold += def.reward;
    save();
    return { ok: true, id: def.id, reward: def.reward, gold: state.gold };
  }

  function activateStudyGoldBuff() {
    state.studyGoldBuff = true;
    save();
    return true;
  }

  function hasStudyGoldBuff() {
    return Boolean(state.studyGoldBuff);
  }

  function consumeStudyGoldBuff(baseGold) {
    var base = Math.max(0, Math.floor(Number(baseGold) || 0));
    if (!state.studyGoldBuff || base <= 0) {
      return { applied: false, bonus: 0, total: base };
    }
    state.studyGoldBuff = false;
    var bonus = Math.max(1, Math.round(base * 0.5));
    state.gold += bonus;
    save();
    return { applied: true, bonus: bonus, total: base + bonus };
  }

  // ==================== v9.0 CUSTOM WORD DECK (CLASSROOM VOCAB) ====================
  function parseCustomDeckText(rawText) {
    var lines = String(rawText || '').split(/\r?\n/);
    var parsed = [];
    var seen = {};
    var fallbackDists = ['cộng thêm', 'không khí', 'người bạn', 'lịch trình', 'khám phá', 'hoàn thành'];

    for (var i = 0; i < lines.length && parsed.length < 100; i++) {
      var ln = lines[i].trim();
      if (!ln) continue;
      var parts = null;
      if (ln.indexOf('|') !== -1) parts = ln.split('|');
      else if (ln.indexOf(' - ') !== -1) parts = ln.split(' - ');
      else if (ln.indexOf('\t') !== -1) parts = ln.split('\t');
      else if (ln.indexOf(',') !== -1) parts = ln.split(',');
      else if (ln.indexOf(':') !== -1) parts = ln.split(':');
      else if (ln.indexOf('-') !== -1) parts = ln.split('-');
      if (!parts || parts.length < 2) continue;

      var w = String(parts[0] || '').replace(/[<>]/g, '').trim();
      var m = String(parts[1] || '').replace(/[<>]/g, '').trim();
      var ex = parts.length >= 3 ? parts.slice(2).join(' - ').replace(/[<>]/g, '').trim() : '';
      if (!w || !m) continue;
      var key = w.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;

      parsed.push({
        id: 'cust_' + String(parsed.length + 1).padStart(2, '0'),
        level: 'CUSTOM',
        tier: 1,
        word: w,
        phonetic: '',
        meaningVi: m,
        correct: m,
        distractors: [],
        example: ex,
      });
    }

    // Generate distractors dynamically from sibling meanings + fallback
    for (var j = 0; j < parsed.length; j++) {
      var cur = parsed[j];
      var used = {};
      used[cur.meaningVi.toLowerCase()] = true;
      var d = [];
      for (var k = 1; k < parsed.length && d.length < 3; k++) {
        var cand = parsed[(j + k * 3) % parsed.length];
        var mk = cand.meaningVi.toLowerCase();
        if (!used[mk]) { used[mk] = true; d.push(cand.meaningVi); }
      }
      for (var f = 0; f < fallbackDists.length && d.length < 3; f++) {
        if (!used[fallbackDists[f]]) { used[fallbackDists[f]] = true; d.push(fallbackDists[f]); }
      }
      cur.distractors = d;
    }

    return parsed;
  }

  function saveCustomDeck(name, rawText, enableNow) {
    var words = parseCustomDeckText(rawText);
    if (words.length < 4) {
      return { ok: false, count: words.length, error: 'Cần tối thiểu 4 dòng hợp lệ (VD: airport - sân bay).' };
    }
    state.customDeck = {
      enabled: enableNow !== false,
      name: String(name || 'Bộ từ lớp học').replace(/[<>]/g, '').trim().slice(0, 48) || 'Bộ từ lớp học',
      updatedAt: getLocalDateKey(),
      words: words,
    };
    checkAchievements();
    save();
    return { ok: true, count: words.length, deck: state.customDeck };
  }

  function setCustomDeckEnabled(flag) {
    if (!state.customDeck) state.customDeck = createDefaultCustomDeck();
    if (flag && (!state.customDeck.words || state.customDeck.words.length < 4)) {
      return { ok: false, error: 'Chưa có đủ 4 từ trong Bộ từ riêng.' };
    }
    state.customDeck.enabled = Boolean(flag);
    if (state.customDeck.enabled) checkAchievements();
    save();
    return { ok: true, enabled: state.customDeck.enabled };
  }

  function clearCustomDeck() {
    state.customDeck = createDefaultCustomDeck();
    save();
    return { ok: true };
  }

  function getCustomDeck() {
    if (!state.customDeck) state.customDeck = createDefaultCustomDeck();
    return state.customDeck;
  }

  // ==================== v9.0 LOGIN STREAK 7 DAYS ====================
  function syncDailyStreak(overrideToday) {
    if (!state.streak) state.streak = createDefaultStreak();
    var today = overrideToday || getLocalDateKey(0);
    var yesterday = overrideToday ? '' : getLocalDateKey(-1);
    if (overrideToday) {
      var parts = overrideToday.split('-').map(Number);
      var dObj = new Date(parts[0], parts[1] - 1, parts[2] - 1);
      yesterday = dObj.getFullYear() + '-' + String(dObj.getMonth() + 1).padStart(2, '0') + '-' + String(dObj.getDate()).padStart(2, '0');
    }

    if (state.streak.lastActiveDate === today) {
      if (state.streak.count < 1) state.streak.count = 1;
    } else if (state.streak.lastActiveDate === yesterday && state.streak.count >= 1) {
      state.streak.count = (state.streak.count % 7) + 1;
      state.streak.totalDays += 1;
      state.streak.lastActiveDate = today;
      save();
    } else {
      state.streak.count = 1;
      state.streak.totalDays += 1;
      state.streak.lastActiveDate = today;
      save();
    }
    return getStreakInfo(today);
  }

  function getStreakInfo(overrideToday) {
    if (!state.streak) state.streak = createDefaultStreak();
    var today = overrideToday || getLocalDateKey(0);
    var rewards = (window.ECHO_CONFIG && window.ECHO_CONFIG.V9_SPEC && window.ECHO_CONFIG.V9_SPEC.streakRewards) || [50, 75, 100, 125, 150, 200, 300];
    var day = Math.max(1, Math.min(7, state.streak.count || 1));
    var canClaim = state.streak.lastClaimDate !== today;
    return {
      day: day,
      count: day,
      totalDays: state.streak.totalDays || 1,
      canClaimToday: canClaim,
      todayReward: rewards[day - 1] || 50,
      rewards: rewards,
      day7Buff: day === 7,
    };
  }

  function claimDailyStreak(overrideToday) {
    var today = overrideToday || getLocalDateKey(0);
    syncDailyStreak(today);
    var info = getStreakInfo(today);
    if (!info.canClaimToday) {
      return { ok: false, reason: 'already_claimed', info: info };
    }
    state.streak.lastClaimDate = today;
    state.gold += info.todayReward;
    var buffGranted = false;
    if (info.day === 7) {
      state.studyGoldBuff = true;
      buffGranted = true;
    }
    save();
    return { ok: true, day: info.day, reward: info.todayReward, buffGranted: buffGranted, gold: state.gold };
  }

  // ==================== v9.0 8 ACHIEVEMENTS ====================
  function getAchievementDefs() {
    return (window.ECHO_CONFIG && window.ECHO_CONFIG.V9_SPEC && window.ECHO_CONFIG.V9_SPEC.achievements) || [
      { id: 'ach_first_study', name: 'Khởi Động Ngôn Ngữ', desc: 'Học xong ít nhất 10 từ vựng', reward: 60 },
      { id: 'ach_master_30', name: 'Trí Nhớ Thép', desc: 'Thuộc vững 30 từ vựng', reward: 150 },
      { id: 'ach_custom_deck', name: 'Giáo Án Của Tôi', desc: 'Tạo & bật 1 Bộ từ riêng (≥4 từ)', reward: 80 },
      { id: 'ach_echo_boss', name: 'Thợ Săn Boss', desc: 'Hạ gục ít nhất 1 Boss Game #1', reward: 120 },
      { id: 'ach_blitz_fever', name: 'Bùng Nổ Tốc Độ', desc: 'Đạt Streak ≥ 10 ở Flash Blitz', reward: 100 },
      { id: 'ach_hill_300', name: 'Chinh Phục Dốc Cao', desc: 'Đạt ≥ 300m ở bất kỳ Map Hill Climb nào', reward: 150 },
      { id: 'ach_grid_daily', name: 'Thợ Tìm Từ Hôm Nay', desc: 'Hoàn thành 1 bảng Thử thách hôm nay', reward: 100 },
      { id: 'ach_exam_pass', name: 'Bằng Lái Ngoại Ngữ', desc: 'Đậu tối thiểu 1 kỳ thi 15 câu', reward: 200 },
    ];
  }

  function isAchievementMet(id) {
    if (id === 'ach_first_study') return state.studiedIds.length >= 10;
    if (id === 'ach_master_30') return state.masteredIds.length >= 30;
    if (id === 'ach_custom_deck') return Boolean(state.customDeck && state.customDeck.enabled && state.customDeck.words.length >= 4);
    if (id === 'ach_echo_boss') return (state.stats.echoSurvivor.bossesDefeated || 0) >= 1;
    if (id === 'ach_blitz_fever') return (state.stats.flashBlitz.bestStreak || 0) >= 10;
    if (id === 'ach_hill_300') {
      if ((state.stats.nitroLexicon.bestDist || 0) >= 300) return true;
      var byMap = (state.hillClimb && state.hillClimb.bestDistByMap) || {};
      var keys = Object.keys(byMap);
      for (var i = 0; i < keys.length; i++) if (byMap[keys[i]] >= 300) return true;
      return false;
    }
    if (id === 'ach_grid_daily') return (state.dailyGridCount || 0) >= 1 || Boolean(state.dailyGridDoneDate);
    if (id === 'ach_exam_pass') return (state.examStats.totalPassed || 0) >= 1;
    return false;
  }

  function checkAchievements() {
    if (!state.achievements) state.achievements = { unlocked: {}, claimed: {} };
    var defs = getAchievementDefs();
    var newlyUnlocked = [];
    for (var i = 0; i < defs.length; i++) {
      var def = defs[i];
      if (!state.achievements.unlocked[def.id] && isAchievementMet(def.id)) {
        state.achievements.unlocked[def.id] = true;
        newlyUnlocked.push(def);
      }
    }
    if (newlyUnlocked.length) save();
    return newlyUnlocked;
  }

  function getAchievements() {
    checkAchievements();
    var defs = getAchievementDefs();
    return defs.map(function (def) {
      var unlocked = Boolean(state.achievements.unlocked[def.id]);
      var claimed = Boolean(state.achievements.claimed[def.id]);
      return {
        id: def.id,
        name: def.name,
        desc: def.desc,
        reward: def.reward,
        unlocked: unlocked,
        claimed: claimed,
        ready: unlocked && !claimed,
      };
    });
  }

  function claimAchievement(achId) {
    checkAchievements();
    var defs = getAchievementDefs();
    var def = null;
    for (var i = 0; i < defs.length; i++) if (defs[i].id === achId) { def = defs[i]; break; }
    if (!def) return { ok: false, reason: 'invalid' };
    if (!state.achievements.unlocked[def.id]) return { ok: false, reason: 'locked' };
    if (state.achievements.claimed[def.id]) return { ok: false, reason: 'already_claimed' };
    state.achievements.claimed[def.id] = true;
    state.gold += def.reward;
    save();
    return { ok: true, id: def.id, name: def.name, reward: def.reward, gold: state.gold };
  }

  // ==================== v9.0 DAILY WORD GRID CHALLENGE ====================
  function isDailyGridDoneToday(overrideToday) {
    var today = overrideToday || getLocalDateKey(0);
    return state.dailyGridDoneDate === today;
  }

  function recordDailyGridWin(overrideToday) {
    var today = overrideToday || getLocalDateKey(0);
    var firstToday = state.dailyGridDoneDate !== today;
    var reward = (window.ECHO_CONFIG && window.ECHO_CONFIG.V9_SPEC && window.ECHO_CONFIG.V9_SPEC.wordGrid3d.dailyRewardGold) || 80;
    state.dailyGridCount = (state.dailyGridCount || 0) + 1;
    if (firstToday) {
      state.dailyGridDoneDate = today;
      state.gold += reward;
    }
    checkAchievements();
    save();
    return { firstToday: firstToday, rewardGold: firstToday ? reward : 0, gold: state.gold };
  }

  function setActiveLevel(levelId) {
    if (VALID_LEVELS.indexOf(levelId) === -1) return false;
    state.activeLevel = levelId;
    save();
    return true;
  }

  function setPoolMode(mode) {
    if (mode !== 'smart' && mode !== 'all') return false;
    state.poolMode = mode;
    save();
    return true;
  }

  function getUnlockedTier(levelCode) {
    var lv = VALID_LEVELS.indexOf(levelCode) !== -1 ? levelCode : state.activeLevel;
    return (state.levelTiers && state.levelTiers[lv]) || 1;
  }

  function getNextTierInfo(levelCode) {
    var cur = getUnlockedTier(levelCode);
    if (cur >= 4) return null;
    var tiers = (window.ECHO_CONFIG && window.ECHO_CONFIG.TIER_DEFS) || [
      { tier: 1, cost: 0, name: 'Gói Khởi Đầu' },
      { tier: 2, cost: 500, name: 'Mở Rộng I' },
      { tier: 3, cost: 900, name: 'Mở Rộng II' },
      { tier: 4, cost: 1200, name: 'Mở Rộng III (Full)' },
    ];
    for (var i = 0; i < tiers.length; i++) if (tiers[i].tier === cur + 1) return tiers[i];
    return null;
  }

  function unlockNextTier(levelCode) {
    var lv = VALID_LEVELS.indexOf(levelCode) !== -1 ? levelCode : state.activeLevel;
    var next = getNextTierInfo(lv);
    if (!next) return { ok: false, reason: 'maxed', tier: 4, gold: state.gold };
    if (state.gold < next.cost) return { ok: false, reason: 'insufficient_gold', needed: next.cost, gold: state.gold };
    state.gold -= next.cost;
    state.levelTiers[lv] = next.tier;
    save();
    return { ok: true, tier: next.tier, cost: next.cost, gold: state.gold, level: lv };
  }

  function addGold(amount) {
    var delta = Math.max(0, Math.floor(Number(amount) || 0));
    state.gold += delta;
    save();
    return state.gold;
  }

  function spendGold(amount) {
    var cost = Math.max(0, Math.floor(Number(amount) || 0));
    if (state.gold < cost) return { ok: false, gold: state.gold };
    state.gold -= cost;
    save();
    return { ok: true, gold: state.gold };
  }

  function buyUpgrade(upgradeId, cost, maxLevel) {
    var cur = state.upgrades[upgradeId] || 0;
    if (cur >= maxLevel) return { ok: false, reason: 'maxed' };
    if (state.gold < cost) return { ok: false, reason: 'insufficient_gold' };
    state.gold -= cost;
    state.upgrades[upgradeId] = cur + 1;
    save();
    return { ok: true, level: state.upgrades[upgradeId], gold: state.gold };
  }

  // ==================== HANGAR (PLANES) ====================
  function buyOrSelectPlane(planeId) {
    var cfg = window.ECHO_CONFIG;
    var spec = cfg ? cfg.getPlaneById(planeId) : null;
    if (!spec) return { ok: false, reason: 'invalid' };
    if (state.planes.owned.indexOf(planeId) !== -1) {
      state.planes.activePlaneId = planeId;
      save();
      return { ok: true, action: 'selected', plane: spec };
    }
    if (state.gold < spec.cost) return { ok: false, reason: 'insufficient_gold', needed: spec.cost };
    state.gold -= spec.cost;
    state.planes.owned.push(planeId);
    state.planes.activePlaneId = planeId;
    save();
    return { ok: true, action: 'bought', plane: spec, gold: state.gold };
  }

  function upgradePlaneStat(planeId, statKey) {
    if (state.planes.owned.indexOf(planeId) === -1) return { ok: false, reason: 'not_owned' };
    var upg = state.planes.upgrades[planeId];
    if (!upg || typeof upg[statKey] !== 'number') return { ok: false, reason: 'invalid_stat' };
    if (upg[statKey] >= 5) return { ok: false, reason: 'maxed' };
    var cost = window.ECHO_CONFIG ? window.ECHO_CONFIG.planeUpgradeCost(upg[statKey]) : 100;
    if (state.gold < cost) return { ok: false, reason: 'insufficient_gold', needed: cost };
    state.gold -= cost;
    upg[statKey] += 1;
    save();
    return { ok: true, level: upg[statKey], cost: cost, gold: state.gold };
  }

  // ==================== v6 HILL CLIMB (5 MAPS + 4 VEHICLES + 4 PARTS) ====================
  function isMapUnlocked(mapId) {
    if (state.hillClimb.unlockedMaps.indexOf(mapId) !== -1) return true;
    var spec = window.ECHO_CONFIG ? window.ECHO_CONFIG.getHillMapById(mapId) : null;
    if (spec && spec.unlockByGoldOrLicense && hasLicenseFor(spec.reqLicense)) return true;
    return false;
  }

  function buyOrSelectMap(mapId) {
    var spec = window.ECHO_CONFIG ? window.ECHO_CONFIG.getHillMapById(mapId) : null;
    if (!spec || spec.id !== mapId) return { ok: false, reason: 'invalid' };
    if (isMapUnlocked(mapId)) {
      if (state.hillClimb.unlockedMaps.indexOf(mapId) === -1) state.hillClimb.unlockedMaps.push(mapId);
      state.hillClimb.activeMapId = mapId;
      save();
      return { ok: true, action: 'selected', map: spec };
    }
    if (state.gold < spec.cost) return { ok: false, reason: 'insufficient_gold', needed: spec.cost };
    state.gold -= spec.cost;
    state.hillClimb.unlockedMaps.push(mapId);
    state.hillClimb.activeMapId = mapId;
    save();
    return { ok: true, action: 'bought', map: spec, gold: state.gold };
  }

  function buyOrSelectVehicle(vehicleId) {
    var spec = window.ECHO_CONFIG ? window.ECHO_CONFIG.getHillVehicleById(vehicleId) : null;
    if (!spec || spec.id !== vehicleId) return { ok: false, reason: 'invalid' };
    if (state.hillClimb.ownedVehicles.indexOf(vehicleId) !== -1) {
      state.hillClimb.activeVehicleId = vehicleId;
      save();
      return { ok: true, action: 'selected', vehicle: spec };
    }
    if (!hasLicenseFor(spec.reqLicense)) {
      return { ok: false, reason: 'need_license', reqLicense: spec.reqLicense };
    }
    if (state.gold < spec.cost) return { ok: false, reason: 'insufficient_gold', needed: spec.cost };
    state.gold -= spec.cost;
    state.hillClimb.ownedVehicles.push(vehicleId);
    state.hillClimb.activeVehicleId = vehicleId;
    save();
    return { ok: true, action: 'bought', vehicle: spec, gold: state.gold };
  }

  function upgradeVehiclePart(vehicleId, partKey) {
    if (state.hillClimb.ownedVehicles.indexOf(vehicleId) === -1) return { ok: false, reason: 'not_owned' };
    var upg = state.hillClimb.upgrades[vehicleId];
    if (!upg || typeof upg[partKey] !== 'number') return { ok: false, reason: 'invalid_part' };
    var cap = getMaxBikeUpgradeLv();
    if (upg[partKey] >= 5) return { ok: false, reason: 'maxed' };
    if (upg[partKey] >= cap) return { ok: false, reason: 'license_cap', cap: cap };
    var cost = window.ECHO_CONFIG ? window.ECHO_CONFIG.vehiclePartUpgradeCost(upg[partKey]) : 110;
    if (state.gold < cost) return { ok: false, reason: 'insufficient_gold', needed: cost };
    state.gold -= cost;
    upg[partKey] += 1;
    save();
    return { ok: true, level: upg[partKey], cost: cost, gold: state.gold };
  }

  function recordHillRun(levelId, mapId, distM, score, flipsCount) {
    var baseRec = recordNitroRun(levelId, distM, score, flipsCount);
    var d = Math.max(0, Math.floor(Number(distM) || 0));
    var prevMapBest = state.hillClimb.bestDistByMap[mapId] || 0;
    var newMapBest = d > prevMapBest;
    if (newMapBest) state.hillClimb.bestDistByMap[mapId] = d;
    save();
    return {
      newBestDist: baseRec.newBestDist,
      newBestScore: baseRec.newBestScore,
      levelBestDist: baseRec.levelBestDist,
      newMapBest: newMapBest,
      mapBestDist: state.hillClimb.bestDistByMap[mapId] || d,
    };
  }

  // ==================== GARAGE (BIKES) & LICENSE ====================
  function getMaxBikeUpgradeLv() {
    var r = state.licenseRank || 'D';
    if (r === 'D') return 3;
    if (r === 'C') return 4;
    return 5;
  }

  function hasLicenseFor(reqRank) {
    var idx = VALID_RANKS.indexOf(state.licenseRank || 'D');
    var reqIdx = VALID_RANKS.indexOf(reqRank || 'D');
    return idx >= reqIdx;
  }

  function buyOrSelectBike(bikeId) {
    var cfg = window.ECHO_CONFIG;
    var spec = cfg ? cfg.getBikeById(bikeId) : null;
    if (!spec) return { ok: false, reason: 'invalid' };
    if (state.bikes.owned.indexOf(bikeId) !== -1) {
      state.bikes.activeBikeId = bikeId;
      save();
      return { ok: true, action: 'selected', bike: spec };
    }
    if (!hasLicenseFor(spec.reqLicense)) {
      return { ok: false, reason: 'need_license', reqLicense: spec.reqLicense };
    }
    if (state.gold < spec.cost) return { ok: false, reason: 'insufficient_gold', needed: spec.cost };
    state.gold -= spec.cost;
    state.bikes.owned.push(bikeId);
    state.bikes.activeBikeId = bikeId;
    save();
    return { ok: true, action: 'bought', bike: spec, gold: state.gold };
  }

  function upgradeBikeStat(bikeId, statKey) {
    if (state.bikes.owned.indexOf(bikeId) === -1) return { ok: false, reason: 'not_owned' };
    var upg = state.bikes.upgrades[bikeId];
    if (!upg || typeof upg[statKey] !== 'number') return { ok: false, reason: 'invalid_stat' };
    var cap = getMaxBikeUpgradeLv();
    if (upg[statKey] >= 5) return { ok: false, reason: 'maxed' };
    if (upg[statKey] >= cap) return { ok: false, reason: 'license_cap', cap: cap };
    var cost = window.ECHO_CONFIG ? window.ECHO_CONFIG.bikeUpgradeCost(upg[statKey]) : 120;
    if (state.gold < cost) return { ok: false, reason: 'insufficient_gold', needed: cost };
    state.gold -= cost;
    upg[statKey] += 1;
    save();
    return { ok: true, level: upg[statKey], cost: cost, gold: state.gold };
  }

  // ==================== v6 HILL CLIMB (5 MAPS + 4 VEHICLES + 4 PARTS) ====================
  function isMapUnlocked(mapId) {
    if (state.hillClimb.unlockedMaps.indexOf(mapId) !== -1) return true;
    var spec = window.ECHO_CONFIG ? window.ECHO_CONFIG.getHillMapById(mapId) : null;
    if (spec && spec.unlockByGoldOrLicense && hasLicenseFor(spec.reqLicense)) return true;
    return false;
  }

  function buyOrSelectMap(mapId) {
    var spec = window.ECHO_CONFIG ? window.ECHO_CONFIG.getHillMapById(mapId) : null;
    if (!spec || spec.id !== mapId) return { ok: false, reason: 'invalid' };
    if (isMapUnlocked(mapId)) {
      if (state.hillClimb.unlockedMaps.indexOf(mapId) === -1) state.hillClimb.unlockedMaps.push(mapId);
      state.hillClimb.activeMapId = mapId;
      save();
      return { ok: true, action: 'selected', map: spec };
    }
    if (state.gold < spec.cost) return { ok: false, reason: 'insufficient_gold', needed: spec.cost };
    state.gold -= spec.cost;
    state.hillClimb.unlockedMaps.push(mapId);
    state.hillClimb.activeMapId = mapId;
    save();
    return { ok: true, action: 'bought', map: spec, gold: state.gold };
  }

  function buyOrSelectVehicle(vehicleId) {
    var spec = window.ECHO_CONFIG ? window.ECHO_CONFIG.getHillVehicleById(vehicleId) : null;
    if (!spec || spec.id !== vehicleId) return { ok: false, reason: 'invalid' };
    if (state.hillClimb.ownedVehicles.indexOf(vehicleId) !== -1) {
      state.hillClimb.activeVehicleId = vehicleId;
      save();
      return { ok: true, action: 'selected', vehicle: spec };
    }
    if (!hasLicenseFor(spec.reqLicense)) {
      return { ok: false, reason: 'need_license', reqLicense: spec.reqLicense };
    }
    if (state.gold < spec.cost) return { ok: false, reason: 'insufficient_gold', needed: spec.cost };
    state.gold -= spec.cost;
    state.hillClimb.ownedVehicles.push(vehicleId);
    state.hillClimb.activeVehicleId = vehicleId;
    save();
    return { ok: true, action: 'bought', vehicle: spec, gold: state.gold };
  }

  function upgradeVehiclePart(vehicleId, partKey) {
    if (state.hillClimb.ownedVehicles.indexOf(vehicleId) === -1) return { ok: false, reason: 'not_owned' };
    var upg = state.hillClimb.upgrades[vehicleId];
    if (!upg || typeof upg[partKey] !== 'number') return { ok: false, reason: 'invalid_part' };
    var cap = getMaxBikeUpgradeLv();
    if (upg[partKey] >= 5) return { ok: false, reason: 'maxed' };
    if (upg[partKey] >= cap) return { ok: false, reason: 'license_cap', cap: cap };
    var cost = window.ECHO_CONFIG ? window.ECHO_CONFIG.vehiclePartUpgradeCost(upg[partKey]) : 110;
    if (state.gold < cost) return { ok: false, reason: 'insufficient_gold', needed: cost };
    state.gold -= cost;
    upg[partKey] += 1;
    save();
    return { ok: true, level: upg[partKey], cost: cost, gold: state.gold };
  }

  function recordHillRun(levelId, mapId, distM, score, flipsCount) {
    var baseRec = recordNitroRun(levelId, distM, score, flipsCount);
    var d = Math.max(0, Math.floor(Number(distM) || 0));
    var prevMapBest = state.hillClimb.bestDistByMap[mapId] || 0;
    var newMapBest = d > prevMapBest;
    if (newMapBest) state.hillClimb.bestDistByMap[mapId] = d;
    var dq = ensureDailyQuestsCurrent();
    if (d > (dq.hillBestDist || 0)) dq.hillBestDist = d;
    save();
    return {
      newBestDist: baseRec.newBestDist,
      newBestScore: baseRec.newBestScore,
      levelBestDist: baseRec.levelBestDist,
      newMapBest: newMapBest,
      mapBestDist: state.hillClimb.bestDistByMap[mapId] || d,
    };
  }

  function recordExamResult(score, totalQuestions, isFullExam, levelId, modeId) {
    state.examStats.totalTaken += 1;
    state.examStats.lastScore = score;
    if (isFullExam && score > state.examStats.bestScore) state.examStats.bestScore = score;

    var dq = ensureDailyQuestsCurrent();
    if (isFullExam || modeId === 'grammar') {
      dq.grammarExams = (dq.grammarExams || 0) + 1;
    }

    var passed = isFullExam ? score >= 11 : score >= 4;
    var promotedRank = null;
    var goldReward = 0;

    if (passed) {
      state.examStats.totalPassed += 1;
      if (isFullExam) {
        var curIdx = VALID_RANKS.indexOf(state.licenseRank || 'D');
        if (curIdx < VALID_RANKS.length - 1) {
          state.licenseRank = VALID_RANKS[curIdx + 1];
          promotedRank = state.licenseRank;
          goldReward = (levelId === 'C1' || levelId === 'C2') ? 500 : (levelId === 'B1' || levelId === 'B2') ? 350 : 250;
        } else {
          goldReward = 100;
        }
      } else {
        goldReward = 35;
      }
      state.gold += goldReward;
    }
    save();
    return { passed: passed, promotedRank: promotedRank, newRank: state.licenseRank, goldReward: goldReward };
  }

  // ==================== STUDY & GAME RECORDS ====================
  function markWordStudied(wordId) {
    if (!wordId) return { batchRewarded: false, rewardGold: 0, buffActivated: false };
    var wasNew = state.studiedIds.indexOf(wordId) === -1;
    addUnique(state.studiedIds, wordId);
    removeItem(state.weakIds, wordId);
    var dq = ensureDailyQuestsCurrent();
    dq.studyWords = (dq.studyWords || 0) + 1;

    var batchCfg = window.ECHO_CONFIG ? window.ECHO_CONFIG.BALANCE.study : { batchSize: 5, batchGoldReward: 15 };
    var batchRewarded = false;
    var buffActivated = false;
    var rewardGold = 0;
    state.studyBatchCount += 1;
    if (state.studyBatchCount >= batchCfg.batchSize) {
      state.studyBatchCount = 0;
      state.gold += batchCfg.batchGoldReward;
      state.studyGoldBuff = true;
      batchRewarded = true;
      buffActivated = true;
      rewardGold = batchCfg.batchGoldReward;
    }
    save();
    return { wasNew: wasNew, batchRewarded: batchRewarded, buffActivated: buffActivated, rewardGold: rewardGold, batchProgress: state.studyBatchCount };
  }

  function markWordWeak(wordId) {
    if (!wordId) return;
    addFrontUnique(state.weakIds, wordId);
    addUnique(state.studiedIds, wordId);
    removeItem(state.masteredIds, wordId);
    if (!state.wordStats[wordId]) state.wordStats[wordId] = { right: 0, wrong: 0, streak: 0 };
    state.wordStats[wordId].wrong += 1;
    state.wordStats[wordId].streak = 0;
    save();
  }

  function recordWordOutcome(wordId, isCorrect) {
    if (!wordId) return { promotedToMastered: false };
    var masteryNeed = window.ECHO_CONFIG ? window.ECHO_CONFIG.BALANCE.study.masteryCorrectStreak : 3;
    if (!state.wordStats[wordId]) state.wordStats[wordId] = { right: 0, wrong: 0, streak: 0 };
    var st = state.wordStats[wordId];
    var promoted = false;
    if (isCorrect) {
      st.right += 1;
      st.streak += 1;
      addUnique(state.studiedIds, wordId);
      removeItem(state.weakIds, wordId);
      if (st.streak >= masteryNeed && state.masteredIds.indexOf(wordId) === -1) {
        state.masteredIds.push(wordId);
        promoted = true;
      }
    } else {
      st.wrong += 1;
      st.streak = 0;
      addFrontUnique(state.weakIds, wordId);
      addUnique(state.studiedIds, wordId);
      removeItem(state.masteredIds, wordId);
    }
    save();
    return { promotedToMastered: promoted, streak: st.streak };
  }

  function recordEchoRun(levelId, wave, score, bossesKilled) {
    var lv = VALID_LEVELS.indexOf(levelId) !== -1 ? levelId : state.activeLevel;
    var w = Math.max(1, Math.floor(Number(wave) || 1));
    var s = Math.max(0, Math.floor(Number(score) || 0));
    var es = state.stats.echoSurvivor;
    es.totalRuns += 1;
    es.bossesDefeated += Math.max(0, Math.floor(Number(bossesKilled) || 0));
    if (!es.byLevel[lv]) es.byLevel[lv] = { bestWave: 0, bestScore: 0 };
    var newW = w > es.byLevel[lv].bestWave;
    var newS = s > es.byLevel[lv].bestScore;
    if (newW) es.byLevel[lv].bestWave = w;
    if (newS) es.byLevel[lv].bestScore = s;
    if (w > es.bestWave) es.bestWave = w;
    if (s > es.bestScore) es.bestScore = s;
    if (w >= 5) state.milestones.wave5 = true;
    if (w >= 10) state.milestones.wave10 = true;
    save();
    return { newBestWave: newW, newBestScore: newS };
  }

  function recordBlitzRun(levelId, score, bestStreak) {
    var lv = VALID_LEVELS.indexOf(levelId) !== -1 ? levelId : state.activeLevel;
    var s = Math.max(0, Math.floor(Number(score) || 0));
    var st = Math.max(0, Math.floor(Number(bestStreak) || 0));
    var fb = state.stats.flashBlitz;
    fb.totalRuns += 1;
    if (!fb.byLevel[lv]) fb.byLevel[lv] = { bestScore: 0, bestStreak: 0 };
    var newBest = s > fb.byLevel[lv].bestScore;
    if (newBest) fb.byLevel[lv].bestScore = s;
    if (st > fb.byLevel[lv].bestStreak) fb.byLevel[lv].bestStreak = st;
    if (s > fb.bestScore) fb.bestScore = s;
    if (st > fb.bestStreak) fb.bestStreak = st;
    save();
    return { newBestScore: newBest, levelBestScore: fb.byLevel[lv].bestScore };
  }

  function recordNitroRun(levelId, distM, score, nearMissCount) {
    var lv = VALID_LEVELS.indexOf(levelId) !== -1 ? levelId : state.activeLevel;
    var d = Math.max(0, Math.floor(Number(distM) || 0));
    var s = Math.max(0, Math.floor(Number(score) || 0));
    var nm = Math.max(0, Math.floor(Number(nearMissCount) || 0));
    var nl = state.stats.nitroLexicon;
    nl.totalRuns += 1;
    if (!nl.byLevel[lv]) nl.byLevel[lv] = { bestDist: 0, bestScore: 0 };
    var newDist = d > nl.byLevel[lv].bestDist;
    var newScore = s > nl.byLevel[lv].bestScore;
    if (newDist) nl.byLevel[lv].bestDist = d;
    if (newScore) nl.byLevel[lv].bestScore = s;
    if (d > nl.bestDist) nl.bestDist = d;
    if (s > nl.bestScore) nl.bestScore = s;
    if (nm > nl.bestNearMiss) nl.bestNearMiss = nm;
    save();
    return { newBestDist: newDist, newBestScore: newScore, levelBestDist: nl.byLevel[lv].bestDist };
  }

  function recordWordGridRun(levelId, score, boardsCleared) {
    var lv = VALID_LEVELS.indexOf(levelId) !== -1 ? levelId : state.activeLevel;
    var s = Math.max(0, Math.floor(Number(score) || 0));
    var b = Math.max(0, Math.floor(Number(boardsCleared) || 0));
    var wg = state.stats.wordGrid;
    wg.totalRuns += 1;
    if (!wg.byLevel[lv]) wg.byLevel[lv] = { bestScore: 0, bestBoards: 0 };
    var newScore = s > wg.byLevel[lv].bestScore;
    if (newScore) wg.byLevel[lv].bestScore = s;
    if (b > wg.byLevel[lv].bestBoards) wg.byLevel[lv].bestBoards = b;
    if (s > wg.bestScore) wg.bestScore = s;
    if (b > wg.bestBoards) wg.bestBoards = b;
    save();
    return { newBestScore: newScore, levelBestScore: wg.byLevel[lv].bestScore };
  }

  function updateSetting(key, value) {
    if (!Object.prototype.hasOwnProperty.call(state.settings, key)) return;
    if (key === 'theme') {
      state.settings.theme = value === 'dusk' ? 'dusk' : 'day';
      try { window.localStorage.setItem('lexiplay_theme', state.settings.theme); } catch (_e) {}
      save();
      return;
    }
    state.settings[key] = Boolean(value);
    if (key === 'silent' && state.settings.silent) state.settings.hard = false;
    if (key === 'hard' && state.settings.hard && state.settings.silent) state.settings.hard = false;
    save();
  }

  function getLevelStats(wordsInList) {
    var total = wordsInList.length;
    var studied = 0, mastered = 0, weak = 0;
    for (var i = 0; i < total; i++) {
      var id = wordsInList[i].id;
      if (state.studiedIds.indexOf(id) !== -1) studied += 1;
      if (state.masteredIds.indexOf(id) !== -1) mastered += 1;
      if (state.weakIds.indexOf(id) !== -1) weak += 1;
    }
    var pct = total > 0 ? Math.round((studied / total) * 100) : 0;
    return { total: total, studied: studied, mastered: mastered, weak: weak, pct: pct };
  }

  // ==================== SAVE CODE BACKUP (LEXI5-<Base64URL>-<crc4>) ====================
  function computeCrc4(str) {
    var crc = 0xFFFF;
    for (var i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i);
      for (var b = 0; b < 8; b++) {
        if (crc & 1) crc = (crc >>> 1) ^ 0xA001;
        else crc = crc >>> 1;
      }
    }
    return (crc & 0xFFFF).toString(16).toUpperCase().padStart(4, '0');
  }

  function utf8ToBase64Url(str) {
    var bin = unescape(encodeURIComponent(str));
    var b64 = (typeof btoa === 'function')
      ? btoa(bin)
      : Buffer.from(str, 'utf8').toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function base64UrlToUtf8(b64url) {
    var b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    if (typeof atob === 'function') {
      return decodeURIComponent(escape(atob(b64)));
    }
    return Buffer.from(b64, 'base64').toString('utf8');
  }

  function exportSaveCode() {
    var jsonStr = JSON.stringify(state);
    var payload = utf8ToBase64Url(jsonStr);
    var crc4 = computeCrc4(payload);
    return 'LEXI5-' + payload + '-' + crc4;
  }

  function exportSaveJson() {
    return JSON.stringify(state, null, 2);
  }

  function validateSaveCode(code) {
    if (typeof code !== 'string') return { ok: false, error: 'Mã sao lưu không hợp lệ.' };
    var trimmed = code.trim();
    if (trimmed.indexOf('LEXI5-') !== 0) {
      return { ok: false, error: 'Mã phải bắt đầu bằng LEXI5-' };
    }
    var lastDash = trimmed.lastIndexOf('-');
    if (lastDash <= 6 || lastDash >= trimmed.length - 1) {
      return { ok: false, error: 'Định dạng mã sao lưu bị thiếu checksum.' };
    }
    var payload = trimmed.slice(6, lastDash);
    var providedCrc = trimmed.slice(lastDash + 1).toUpperCase();
    var expectedCrc = computeCrc4(payload);
    if (providedCrc !== expectedCrc) {
      return { ok: false, error: 'Mã sao lưu bị sai hoặc thiếu ký tự (Checksum không khớp)!' };
    }
    try {
      var jsonStr = base64UrlToUtf8(payload);
      var parsed = mergeState(JSON.parse(jsonStr));
      return { ok: true, data: parsed };
    } catch (_err) {
      return { ok: false, error: 'Không thể giải mã nội dung Save Code.' };
    }
  }

  function importSaveCode(code) {
    var res = validateSaveCode(code);
    if (!res.ok) return res;
    state = res.data;
    save();
    try { window.localStorage.setItem('lexiplay_theme', state.settings.theme); } catch (_e) {}
    return { ok: true, state: state };
  }

  function importSaveJsonString(jsonText) {
    try {
      var parsed = JSON.parse(jsonText);
      if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'File JSON không hợp lệ.' };
      state = mergeState(parsed);
      save();
      try { window.localStorage.setItem('lexiplay_theme', state.settings.theme); } catch (_e) {}
      return { ok: true, state: state };
    } catch (_err) {
      return { ok: false, error: 'File JSON bị lỗi cú pháp.' };
    }
  }

  load();

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    load: load,
    save: save,
    getState: getState,
    setActiveLevel: setActiveLevel,
    setPoolMode: setPoolMode,
    getUnlockedTier: getUnlockedTier,
    getNextTierInfo: getNextTierInfo,
    unlockNextTier: unlockNextTier,
    addGold: addGold,
    spendGold: spendGold,
    buyUpgrade: buyUpgrade,
    buyOrSelectPlane: buyOrSelectPlane,
    upgradePlaneStat: upgradePlaneStat,
    getMaxBikeUpgradeLv: getMaxBikeUpgradeLv,
    hasLicenseFor: hasLicenseFor,
    buyOrSelectBike: buyOrSelectBike,
    upgradeBikeStat: upgradeBikeStat,
    isMapUnlocked: isMapUnlocked,
    buyOrSelectMap: buyOrSelectMap,
    buyOrSelectVehicle: buyOrSelectVehicle,
    upgradeVehiclePart: upgradeVehiclePart,
    recordHillRun: recordHillRun,
    recordExamResult: recordExamResult,
    markWordStudied: markWordStudied,
    markWordWeak: markWordWeak,
    recordWordOutcome: recordWordOutcome,
    recordEchoRun: recordEchoRun,
    recordBlitzRun: recordBlitzRun,
    recordNitroRun: recordNitroRun,
    recordWordGridRun: recordWordGridRun,
    updateSetting: updateSetting,
    getLevelStats: getLevelStats,
    getDailyQuests: getDailyQuests,
    claimDailyQuest: claimDailyQuest,
    activateStudyGoldBuff: activateStudyGoldBuff,
    hasStudyGoldBuff: hasStudyGoldBuff,
    consumeStudyGoldBuff: consumeStudyGoldBuff,
    getLocalDateKey: getLocalDateKey,
    parseCustomDeckText: parseCustomDeckText,
    saveCustomDeck: saveCustomDeck,
    setCustomDeckEnabled: setCustomDeckEnabled,
    clearCustomDeck: clearCustomDeck,
    getCustomDeck: getCustomDeck,
    syncDailyStreak: syncDailyStreak,
    getStreakInfo: getStreakInfo,
    claimDailyStreak: claimDailyStreak,
    checkAchievements: checkAchievements,
    getAchievements: getAchievements,
    claimAchievement: claimAchievement,
    isDailyGridDoneToday: isDailyGridDoneToday,
    recordDailyGridWin: recordDailyGridWin,
    exportSaveCode: exportSaveCode,
    exportSaveJson: exportSaveJson,
    validateSaveCode: validateSaveCode,
    importSaveCode: importSaveCode,
    importSaveJsonString: importSaveJsonString,
  };

  window.EchoStorage = api;
  window.LexiStorage = api;
})();
