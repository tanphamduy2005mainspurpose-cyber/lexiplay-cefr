(function () {
  'use strict';

  var CFG = window.ECHO_CONFIG;
  var Storage = window.EchoStorage;
  var AudioSys = window.EchoAudio;
  var Ads = window.AdManager;
  var Vocab = window.VocabCefrLoader;

  var VIEW_W = 450;
  var VIEW_H = 800;
  var BOUNDS = CFG.ART_SPEC.hud.playerBounds; // { minX: 18, maxX: 432, minY: 152, maxY: 782 }
  var BEACON_ZONE = CFG.ART_SPEC.hud.beaconSafeZone; // { minX: 72, maxX: 378, minY: 210, maxY: 528, minGap: 135, minPlayerDist: 85, radius: 44 }

  var dom = {};
  var ctx = null;
  var initialized = false;
  var callbacks = null;

  var mode = 'IDLE'; // 'IDLE' | 'PLAYING' | 'PAUSED' | 'LEVELUP' | 'REVIVE' | 'GAMEOVER'
  var rafId = null;
  var lastTimeMs = 0;

  var activeLevel = 'A1';
  var cefrSpec = CFG.getCefrSpec('A1');
  var activePlane = CFG.getPlaneById('viper');
  var planeStats = { firepower: 1, fireRate: 1, armor: 1 };
  var vocabData = null;
  var levelAllWords = [];
  var wordPool = [];

  var run = null;
  var keys = { up: false, down: false, left: false, right: false };
  var joy = { active: false, id: null, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dy: 0 };

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function distSq(ax, ay, bx, by) {
    var dx = ax - bx;
    var dy = ay - by;
    return dx * dx + dy * dy;
  }

  function shuffle(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = copy[i]; copy[i] = copy[j]; copy[j] = t;
    }
    return copy;
  }

  function showToast(msg, ms) {
    if (callbacks && callbacks.showToast) callbacks.showToast(msg, ms);
  }

  function cacheDom() {
    dom.canvas = document.getElementById('echo-canvas');
    dom.hudOverlay = document.getElementById('echo-hud-overlay');
    dom.hpFill = document.getElementById('echo-hp-fill');
    dom.shieldFill = document.getElementById('echo-shield-fill');
    dom.hpText = document.getElementById('echo-hp-text');
    dom.lvTag = document.getElementById('echo-lv-tag');
    dom.waveLabel = document.getElementById('echo-wave-label');
    dom.timerLabel = document.getElementById('echo-timer-label');
    dom.comboBadge = document.getElementById('echo-combo-badge');
    dom.goldVal = document.getElementById('echo-gold-val');
    dom.xpFill = document.getElementById('echo-xp-fill');

    dom.vocabCard = document.getElementById('echo-vocab-card');
    dom.vocabWord = document.getElementById('echo-vocab-word');
    dom.vocabReviewTag = document.getElementById('echo-vocab-review-tag');
    dom.vocabSub = document.getElementById('echo-vocab-sub');
    dom.vocabFeedback = document.getElementById('echo-vocab-feedback');
    dom.btnReplay = document.getElementById('echo-btn-replay');
    dom.btnSilent = document.getElementById('echo-btn-silent');
    dom.btnHard = document.getElementById('echo-btn-hard');
    dom.btnPause = document.getElementById('echo-btn-pause');

    dom.screenPause = document.getElementById('echo-screen-pause');
    dom.pauseSummary = document.getElementById('echo-pause-summary');
    dom.pauseSkills = document.getElementById('echo-pause-skills');
    dom.btnResume = document.getElementById('echo-btn-resume');
    dom.btnPauseRestart = document.getElementById('echo-btn-pause-restart');
    dom.btnPauseHub = document.getElementById('echo-btn-pause-hub');

    dom.screenLevelUp = document.getElementById('echo-screen-levelup');
    dom.levelUpTitle = document.getElementById('echo-levelup-title');
    dom.skillChoices = document.getElementById('echo-skill-choices');
    dom.btnReroll = document.getElementById('echo-btn-reroll');

    dom.screenRevive = document.getElementById('echo-screen-revive');
    dom.btnReviveAd = document.getElementById('echo-btn-revive-ad');
    dom.btnReviveSkip = document.getElementById('echo-btn-revive-skip');

    dom.screenGameOver = document.getElementById('echo-screen-gameover');
    dom.goBadges = document.getElementById('echo-go-badges');
    dom.goWave = document.getElementById('echo-go-wave');
    dom.goScore = document.getElementById('echo-go-score');
    dom.goKills = document.getElementById('echo-go-kills');
    dom.goCombo = document.getElementById('echo-go-combo');
    dom.goWords = document.getElementById('echo-go-words');
    dom.goGold = document.getElementById('echo-go-gold');
    dom.btnDoubleGold = document.getElementById('echo-btn-double-gold');
    dom.goReview = document.getElementById('echo-go-review');
    dom.btnGoReplay = document.getElementById('echo-btn-go-replay');
    dom.btnGoBlitz = document.getElementById('echo-btn-go-blitz');
    dom.btnGoHangar = document.getElementById('echo-btn-go-hangar');
    dom.btnGoHub = document.getElementById('echo-btn-go-hub');
  }

  function setupCanvas() {
    if (!dom.canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    dom.canvas.width = VIEW_W * dpr;
    dom.canvas.height = VIEW_H * dpr;
    ctx = dom.canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setModal(el, show) {
    if (!el) return;
    el.classList.toggle('hidden', !show);
    el.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  function hideAllModals() {
    setModal(dom.screenPause, false);
    setModal(dom.screenLevelUp, false);
    setModal(dom.screenRevive, false);
    setModal(dom.screenGameOver, false);
  }

  function syncSettingsUi() {
    var st = Storage.getState();
    if (dom.btnSilent) {
      dom.btnSilent.textContent = st.settings.silent ? 'SILENT' : 'AUDIO';
      dom.btnSilent.classList.toggle('active-silent', st.settings.silent);
    }
    if (dom.btnHard) {
      dom.btnHard.textContent = st.settings.hard ? 'HARD' : 'NORM';
      dom.btnHard.classList.toggle('active-hard', st.settings.hard);
      dom.btnHard.disabled = st.settings.silent;
    }
    if (run && run.activeWord) renderVocabCard();
  }

  function getMetaLevel(id) {
    var st = Storage.getState();
    return (st.upgrades && st.upgrades[id]) || 0;
  }

  function createAmbientStars() {
    var stars = [];
    for (var i = 0; i < 53; i++) {
      var near = i >= 35;
      stars.push({
        x: Math.random() * VIEW_W,
        y: 145 + Math.random() * (VIEW_H - 155),
        r: near ? 1.6 : 1.0,
        near: near,
        color: near ? (i % 2 === 0 ? '#BAE6FD' : '#FEF08A') : '#E2E8F0',
        phase: Math.random() * Math.PI * 2,
      });
    }
    return stars;
  }

  function createNebulas() {
    return [
      { x: 110, y: 280, r: 125, color: 'rgba(139, 92, 246, 0.14)' },
      { x: 345, y: 490, r: 135, color: 'rgba(56, 189, 248, 0.11)' },
      { x: 170, y: 690, r: 115, color: 'rgba(244, 63, 94, 0.08)' },
    ];
  }

  function createRun() {
    var st = Storage.getState();
    activePlane = CFG.getPlaneById(st.planes ? st.planes.activePlaneId : 'viper');
    var pUpg = (st.planes && st.planes.upgrades && st.planes.upgrades[activePlane.id]) || { firepower: 1, fireRate: 1, armor: 1 };
    planeStats = {
      firepower: pUpg.firepower || 1,
      fireRate: pUpg.fireRate || 1,
      armor: pUpg.armor || 1,
    };

    var maxHp = Math.round(activePlane.hp * (1 + (planeStats.armor - 1) * 0.14));

    return {
      elapsed: 0,
      turn: 1,
      subWave: 1,
      turnTimeLeft: 28, // 2 sub-waves of 14s each -> Boss Turn!
      turnPhase: 'BOTS', // 'BOTS' | 'BOSS_WARNING' | 'BOSS'
      warningTimer: 0,
      spawnTimer: 0.7,

      score: 0,
      kills: 0,
      bossesKilled: 0,
      goldEarned: 0,
      goldCommitted: false,
      doubleGoldClaimed: false,
      reviveUsed: false,

      combo: 0,
      maxCombo: 0,
      wordsCorrect: 0,
      wordsWrong: 0,
      missedWords: [],

      player: {
        x: VIEW_W / 2,
        y: 590,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        hp: maxHp,
        maxHp: maxHp,
        shield: activePlane.waveShield ? 1 : 0,
        iFrame: 0,
        hitFlash: 0,
        slowTimer: 0,
        fireCooldown: 0,
        missileCooldown: 1.0,
        xp: 0,
        level: 1,
        xpToNext: CFG.xpRequiredForLevel(1),
        trail: [],
      },

      skills: {
        rapid_fire: 0,
        split_shot: 0,
        echo_nova: 0,
        kinetic_dash: 0,
        siphon_pulse: 0,
        chrono_field: 0,
      },
      pendingLevelUps: 0,
      rerolledThisLevel: false,
      currentSkillOffer: [],

      enemies: [],
      boss: null,
      bullets: [],
      enemyBullets: [],
      bombs: [],
      pickups: [],
      particles: [],
      debris: [],
      floatingTexts: [],
      wordFlashes: [],
      shockwaves: [],
      nebulas: createNebulas(),
      parallaxX: 0,
      parallaxY: 0,
      arcSeed: 0,
      arcTimer: 0,

      // 3 Circular English Beacons
      beacons: [],
      beaconCycleTimer: 1.6,
      beaconActiveTimer: 0,
      beaconMaxDuration: 7.0,
      activeWord: null,
      activeWordIsReview: false,
      wordIdx: 0,
      wordDeck: shuffle(wordPool),
      reviewQueue: [],
      feedbackTimer: 0,
      firstBeaconDone: false,

      chronoSlowTimer: 0,
      hitStopTimer: 0,
      shakeTimer: 0,
      shakeAmp: 0,
      screenFlash: 0,
      screenFlashColor: '#34D399',
      bannerText: '',
      bannerSub: '',
      bannerTimer: 0,
      stars: createAmbientStars(),
    };
  }

  function calcMoveSpeed() {
    var base = CFG.BALANCE.player.moveSpeed * (activePlane.speedMult || 1);
    var boost = 1 + getMetaLevel('swift_boots') * 0.06 + run.skills.kinetic_dash * 0.14;
    var slow = run.player.slowTimer > 0 ? 0.75 : 1.0;
    return base * boost * slow;
  }

  function calcFireInterval() {
    var base = 0.34 * ((activePlane.fireRate || 0.20) / 0.20);
    var planeRate = 1 + (planeStats.fireRate - 1) * 0.12;
    var skillRate = 1 + run.skills.rapid_fire * 0.20;
    return Math.max(0.11, base / (planeRate * skillRate));
  }

  function calcBulletDamage() {
    var base = activePlane.dmg || 16;
    var planeFp = 1 + (planeStats.firepower - 1) * 0.18;
    var metaDmg = 1 + getMetaLevel('pulse_core') * 0.15;
    return Math.round(base * planeFp * metaDmg);
  }

  function calcPickupRadius() {
    var base = activePlane.magnetWide ? 115 : CFG.BALANCE.player.pickupRadius;
    return base * (1 + run.skills.kinetic_dash * 0.35);
  }

  function addFloatingText(x, y, text, color, scale) {
    if (!run) return;
    if (run.floatingTexts.length >= 25) run.floatingTexts.shift();
    run.floatingTexts.push({
      x: x, y: y, vy: -46, text: text, color: color || '#FFFDF8',
      scale: scale || 1, life: 0.85, maxLife: 0.85,
    });
  }

  function spawnParticles(x, y, color, count, speedMin, speedMax) {
    if (!run) return;
    for (var i = 0; i < count; i++) {
      if (run.particles.length >= 80) run.particles.shift();
      var a = Math.random() * Math.PI * 2;
      var sp = speedMin + Math.random() * (speedMax - speedMin);
      run.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        r: 2 + Math.random() * 2.8, color: color,
        life: 0.24 + Math.random() * 0.26, maxLife: 0.5,
      });
    }
  }

  function spawnShatterDebris(x, y, litColor, darkColor, count) {
    if (!run) return;
    for (var i = 0; i < count; i++) {
      if (run.debris.length >= 42) run.debris.shift();
      var a = Math.random() * Math.PI * 2;
      var sp = 55 + Math.random() * 175;
      run.debris.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: 3.5 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        rotSpd: (Math.random() - 0.5) * 10,
        flip: Math.random() * Math.PI * 2,
        flipSpd: 9 + Math.random() * 10,
        lit: litColor, dark: darkColor,
        life: 0.42 + Math.random() * 0.25, maxLife: 0.65,
      });
    }
  }

  function triggerShake(amp, durSec) {
    if (!run) return;
    run.shakeAmp = Math.max(run.shakeAmp, amp);
    run.shakeTimer = Math.max(run.shakeTimer, durSec);
  }

  function showCenterBanner(title, sub, dur) {
    if (!run) return;
    run.bannerText = title;
    run.bannerSub = sub || '';
    run.bannerTimer = dur || 1.7;
  }

  // ==================== 3 ENGLISH BEACONS (SAFE ZONE minY=210, GAP>=135) ====================
  function pickNextWord() {
    for (var i = 0; i < run.reviewQueue.length; i++) run.reviewQueue[i].countdown -= 1;
    var dueIdx = -1;
    for (var j = 0; j < run.reviewQueue.length; j++) {
      if (run.reviewQueue[j].countdown <= 0) { dueIdx = j; break; }
    }
    if (dueIdx !== -1) return { word: run.reviewQueue.splice(dueIdx, 1)[0].word, isReview: true };
    if (!run.wordDeck.length || run.wordIdx >= run.wordDeck.length) {
      run.wordDeck = shuffle(wordPool);
      run.wordIdx = 0;
    }
    return { word: run.wordDeck[run.wordIdx++], isReview: false };
  }

  function pickDistractors(targetWord) {
    var pool = levelAllWords.length >= 4 ? levelAllWords : wordPool;
    var tMean = String(targetWord.meaningVi || targetWord.correct || '');
    var cands = pool.filter(function (w) {
      return w.id !== targetWord.id && String(w.meaningVi || w.correct || '') !== tMean;
    });
    return shuffle(cands).slice(0, 2);
  }

  function generateBeaconPositions() {
    var z = BEACON_ZONE;
    var pts = [];
    for (var i = 0; i < 3; i++) {
      var placed = null;
      for (var tries = 0; tries < 90; tries++) {
        var x = z.minX + Math.random() * (z.maxX - z.minX);
        var y = z.minY + Math.random() * (z.maxY - z.minY);
        var okPlayer = distSq(x, y, run.player.x, run.player.y) >= z.minPlayerDist * z.minPlayerDist;
        var okGap = true;
        for (var j = 0; j < pts.length; j++) {
          if (distSq(x, y, pts[j].x, pts[j].y) < z.minGap * z.minGap) { okGap = false; break; }
        }
        if (okPlayer && okGap) { placed = { x: x, y: y }; break; }
      }
      if (!placed) {
        var fallback = [{ x: 96, y: 245 }, { x: 354, y: 245 }, { x: 225, y: 455 }];
        placed = fallback[i];
      }
      pts.push(placed);
    }
    return pts;
  }

  function spawnBeacons() {
    var picked = pickNextWord();
    if (!picked || !picked.word) return;
    var target = picked.word;
    var tMean = String(target.meaningVi || target.correct || '');
    var dists = pickDistractors(target);
    var opts = shuffle([
      { meaning: tMean, correct: true },
      { meaning: dists[0] ? String(dists[0].meaningVi || dists[0].correct || 'mở rộng') : 'mở rộng', correct: false },
      { meaning: dists[1] ? String(dists[1].meaningVi || dists[1].correct || 'từ chối') : 'từ chối', correct: false },
    ]);

    var baseDur = !run.firstBeaconDone ? CFG.BALANCE.beacon.durationTutorialSec : cefrSpec.beaconDurationSec;
    baseDur += getMetaLevel('focus_clock') * 0.4;

    run.activeWord = target;
    run.activeWordIsReview = picked.isReview;
    run.beaconMaxDuration = baseDur;
    run.beaconActiveTimer = baseDur;
    run.feedbackTimer = 0;

    var pts = generateBeaconPositions();
    run.beacons = opts.map(function (o, idx) {
      return {
        x: pts[idx].x,
        y: pts[idx].y,
        r: BEACON_ZONE.radius,
        meaning: String(o.meaning || ''),
        correct: o.correct,
        captureProg: 0,
      };
    });

    if (run.skills.chrono_field > 0) {
      run.chronoSlowTimer = 2.5 + (run.skills.chrono_field - 1) * 0.8;
    }

    AudioSys.sfxBeaconSpawn();
    AudioSys.speakWord(target.word);
    renderVocabCard();
  }

  function renderVocabCard() {
    if (!dom.vocabWord) return;
    var st = Storage.getState();
    var w = run && run.activeWord;
    if (!w) {
      dom.vocabWord.textContent = activePlane.name.toUpperCase() + ' · TURN ' + (run ? run.turn : 1);
      dom.vocabSub.textContent = 'Di chuyển 360° & đạp vào vòng nghĩa đúng để nổ Shockwave!';
      if (dom.vocabReviewTag) dom.vocabReviewTag.classList.add('hidden');
      return;
    }
    if (dom.vocabReviewTag) dom.vocabReviewTag.classList.toggle('hidden', !run.activeWordIsReview);
    if (st.settings.hard && !st.settings.silent) {
      dom.vocabWord.textContent = '🎧 NGHE TỪ (+50% 🪙)';
      dom.vocabSub.textContent = 'Hard Mode · Đạp vòng nghĩa đúng (Space nghe lại)';
    } else if (st.settings.hard && st.settings.silent) {
      dom.vocabWord.textContent = 'ĐIỀN KHUYẾT';
      dom.vocabSub.textContent = Vocab.buildBlankedExample(w);
    } else {
      dom.vocabWord.textContent = String(w.word || '').toUpperCase() + (w.phonetic ? '  ' + w.phonetic : '');
      dom.vocabSub.textContent = 'Lái phi cơ 360° đạp vòng nghĩa đúng → SHOCKWAVE NOVA!';
    }
  }

  function showVocabFeedback(text, isGood) {
    if (!dom.vocabFeedback) return;
    dom.vocabFeedback.textContent = text;
    dom.vocabFeedback.classList.remove('hidden', 'good', 'bad');
    dom.vocabFeedback.classList.add(isGood ? 'good' : 'bad');
    run.feedbackTimer = 1.4;
  }

  function resolveBeacon(beacon) {
    var w = run.activeWord;
    if (!w) return;
    run.firstBeaconDone = true;
    run.beacons = [];
    run.beaconActiveTimer = 0;
    run.beaconCycleTimer = Math.max(5.2, cefrSpec.beaconCycleSec - (run.turn - 1) * 0.25);

    var wMean = String(w.meaningVi || w.correct || '');
    if (beacon && beacon.correct) {
      run.combo = Math.min(8, run.combo + 1);
      if (run.combo > run.maxCombo) run.maxCombo = run.combo;
      run.wordsCorrect += 1;

      var st = Storage.getState();
      var hardMult = (st.settings.hard && !st.settings.silent) ? 1.5 : 1.0;
      var goldGain = Math.round(12 * (1 + 0.2 * run.combo) * hardMult);
      run.goldEarned += goldGain;
      run.score += Math.round(150 * (1 + 0.25 * run.combo));
      Storage.recordWordOutcome(w.id, true);

      var heal = 10 + run.skills.siphon_pulse * 6;
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + heal);
      if (run.skills.siphon_pulse > 0) run.player.shield = Math.min(2, run.player.shield + 1);

      // 3-Tier 3D SHOCKWAVE NOVA (Floor ellipse + Mid cyan pulse + Core gold + 24 crystal shards!)
      var radius = Math.round(195 * (1 + 0.25 * run.skills.echo_nova + getMetaLevel('resonance_amp') * 0.15));
      var dmg = Math.round(135 * (1 + 0.35 * run.skills.echo_nova + getMetaLevel('resonance_amp') * 0.15));
      run.enemyBullets = [];
      run.bombs = [];
      run.shockwaves.push({ x: beacon.x, y: beacon.y, r: 44, maxR: radius * 1.25, life: 0.36, maxLife: 0.36, delay: 0, tier: 'floor', color: '#34D399' });
      run.shockwaves.push({ x: beacon.x, y: beacon.y, r: 44, maxR: radius, life: 0.32, maxLife: 0.32, delay: 0.035, tier: 'mid', color: '#67E8F9' });
      run.shockwaves.push({ x: beacon.x, y: beacon.y, r: 44, maxR: radius * 0.78, life: 0.28, maxLife: 0.28, delay: 0.07, tier: 'core', color: '#FEF08A' });
      run.hitStopTimer = 0.04;
      run.screenFlash = 0.20;
      run.screenFlashColor = '#34D399';
      triggerShake(6, 0.2);
      AudioSys.sfxCorrectShockwave();
      if (AudioSys.haptic) AudioSys.haptic('correct');
      spawnParticles(beacon.x, beacon.y, '#34D399', 18, 70, 260);
      spawnShatterDebris(beacon.x, beacon.y, '#FEF08A', '#34D399', 14);

      for (var i = run.enemies.length - 1; i >= 0; i--) {
        var en = run.enemies[i];
        var d = Math.hypot(en.x - beacon.x, en.y - beacon.y);
        if (d <= radius + en.r) {
          if (d > 1) {
            en.x = clamp(en.x + ((en.x - beacon.x) / d) * 65, 18, VIEW_W - 18);
            en.y = clamp(en.y + ((en.y - beacon.y) / d) * 65, 152, VIEW_H - 18);
          }
          damageEnemy(en, dmg, i);
        }
      }
      if (run.boss && run.boss.hp > 0) {
        damageBoss(dmg);
      }

      run.wordFlashes.push({
        x: beacon.x,
        y: beacon.y,
        text: String(w.word || '').toUpperCase() + ' = ' + wMean,
        life: 1.2,
        maxLife: 1.2,
      });
      addFloatingText(beacon.x, beacon.y - 38, 'SHOCKWAVE! +' + goldGain + '🪙', '#34D399', 1.2);
      showVocabFeedback('✓ ' + String(w.word || '').toUpperCase() + ' = ' + wMean + ' (+' + goldGain + '🪙)', true);
    } else {
      run.combo = 0;
      run.wordsWrong += 1;
      run.player.slowTimer = 1.4;
      Storage.recordWordOutcome(w.id, false);
      if (run.missedWords.indexOf(w) === -1) run.missedWords.push(w);
      run.reviewQueue.push({ word: w, countdown: 2 });
      AudioSys.sfxWrongBeacon();
      triggerShake(4, 0.16);
      run.screenFlash = 0.15;
      run.screenFlashColor = '#FB7185';
      showVocabFeedback('✕ Đúng: ' + String(w.word || '').toUpperCase() + ' = ' + wMean, false);
    }

    run.activeWord = null;
    updateHudDom();
  }

  // ==================== 360° SURVIVOR BOTS (SWARMER / RUSHER / CHARGER) ====================
  function spawnEdgeBot() {
    var cap = Math.min(38, 12 + run.turn * 4);
    if (run.enemies.length >= cap) return;

    var edge = Math.floor(Math.random() * 4);
    var x, y;
    if (edge === 0) { x = Math.random() * VIEW_W; y = 148; }
    else if (edge === 1) { x = VIEW_W + 16; y = 152 + Math.random() * (VIEW_H - 160); }
    else if (edge === 2) { x = Math.random() * VIEW_W; y = VIEW_H + 16; }
    else { x = -16; y = 152 + Math.random() * (VIEW_H - 160); }

    var r = Math.random();
    var kind = 'swarmer';
    if (run.turn >= 2 && r > 0.65) kind = 'rusher';
    if (run.turn >= 3 && r > 0.84) kind = 'charger';
    else if (run.turn === 1 && run.subWave === 2 && r > 0.78) kind = 'rusher';

    var spec = CFG.BALANCE.enemies[kind];
    var hpScale = 1 + (run.turn - 1) * 0.24;
    var spScale = cefrSpec.enemySpeedScale * Math.min(1.5, 1 + (run.turn - 1) * 0.05);

    run.enemies.push({
      kind: kind,
      x: x, y: y,
      hp: Math.round(spec.hp * hpScale),
      maxHp: Math.round(spec.hp * hpScale),
      speed: spec.speed * spScale,
      dmg: spec.dmg,
      r: spec.radius,
      xp: spec.xp,
      goldChance: spec.goldChance,
      goldValue: spec.goldValue,
      hitFlash: 0,
      chargeState: 'CHASE', // 'CHASE' | 'WARN' | 'DASH'
      chargeTimer: 0,
      dashVx: 0, dashVy: 0,
      afterimages: [],
    });
  }

  // ==================== TURN-BASED 360° BOSSES (TURN 1..4 + TURN 5+ APEX TITAN) ====================
  function getBossSpecForTurn(turn) {
    if (turn <= CFG.INVADERS_BOSSES.length) {
      var base = CFG.INVADERS_BOSSES[turn - 1];
      return {
        id: base.id,
        name: base.name,
        hp: base.hp,
        rewardGold: base.rewardGold,
        color: base.color,
        accent: base.accent,
        bulletSpeedMult: 1 + (turn - 1) * 0.05,
      };
    }
    var extra = turn - 4;
    return {
      id: 'apex_titan',
      name: 'Apex Titan (Turn ' + turn + ')',
      hp: Math.round(3600 * Math.pow(1.38, extra)),
      rewardGold: Math.round(220 + extra * 85),
      color: '#F43F5E',
      accent: '#FDE047',
      bulletSpeedMult: 1 + 0.08 * extra,
    };
  }

  function spawnTurnBoss() {
    var spec = getBossSpecForTurn(run.turn);
    run.boss = {
      spec: spec,
      id: spec.id,
      name: spec.name,
      turn: run.turn,
      x: VIEW_W / 2,
      y: 165,
      hp: spec.hp,
      maxHp: spec.hp,
      r: spec.id === 'apex_titan' ? 38 : 34,
      phase: 1,
      attackTimer: 1.0,
      specialTimer: 2.8,
      titanMode: 0,
      titanSwitchTimer: 4.5,
      spiralAngle: 0,
      laserState: 'IDLE', // 'IDLE' | 'WARN' | 'FIRE'
      laserTimer: 0,
      laserAngles: [],
      hitFlash: 0,
    };
    run.turnPhase = 'BOSS';
    AudioSys.sfxLevelUp();
    showCenterBanner('BOSS TURN ' + run.turn + ': ' + spec.name.toUpperCase(), 'PHASE 1 · ĐẠP BEACON & BẮN HẠ BOSS!', 1.8);
  }

  function spawnEnemyBullet(x, y, vx, vy, color, r) {
    if (run.enemyBullets.length >= 85) run.enemyBullets.shift();
    run.enemyBullets.push({ x: x, y: y, vx: vx, vy: vy, color: color || '#FB7185', r: r || 5.5 });
  }

  function updateBoss(dt) {
    var b = run.boss;
    if (!b) return;
    if (b.hitFlash > 0) b.hitFlash -= dt;

    if (b.phase === 1 && b.hp <= b.maxHp * 0.5) {
      b.phase = 2;
      AudioSys.sfxLevelUp();
      triggerShake(6, 0.22);
      spawnParticles(b.x, b.y, b.spec.accent, 22, 80, 250);
      showCenterBanner('PHASE 2: ENRAGED!', b.name + ' CUỒNG NỘ!', 1.4);
    }

    var slowMult = run.chronoSlowTimer > 0 ? 0.72 : 1.0;
    var bSpd = b.spec.bulletSpeedMult || 1.0;
    var p = run.player;
    var dx = p.x - b.x;
    var dy = p.y - b.y;
    var dist = Math.hypot(dx, dy) || 1;
    var aimAngle = Math.atan2(dy, dx);

    // 360° Arena Boss Movement (keeps engaging distance, chases moderately)
    var chaseSpd = (b.id === 'vanguard' ? 56 : 42) * (b.phase === 2 ? 1.25 : 1.0) * slowMult;
    if (dist > 145) {
      b.x += (dx / dist) * chaseSpd * dt;
      b.y += (dy / dist) * chaseSpd * dt;
    } else {
      // Orbit smoothly
      b.x += (-dy / dist) * chaseSpd * 0.85 * dt;
      b.y += (dx / dist) * chaseSpd * 0.85 * dt;
    }
    b.x = clamp(b.x, 54, VIEW_W - 54);
    b.y = clamp(b.y, 198, 560);

    // Contact damage
    if (dist < b.r + 14) damagePlayer(18);

    b.attackTimer -= dt * slowMult;
    b.specialTimer -= dt * slowMult;

    if (b.id === 'vanguard') {
      // Turn 1: Iron Vanguard — 5-way / 7-way fan aimed at Player
      if (b.attackTimer <= 0) {
        b.attackTimer = b.phase === 2 ? 1.15 : 1.55;
        var ways = b.phase === 2 ? 7 : 5;
        var spread = b.phase === 2 ? 1.1 : 0.85;
        for (var i = 0; i < ways; i++) {
          var a = aimAngle - spread / 2 + (spread * i) / (ways - 1);
          spawnEnemyBullet(b.x, b.y, Math.cos(a) * 215 * bSpd, Math.sin(a) * 215 * bSpd, '#FB7185', 6);
        }
      }
    } else if (b.id === 'dreadnought') {
      // Turn 2: Twin-Beam Dreadnought — 2 aimed lasers toward Player + radial orbs
      if (b.laserState === 'IDLE' && b.specialTimer <= 0) {
        b.laserState = 'WARN';
        b.laserTimer = b.phase === 2 ? 0.78 : 0.92;
        b.laserAngles = b.phase === 2 ? [aimAngle - 0.34, aimAngle, aimAngle + 0.34] : [aimAngle - 0.22, aimAngle + 0.22];
      } else if (b.laserState === 'WARN') {
        b.laserTimer -= dt;
        if (b.laserTimer <= 0) {
          b.laserState = 'FIRE';
          b.laserTimer = 0.78;
          triggerShake(4, 0.2);
        }
      } else if (b.laserState === 'FIRE') {
        b.laserTimer -= dt;
        for (var li = 0; li < b.laserAngles.length; li++) {
          if (pointToRayDist(p.x, p.y, b.x, b.y, b.laserAngles[li]) < 19) damagePlayer(18);
        }
        if (b.laserTimer <= 0) {
          b.laserState = 'IDLE';
          b.specialTimer = b.phase === 2 ? 2.4 : 3.2;
        }
      }
      if (b.attackTimer <= 0) {
        b.attackTimer = b.phase === 2 ? 1.25 : 1.65;
        for (var oi = 0; oi < 6; oi++) {
          var oa = aimAngle + (oi * Math.PI * 2) / 6;
          spawnEnemyBullet(b.x, b.y, Math.cos(oa) * 195 * bSpd, Math.sin(oa) * 195 * bSpd, '#FBBF24', 5.5);
        }
      }
    } else if (b.id === 'carrier') {
      // Turn 3: Hive Carrier — spawns Swarmer drones + 4/6-way cluster bombs
      if (b.specialTimer <= 0 && run.enemies.length < 22) {
        b.specialTimer = b.phase === 2 ? 3.4 : 4.4;
        var cnt = b.phase === 2 ? 4 : 3;
        for (var d = 0; d < cnt; d++) {
          var da = (d * Math.PI * 2) / cnt;
          run.enemies.push({
            kind: 'swarmer',
            x: clamp(b.x + Math.cos(da) * 44, 24, VIEW_W - 24),
            y: clamp(b.y + Math.sin(da) * 44, 165, VIEW_H - 24),
            hp: Math.round(24 * (1 + run.turn * 0.2)),
            maxHp: Math.round(24 * (1 + run.turn * 0.2)),
            speed: 88, dmg: 10, r: 10, xp: 2, goldChance: 0.4, goldValue: 2,
            hitFlash: 0, chargeState: 'CHASE', chargeTimer: 0, afterimages: [],
          });
        }
      }
      if (b.attackTimer <= 0) {
        b.attackTimer = b.phase === 2 ? 1.3 : 1.7;
        run.bombs.push({
          x: b.x, y: b.y,
          vx: Math.cos(aimAngle) * 125, vy: Math.sin(aimAngle) * 125,
          timer: 0.88, shards: b.phase === 2 ? 6 : 4,
        });
      }
    } else if (b.id === 'overlord') {
      // Turn 4: Nova Overlord — dual 360° spiral + aimed lock-on burst
      if (b.attackTimer <= 0) {
        b.attackTimer = b.phase === 2 ? 0.24 : 0.32;
        b.spiralAngle += b.phase === 2 ? 0.38 : 0.30;
        var arms = b.phase === 2 ? 4 : 3;
        for (var ar = 0; ar < arms; ar++) {
          var ang = b.spiralAngle + (ar * Math.PI * 2) / arms;
          spawnEnemyBullet(b.x, b.y, Math.cos(ang) * 195 * bSpd, Math.sin(ang) * 195 * bSpd, '#F472B6', 5.5);
        }
      }
      if (b.specialTimer <= 0) {
        b.specialTimer = b.phase === 2 ? 2.4 : 3.2;
        for (var s = -1; s <= 1; s++) {
          var sa = aimAngle + s * 0.2;
          spawnEnemyBullet(b.x, b.y, Math.cos(sa) * 260 * bSpd, Math.sin(sa) * 260 * bSpd, '#FDE047', 6.5);
        }
      }
    } else {
      // Turn 5+: APEX TITAN — cycles Fan -> Aimed Twin Lasers -> Dual Spiral + Drones
      b.titanSwitchTimer -= dt;
      if (b.titanSwitchTimer <= 0) {
        b.titanSwitchTimer = 4.5;
        b.titanMode = (b.titanMode + 1) % 3;
        b.laserState = 'IDLE';
      }
      if (b.titanMode === 0) {
        if (b.attackTimer <= 0) {
          b.attackTimer = b.phase === 2 ? 0.95 : 1.25;
          for (var ti = 0; ti < 7; ti++) {
            var ta = aimAngle - 0.65 + (1.3 * ti) / 6;
            spawnEnemyBullet(b.x, b.y, Math.cos(ta) * 230 * bSpd, Math.sin(ta) * 230 * bSpd, '#F43F5E', 6);
          }
        }
      } else if (b.titanMode === 1) {
        if (b.laserState === 'IDLE') {
          b.laserState = 'WARN';
          b.laserTimer = 0.78;
          b.laserAngles = b.phase === 2 ? [aimAngle - 0.32, aimAngle, aimAngle + 0.32] : [aimAngle - 0.2, aimAngle + 0.2];
        } else if (b.laserState === 'WARN') {
          b.laserTimer -= dt;
          if (b.laserTimer <= 0) { b.laserState = 'FIRE'; b.laserTimer = 0.8; triggerShake(5, 0.22); }
        } else if (b.laserState === 'FIRE') {
          b.laserTimer -= dt;
          for (var tli = 0; tli < b.laserAngles.length; tli++) {
            if (pointToRayDist(p.x, p.y, b.x, b.y, b.laserAngles[tli]) < 20) damagePlayer(20);
          }
          if (b.laserTimer <= 0) b.laserState = 'IDLE';
        }
      } else {
        if (b.attackTimer <= 0) {
          b.attackTimer = b.phase === 2 ? 0.22 : 0.28;
          b.spiralAngle += 0.36;
          for (var tar = 0; tar < 4; tar++) {
            var tang = b.spiralAngle + (tar * Math.PI) / 2;
            spawnEnemyBullet(b.x, b.y, Math.cos(tang) * 210 * bSpd, Math.sin(tang) * 210 * bSpd, '#FDE047', 6);
          }
        }
        if (b.specialTimer <= 0 && run.enemies.length < 18) {
          b.specialTimer = 3.2;
          for (var td = 0; td < 2; td++) {
            var a2 = td * Math.PI;
            run.enemies.push({
              kind: 'rusher',
              x: clamp(b.x + Math.cos(a2) * 44, 24, VIEW_W - 24),
              y: clamp(b.y + Math.sin(a2) * 44, 165, VIEW_H - 24),
              hp: Math.round(22 * (1 + run.turn * 0.22)),
              maxHp: Math.round(22 * (1 + run.turn * 0.22)),
              speed: 125, dmg: 10, r: 11, xp: 2, goldChance: 0.45, goldValue: 3,
              hitFlash: 0, chargeState: 'CHASE', chargeTimer: 0, afterimages: [],
            });
          }
        }
      }
    }
  }

  function pointToRayDist(px, py, ox, oy, angle) {
    var dx = Math.cos(angle), dy = Math.sin(angle);
    var vx = px - ox, vy = py - oy;
    var proj = vx * dx + vy * dy;
    if (proj < 0) return 9999;
    return Math.abs(vx * dy - vy * dx);
  }

  function damageBoss(dmg) {
    var b = run.boss;
    if (!b || b.hp <= 0) return;
    b.hp -= dmg;
    b.hitFlash = 0.06;
    if (b.hp <= 0) {
      b.hp = 0;
      run.bossesKilled += 1;
      run.kills += 1;
      var reward = b.spec.rewardGold + run.turn * 10;
      run.goldEarned += reward;
      run.score += 650 + run.turn * 250;
      AudioSys.sfxCorrectShockwave();
      triggerShake(9, 0.35);
      spawnParticles(b.x, b.y, b.spec.color, 32, 60, 290);
      spawnParticles(b.x, b.y, '#FDE047', 20, 80, 240);
      run.shockwaves.push({ x: b.x, y: b.y, r: 24, maxR: 280, life: 0.45, maxLife: 0.45 });
      run.enemyBullets = [];
      run.bombs = [];

      for (var g = 0; g < 6; g++) {
        run.pickups.push({
          type: 'gold',
          x: clamp(b.x + (Math.random() * 80 - 40), 24, VIEW_W - 24),
          y: clamp(b.y + (Math.random() * 80 - 40), 165, VIEW_H - 24),
          value: 6,
        });
      }
      run.pickups.push({ type: 'hp', x: b.x, y: b.y, value: 30 });
      grantXp(run.player.xpToNext); // Guaranteed level-up celebration on Boss defeat!

      addFloatingText(b.x, b.y - 22, 'BOSS DEFEATED! +' + reward + '🪙', '#FDE047', 1.3);
      if (callbacks && callbacks.celebrate) callbacks.celebrate('is-cheer', true);

      run.boss = null;
      run.turn += 1;
      run.subWave = 1;
      run.turnPhase = 'BOTS';
      run.turnTimeLeft = 28;
      run.spawnTimer = 1.2;
      run.player.hp = Math.min(run.player.maxHp, run.player.hp + 25);
      if (activePlane.waveShield) run.player.shield = Math.max(run.player.shield, 1);
      showCenterBanner('TURN ' + run.turn + ' · ĐỢT 1/2', 'QUÁI & BOSS TURN MỚI MẠNH HƠN!', 1.7);
      updateHudDom();
    }
  }

  // ==================== 360° AUTO-AIM SHOOTING ====================
  function findNearestTarget() {
    var best = null;
    var bestD2 = 380 * 380;
    if (run.boss && run.boss.hp > 0) {
      var bd2 = distSq(run.player.x, run.player.y, run.boss.x, run.boss.y);
      if (bd2 < bestD2) { best = run.boss; bestD2 = bd2; }
    }
    for (var i = 0; i < run.enemies.length; i++) {
      var en = run.enemies[i];
      var d2 = distSq(run.player.x, run.player.y, en.x, en.y);
      if (d2 < bestD2) { best = en; bestD2 = d2; }
    }
    return best;
  }

  function fireAutoAim() {
    var tgt = findNearestTarget();
    if (!tgt) return;
    var p = run.player;
    var baseAngle = Math.atan2(tgt.y - p.y, tgt.x - p.x);
    var dmg = calcBulletDamage();
    var shots = 1 + run.skills.split_shot + (activePlane.startGunLv >= 2 ? 1 : 0);
    shots = clamp(shots, 1, 5);
    var spreadStep = 0.22;
    var speed = CFG.BALANCE.player.bulletSpeed;
    var col = activePlane.accentColor || '#38BDF8';

    for (var i = 0; i < shots; i++) {
      var off = (i - (shots - 1) / 2) * spreadStep;
      var a = baseAngle + off;
      if (run.bullets.length >= 90) run.bullets.shift();
      run.bullets.push({
        x: p.x + Math.cos(a) * 14,
        y: p.y + Math.sin(a) * 14,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        dmg: shots > 1 ? Math.round(dmg * 0.86) : dmg,
        color: col,
        r: 4.5,
        isMissile: false,
        splash: Boolean(activePlane.splashDmg),
      });
    }
    AudioSys.sfxShoot();
  }

  function damageEnemy(en, dmg, indexInList) {
    en.hp -= dmg;
    en.hitFlash = 0.06;
    if (en.hp <= 0) {
      run.enemies.splice(indexInList, 1);
      run.kills += 1;
      run.score += en.kind === 'charger' ? 85 : en.kind === 'rusher' ? 50 : 35;
      AudioSys.sfxKill();
      var litC = en.kind === 'charger' ? '#E9D5FF' : en.kind === 'rusher' ? '#FEF08A' : '#FFE4E6';
      var darkC = en.kind === 'charger' ? '#6B21A8' : en.kind === 'rusher' ? '#B45309' : '#881337';
      spawnParticles(en.x, en.y, en.kind === 'charger' ? '#C084FC' : en.kind === 'rusher' ? '#FBBF24' : '#FB7185', 6, 45, 160);
      spawnShatterDebris(en.x, en.y, litC, darkC, 7);
      run.pickups.push({ type: 'xp', x: en.x, y: en.y, value: en.xp });
      if (Math.random() < en.goldChance) {
        run.pickups.push({ type: 'gold', x: en.x + 8, y: en.y, value: en.goldValue });
      }
      return true;
    }
    return false;
  }

  function damagePlayer(amount) {
    var p = run.player;
    if (p.iFrame > 0 || mode !== 'PLAYING') return;
    if (p.shield > 0) {
      p.shield -= 1;
      p.iFrame = 0.75;
      AudioSys.sfxPickup('xp');
      spawnParticles(p.x, p.y, '#38BDF8', 14, 60, 170);
      addFloatingText(p.x, p.y - 24, 'SHIELD BLOCK!', '#38BDF8', 1.0);
      updateHudDom();
      return;
    }
    p.hp = Math.max(0, p.hp - amount);
    p.iFrame = 0.65;
    p.hitFlash = 0.14;
    triggerShake(6, 0.18);
    run.screenFlash = 0.16;
    run.screenFlashColor = '#FB7185';
    AudioSys.sfxWrongBeacon();
    spawnParticles(p.x, p.y, '#FB7185', 12, 65, 190);
    updateHudDom();
    if (p.hp <= 0) onPlayerDeath();
  }

  // ==================== LEVEL UP / REVIVE / GAME OVER ====================
  function grantXp(amount) {
    var p = run.player;
    p.xp += amount;
    while (p.xp >= p.xpToNext) {
      p.xp -= p.xpToNext;
      p.level += 1;
      p.xpToNext = CFG.xpRequiredForLevel(p.level);
      run.pendingLevelUps += 1;
    }
    if (run.pendingLevelUps > 0 && mode === 'PLAYING' && p.hp > 0) openLevelUpModal();
  }

  function buildSkillOffer() {
    var avail = CFG.BALANCE.skills.filter(function (s) { return (run.skills[s.id] || 0) < s.maxLevel; });
    return shuffle(avail).slice(0, 3);
  }

  function openLevelUpModal() {
    var offer = buildSkillOffer();
    if (!offer.length) {
      run.pendingLevelUps = 0;
      run.goldEarned += 20;
      addFloatingText(run.player.x, run.player.y - 28, 'MAX SKILLS +20🪙', '#FDE047', 1.1);
      return;
    }
    mode = 'LEVELUP';
    joy.active = false;
    run.rerolledThisLevel = false;
    run.currentSkillOffer = offer;
    AudioSys.sfxLevelUp();
    renderSkillOffer();
    setModal(dom.screenLevelUp, true);
  }

  function renderSkillOffer() {
    if (!dom.skillChoices) return;
    dom.levelUpTitle.textContent = 'LÊN CẤP! · LV ' + run.player.level;
    dom.skillChoices.innerHTML = '';
    run.currentSkillOffer.forEach(function (sk) {
      var nextLv = (run.skills[sk.id] || 0) + 1;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skill-card btn-tactile';
      btn.innerHTML =
        '<div class="skill-ico">' + sk.icon + '</div>' +
        '<div class="skill-meta">' +
        '  <div class="skill-name-row"><strong>' + sk.name + '</strong><span class="mono">Lv.' + nextLv + '</span></div>' +
        '  <div class="skill-desc">' + sk.desc(nextLv) + '</div>' +
        '</div>';
      btn.addEventListener('click', function () {
        AudioSys.unlock();
        run.skills[sk.id] = nextLv;
        run.pendingLevelUps = Math.max(0, run.pendingLevelUps - 1);
        setModal(dom.screenLevelUp, false);
        if (run.pendingLevelUps > 0 && run.player.hp > 0) openLevelUpModal();
        else { mode = 'PLAYING'; lastTimeMs = performance.now(); }
        updateHudDom();
      });
      dom.skillChoices.appendChild(btn);
    });
    if (dom.btnReroll) {
      dom.btnReroll.disabled = run.rerolledThisLevel;
      dom.btnReroll.textContent = run.rerolledThisLevel ? 'Đã đổi kỹ năng ở cấp này' : '↻ Đổi 3 kỹ năng (Xem Ad · 1 lần/cấp)';
    }
  }

  function onPlayerDeath() {
    AudioSys.stopSpeech();
    AudioSys.sfxGameOver();
    keys.up = keys.down = keys.left = keys.right = false;
    joy.active = false;
    hideAllModals();
    if (!run.reviveUsed) {
      mode = 'REVIVE';
      setModal(dom.screenRevive, true);
    } else {
      finalizeGameOver();
    }
  }

  function performRevive() {
    run.reviveUsed = true;
    run.player.hp = Math.round(run.player.maxHp * 0.8);
    run.player.iFrame = 2.5;
    run.enemyBullets = [];
    run.bombs = [];
    for (var i = run.enemies.length - 1; i >= 0; i--) {
      if (distSq(run.player.x, run.player.y, run.enemies[i].x, run.enemies[i].y) < 240 * 240) {
        damageEnemy(run.enemies[i], 160, i);
      }
    }
    run.shockwaves.push({ x: run.player.x, y: run.player.y, r: 24, maxR: 250, life: 0.4, maxLife: 0.4 });
    AudioSys.sfxCorrectShockwave();
    setModal(dom.screenRevive, false);
    mode = 'PLAYING';
    lastTimeMs = performance.now();
    updateHudDom();
    showToast('⚡ Đã hồi sinh (+80% HP · Xóa đạn địch · Bất tử 2.5s)!', 1800);
  }

  function finalizeGameOver() {
    hideAllModals();
    mode = 'GAMEOVER';
    var studyBuffBonus = 0;
    if (!run.goldCommitted) {
      run.goldCommitted = true;
      Storage.addGold(run.goldEarned);
      var buffRes = Storage.consumeStudyGoldBuff(run.goldEarned);
      if (buffRes.applied) {
        studyBuffBonus = buffRes.bonus;
        run.goldEarned += studyBuffBonus;
      }
    }
    var rec = Storage.recordEchoRun(activeLevel, run.turn, run.score, run.bossesKilled);

    if (dom.goWave) dom.goWave.textContent = activeLevel + ' · T' + run.turn;
    if (dom.goScore) dom.goScore.textContent = String(run.score);
    if (dom.goKills) dom.goKills.textContent = run.kills + (run.bossesKilled > 0 ? ' (★' + run.bossesKilled + ' Boss)' : '');
    if (dom.goCombo) dom.goCombo.textContent = 'x' + run.maxCombo;
    if (dom.goWords) dom.goWords.textContent = String(run.wordsCorrect);
    if (dom.goGold) dom.goGold.textContent = '+' + run.goldEarned;

    if (dom.goBadges) {
      var badges = [];
      if (studyBuffBonus > 0) badges.push('<span class="go-badge best mono">⚡ STUDY BUFF x1.5 (+' + studyBuffBonus + '🪙)</span>');
      if (rec.newBestWave) badges.push('<span class="go-badge best mono">★ KỶ LỤC TURN ' + activeLevel + '</span>');
      if (rec.newBestScore) badges.push('<span class="go-badge best mono">★ KỶ LỤC ĐIỂM</span>');
      if (run.bossesKilled > 0) badges.push('<span class="go-badge mono">👑 HẠ ' + run.bossesKilled + ' BOSS</span>');
      dom.goBadges.innerHTML = badges.join('');
    }
    if ((rec.newBestWave || rec.newBestScore) && callbacks && callbacks.celebrate) callbacks.celebrate('is-cheer', true);

    if (dom.btnDoubleGold) {
      dom.btnDoubleGold.disabled = run.doubleGoldClaimed || run.goldEarned <= 0;
      dom.btnDoubleGold.textContent = run.doubleGoldClaimed
        ? '✓ Đã nhận x2 Vàng'
        : '🪙 x2 Vàng trận này (+' + run.goldEarned + '🪙 · Xem Ad)';
    }

    if (dom.goReview) {
      if (!run.missedWords.length) {
        dom.goReview.innerHTML = '<div class="review-empty">Xuất sắc! Không có từ nào bị nhầm trong trận này.</div>';
      } else {
        dom.goReview.innerHTML = run.missedWords.slice(0, 3).map(function (w) {
          return '<div class="review-item"><div><strong>' + String(w.word || '') + '</strong> <span class="mono">' + String(w.phonetic || '') + '</span></div><div class="review-vi">' + String(w.meaningVi || w.correct || '') + '</div></div>';
        }).join('');
      }
    }

    setModal(dom.screenGameOver, true);
    if (callbacks && callbacks.onProgressChange) callbacks.onProgressChange();
    Ads.maybeShowInterstitial(function () {});
  }

  // ==================== UPDATE LOOP ====================
  function update(dt) {
    if (mode !== 'PLAYING' || !run) return;
    if (run.hitStopTimer > 0) { run.hitStopTimer -= dt; return; }

    run.elapsed += dt;
    run.arcTimer += dt;
    if (run.arcTimer >= 0.06) { run.arcTimer = 0; run.arcSeed = (run.arcSeed + 1) % 10000; }
    if (run.shakeTimer > 0) run.shakeTimer = Math.max(0, run.shakeTimer - dt);
    if (run.screenFlash > 0) run.screenFlash = Math.max(0, run.screenFlash - dt);
    if (run.bannerTimer > 0) run.bannerTimer = Math.max(0, run.bannerTimer - dt);
    if (run.chronoSlowTimer > 0) run.chronoSlowTimer = Math.max(0, run.chronoSlowTimer - dt);
    if (run.feedbackTimer > 0) {
      run.feedbackTimer -= dt;
      if (run.feedbackTimer <= 0 && dom.vocabFeedback) dom.vocabFeedback.classList.add('hidden');
    }

    var p = run.player;
    if (p.iFrame > 0) p.iFrame = Math.max(0, p.iFrame - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt);

    // 360° Input (Floating Virtual Joystick + WASD/Arrows, NaN-safe)
    var ix = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    var iy = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (joy.active) { ix = joy.dx; iy = joy.dy; }
    var mag = Math.hypot(ix, iy);
    if (mag > 0.05) {
      var norm = mag > 1 ? 1 / mag : 1;
      var spd = calcMoveSpeed();
      p.vx = ix * norm * spd;
      p.vy = iy * norm * spd;
      p.x = clamp(p.x + p.vx * dt, BOUNDS.minX, BOUNDS.maxX);
      p.y = clamp(p.y + p.vy * dt, BOUNDS.minY, BOUNDS.maxY);
      p.trail.unshift({ x: p.x - Math.cos(p.angle) * 14, y: p.y - Math.sin(p.angle) * 14 });
      if (p.trail.length > 6) p.trail.length = 6;
      run.parallaxX -= p.vx * dt;
      run.parallaxY -= p.vy * dt;
      var targetAng = Math.atan2(p.vy, p.vx);
      var diff = targetAng - p.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.angle += diff * Math.min(1, dt * 15);
    } else {
      p.vx = 0; p.vy = 0;
      if (p.trail.length > 0) p.trail.pop();
    }

    // 360° Auto-Aim Firing
    p.fireCooldown -= dt;
    if (p.fireCooldown <= 0) {
      p.fireCooldown = calcFireInterval();
      fireAutoAim();
    }

    // Aegis Nova passive homing missiles
    if (activePlane.autoMissile) {
      p.missileCooldown -= dt;
      if (p.missileCooldown <= 0 && (run.enemies.length > 0 || run.boss)) {
        p.missileCooldown = 1.15;
        var tgt = findNearestTarget();
        var ma = tgt ? Math.atan2(tgt.y - p.y, tgt.x - p.x) : p.angle;
        run.bullets.push({
          x: p.x, y: p.y, vx: Math.cos(ma) * 340, vy: Math.sin(ma) * 340,
          dmg: Math.round(calcBulletDamage() * 1.45), color: '#FDE047', r: 5.5, isMissile: true, splash: false,
        });
      }
    }

    // Turn Pacing: 2 sub-waves of 14s (28s) -> Boss Warning -> Boss Turn!
    if (run.turnPhase === 'BOTS') {
      run.turnTimeLeft -= dt;
      var newSub = run.turnTimeLeft <= 14 ? 2 : 1;
      if (newSub !== run.subWave) {
        run.subWave = newSub;
        showCenterBanner('TURN ' + run.turn + ' · ĐỢT 2/2', 'SẮP ĐẾN BOSS TURN ' + run.turn + '!', 1.3);
      }
      run.spawnTimer -= dt;
      if (run.spawnTimer <= 0 && run.turnTimeLeft > 1.5) {
        spawnEdgeBot();
        run.spawnTimer = Math.max(0.45, 1.3 - run.turn * 0.12 - (run.subWave === 2 ? 0.15 : 0));
      }
      if (run.turnTimeLeft <= 0) {
        run.turnTimeLeft = 0;
        run.turnPhase = 'BOSS_WARNING';
        run.warningTimer = 1.8;
        var nb = getBossSpecForTurn(run.turn);
        showCenterBanner('⚠ BOSS TURN ' + run.turn + '!', nb.name.toUpperCase() + ' (' + nb.hp + ' HP)', 1.8);
        AudioSys.sfxBeaconSpawn();
      }
    } else if (run.turnPhase === 'BOSS_WARNING') {
      run.warningTimer -= dt;
      if (run.warningTimer <= 0) spawnTurnBoss();
    } else if (run.turnPhase === 'BOSS') {
      updateBoss(dt);
    }

    // 3 Circular English Beacons
    if (run.beacons.length === 0) {
      run.beaconCycleTimer -= dt;
      if (run.beaconCycleTimer <= 0) spawnBeacons();
    } else {
      run.beaconActiveTimer -= dt;
      for (var bi = 0; bi < run.beacons.length; bi++) {
        var bc = run.beacons[bi];
        if (distSq(p.x, p.y, bc.x, bc.y) <= (bc.r + 12) * (bc.r + 12)) {
          bc.captureProg += dt / 0.10;
          if (bc.captureProg >= 1) { resolveBeacon(bc); break; }
        } else {
          bc.captureProg = Math.max(0, bc.captureProg - dt * 3);
        }
      }
      if (run.beacons.length > 0 && run.beaconActiveTimer <= 0) resolveBeacon(null);
    }

    // Player Bullets
    for (var i = run.bullets.length - 1; i >= 0; i--) {
      var b = run.bullets[i];
      if (b.isMissile) {
        var mt = run.boss || (run.enemies.length ? run.enemies[0] : null);
        if (mt) {
          var mdx = mt.x - b.x, mdy = mt.y - b.y, mlen = Math.hypot(mdx, mdy) || 1;
          b.vx += ((mdx / mlen) * 460 - b.vx) * Math.min(1, dt * 6);
          b.vy += ((mdy / mlen) * 460 - b.vy) * Math.min(1, dt * 6);
        }
      }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < -20 || b.x > VIEW_W + 20 || b.y < 130 || b.y > VIEW_H + 20) {
        run.bullets.splice(i, 1); continue;
      }
      if (run.boss && distSq(b.x, b.y, run.boss.x, run.boss.y) < (run.boss.r + b.r) * (run.boss.r + b.r)) {
        damageBoss(b.dmg);
        spawnParticles(b.x, b.y, b.color, 3, 40, 110);
        run.bullets.splice(i, 1); continue;
      }
      var hit = false;
      for (var ei = run.enemies.length - 1; ei >= 0; ei--) {
        var en = run.enemies[ei];
        if (distSq(b.x, b.y, en.x, en.y) < (en.r + b.r) * (en.r + b.r)) {
          damageEnemy(en, b.dmg, ei);
          if (b.splash) {
            for (var si = run.enemies.length - 1; si >= 0; si--) {
              if (distSq(b.x, b.y, run.enemies[si].x, run.enemies[si].y) < 46 * 46) {
                damageEnemy(run.enemies[si], Math.round(b.dmg * 0.42), si);
              }
            }
          }
          hit = true; break;
        }
      }
      if (hit) run.bullets.splice(i, 1);
    }

    // Bots Update (Swarmer / Rusher / Charger)
    var slowMult = run.chronoSlowTimer > 0 ? 0.78 : 1.0;
    for (var eIdx = run.enemies.length - 1; eIdx >= 0; eIdx--) {
      var e = run.enemies[eIdx];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      var edx = p.x - e.x, edy = p.y - e.y, edist = Math.hypot(edx, edy) || 1;

      if (e.kind === 'charger') {
        if (e.chargeState === 'CHASE') {
          e.x += (edx / edist) * e.speed * slowMult * dt;
          e.y += (edy / edist) * e.speed * slowMult * dt;
          if (edist < 220) {
            e.chargeState = 'WARN';
            e.chargeTimer = 0.55;
            e.dashVx = (edx / edist) * 340;
            e.dashVy = (edy / edist) * 340;
          }
        } else if (e.chargeState === 'WARN') {
          e.chargeTimer -= dt;
          if (e.chargeTimer <= 0) { e.chargeState = 'DASH'; e.chargeTimer = 0.52; }
        } else {
          e.afterimages.push({ x: e.x, y: e.y });
          if (e.afterimages.length > 3) e.afterimages.shift();
          e.x += e.dashVx * slowMult * dt;
          e.y += e.dashVy * slowMult * dt;
          e.chargeTimer -= dt;
          if (e.chargeTimer <= 0) { e.chargeState = 'CHASE'; e.afterimages = []; }
        }
      } else {
        e.x += (edx / edist) * e.speed * slowMult * dt;
        e.y += (edy / edist) * e.speed * slowMult * dt;
      }

      e.x = clamp(e.x, 12, VIEW_W - 12);
      e.y = clamp(e.y, 148, VIEW_H - 12);

      if (distSq(p.x, p.y, e.x, e.y) < (e.r + 13) * (e.r + 13)) {
        damagePlayer(e.dmg);
      }
    }

    // Bombs & Enemy Bullets
    for (var bmbI = run.bombs.length - 1; bmbI >= 0; bmbI--) {
      var bm = run.bombs[bmbI];
      bm.x += bm.vx * dt; bm.y += bm.vy * dt; bm.timer -= dt;
      if (bm.timer <= 0) {
        for (var sh = 0; sh < bm.shards; sh++) {
          var sa = Math.PI / 4 + (sh * Math.PI * 2) / bm.shards;
          spawnEnemyBullet(bm.x, bm.y, Math.cos(sa) * 185, Math.sin(sa) * 185, '#C084FC', 5.5);
        }
        spawnParticles(bm.x, bm.y, '#C084FC', 8, 50, 140);
        run.bombs.splice(bmbI, 1);
      }
    }
    for (var ebi = run.enemyBullets.length - 1; ebi >= 0; ebi--) {
      var eb = run.enemyBullets[ebi];
      eb.x += eb.vx * dt; eb.y += eb.vy * dt;
      if (eb.x < -20 || eb.x > VIEW_W + 20 || eb.y < 130 || eb.y > VIEW_H + 20) {
        run.enemyBullets.splice(ebi, 1); continue;
      }
      if (distSq(p.x, p.y, eb.x, eb.y) < (eb.r + 12) * (eb.r + 12)) {
        run.enemyBullets.splice(ebi, 1);
        damagePlayer(12);
      }
    }

    // Pickups (XP / Gold / HP)
    var magR = calcPickupRadius();
    for (var pi = run.pickups.length - 1; pi >= 0; pi--) {
      var pk = run.pickups[pi];
      var d2 = distSq(p.x, p.y, pk.x, pk.y);
      if (d2 < magR * magR) {
        var pdx = p.x - pk.x, pdy = p.y - pk.y, plen = Math.hypot(pdx, pdy) || 1;
        pk.x += (pdx / plen) * 320 * dt;
        pk.y += (pdy / plen) * 320 * dt;
      }
      if (d2 < 24 * 24) {
        if (pk.type === 'gold') {
          run.goldEarned += pk.value;
          AudioSys.sfxPickup('gold');
          addFloatingText(pk.x, pk.y, '+' + pk.value + '🪙', '#FDE047', 0.9);
        } else if (pk.type === 'xp') {
          AudioSys.sfxPickup('xp');
          grantXp(pk.value);
        } else if (pk.type === 'hp') {
          p.hp = Math.min(p.maxHp, p.hp + pk.value);
          AudioSys.sfxPickup('xp');
          addFloatingText(pk.x, pk.y, '+' + pk.value + ' HP', '#4ADE80', 1.0);
        }
        run.pickups.splice(pi, 1);
      }
    }

    // FX arrays (3-tier shockwaves + particles + 3D flipping debris + floating texts)
    for (var ri = run.shockwaves.length - 1; ri >= 0; ri--) {
      var sw = run.shockwaves[ri];
      if (sw.delay && sw.delay > 0) { sw.delay -= dt; continue; }
      sw.life -= dt;
      sw.r = 44 + (sw.maxR - 44) * (1 - clamp(sw.life / sw.maxLife, 0, 1));
      if (sw.life <= 0) run.shockwaves.splice(ri, 1);
    }
    for (var di = run.debris.length - 1; di >= 0; di--) {
      var db = run.debris[di];
      db.x += db.vx * dt; db.y += db.vy * dt;
      db.vx *= Math.pow(0.18, dt); db.vy *= Math.pow(0.18, dt);
      db.rot += db.rotSpd * dt; db.flip += db.flipSpd * dt;
      db.life -= dt;
      if (db.life <= 0) run.debris.splice(di, 1);
    }
    for (var qi = run.particles.length - 1; qi >= 0; qi--) {
      var pt = run.particles[qi];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) run.particles.splice(qi, 1);
    }
    for (var fi = run.floatingTexts.length - 1; fi >= 0; fi--) {
      var ft = run.floatingTexts[fi];
      ft.y += ft.vy * dt; ft.life -= dt;
      if (ft.life <= 0) run.floatingTexts.splice(fi, 1);
    }
    for (var wfi = run.wordFlashes.length - 1; wfi >= 0; wfi--) {
      run.wordFlashes[wfi].life -= dt;
      if (run.wordFlashes[wfi].life <= 0) run.wordFlashes.splice(wfi, 1);
    }

    updateHudDom();
  }

  function updateHudDom() {
    if (!run || !dom.hpFill) return;
    var p = run.player;
    dom.hpFill.style.width = clamp((p.hp / p.maxHp) * 100, 0, 100).toFixed(1) + '%';
    dom.hpText.textContent = Math.ceil(p.hp) + '/' + p.maxHp + (p.shield > 0 ? ' 🛡' : '');
    if (dom.shieldFill) dom.shieldFill.style.width = p.shield > 0 ? '100%' : '0%';
    if (dom.lvTag) dom.lvTag.textContent = 'LV ' + p.level;
    if (dom.waveLabel) {
      dom.waveLabel.textContent = run.turnPhase === 'BOSS'
        ? 'TURN ' + run.turn + ' · BOSS'
        : 'TURN ' + run.turn + ' · ĐỢT ' + run.subWave + '/2';
    }
    if (dom.timerLabel) {
      if (run.turnPhase === 'BOSS') dom.timerLabel.textContent = '⚔ BOSS!';
      else if (run.turnPhase === 'BOSS_WARNING') dom.timerLabel.textContent = '⚠ WARN';
      else dom.timerLabel.textContent = '00:' + String(Math.ceil(run.turnTimeLeft)).padStart(2, '0');
    }
    if (dom.goldVal) dom.goldVal.textContent = String(run.goldEarned);
    if (dom.xpFill) dom.xpFill.style.width = clamp((p.xp / p.xpToNext) * 100, 0, 100).toFixed(1) + '%';
    if (dom.comboBadge) {
      dom.comboBadge.classList.toggle('hidden', run.combo < 2);
      dom.comboBadge.textContent = 'x' + run.combo;
    }
  }

  // ==================== 2.5D/3D VOLUMETRIC RENDERING (V7 SPEC · 60 FPS) ====================
  function drawFloatingShadow(x, y, rx, ry, rot, isBoss) {
    var ox = isBoss ? 10 : 6;
    var oy = isBoss ? 18 : 12;
    ctx.save();
    ctx.translate(x + ox, y + oy);
    if (rot) ctx.rotate(rot);
    ctx.fillStyle = 'rgba(4, 3, 16, 0.22)';
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 1.18, ry * 1.18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(4, 3, 16, 0.36)';
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawArenaBg() {
    var bgCols = (CFG.V7_GRAPHICS && CFG.V7_GRAPHICS.echoSurvivor.arenaBg) || ['#26215C', '#151238', '#09071C'];
    var grad = ctx.createRadialGradient(VIEW_W * 0.5, VIEW_H * 0.42, 30, VIEW_W * 0.5, VIEW_H * 0.42, 480);
    grad.addColorStop(0, bgCols[0]);
    grad.addColorStop(0.55, bgCols[1]);
    grad.addColorStop(1, bgCols[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Layer 1 (0.06x): Soft Nebula Clouds
    for (var ni = 0; ni < run.nebulas.length; ni++) {
      var nb = run.nebulas[ni];
      var nx = ((nb.x + run.parallaxX * 0.06) % (VIEW_W + 200) + (VIEW_W + 200)) % (VIEW_W + 200) - 100;
      var ny = 145 + (((nb.y - 145 + run.parallaxY * 0.06) % 660) + 660) % 660;
      var ng = ctx.createRadialGradient(nx, ny, 6, nx, ny, nb.r);
      ng.addColorStop(0, nb.color); ng.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ng;
      ctx.beginPath(); ctx.arc(nx, ny, nb.r, 0, Math.PI * 2); ctx.fill();
    }

    // Layer 2 (0.08x) & Layer 3 (0.22x): 2-Tier Parallax Stars (v9.0 spec)
    for (var si = 0; si < run.stars.length; si++) {
      var st = run.stars[si];
      var rate = st.near ? 0.22 : 0.08;
      var sx = ((st.x + run.parallaxX * rate) % VIEW_W + VIEW_W) % VIEW_W;
      var sy = 146 + (((st.y - 146 + run.parallaxY * rate) % (VIEW_H - 150)) + (VIEW_H - 150)) % (VIEW_H - 150);
      ctx.globalAlpha = st.near ? 0.72 : 0.45;
      ctx.fillStyle = st.near ? (si % 2 === 0 ? '#BAE6FD' : '#FEF08A') : '#E2E8F0';
      ctx.fillRect(sx, sy, st.near ? 1.7 : 1.0, st.near ? 1.7 : 1.0);
    }
    ctx.globalAlpha = 1;

    // v9.0 3D Vanishing Perspective Grid (VP = 225, -140; 9 rays + 12 scrolling exp depth lines)
    var vpX = 225;
    var vpY = -140;
    ctx.strokeStyle = 'rgba(129, 140, 248, 0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var rIdx = 0; rIdx < 9; rIdx++) {
      var xBot = -90 + rIdx * 78;
      // Clip ray start cleanly at arena top y = 146
      var tTop = (146 - vpY) / (VIEW_H - vpY);
      var xTop = vpX + (xBot - vpX) * tTop;
      ctx.moveTo(xTop, 146);
      ctx.lineTo(xBot, VIEW_H);
    }
    var hOffset = (run.elapsed * 0.45) % 1;
    for (var hk = 0; hk < 12; hk++) {
      var hy = 140 + Math.pow((hk + hOffset) / 12, 1.85) * 680;
      if (hy >= 146 && hy <= VIEW_H) {
        ctx.moveTo(8, hy);
        ctx.lineTo(VIEW_W - 8, hy);
      }
    }
    ctx.stroke();

    // Chamfered 2-layer Arena Border
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.20)'; ctx.lineWidth = 4;
    ctx.strokeRect(8, 146, VIEW_W - 16, VIEW_H - 154);
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)'; ctx.lineWidth = 1.2;
    ctx.strokeRect(8, 146, VIEW_W - 16, VIEW_H - 154);
  }

  function drawBeaconsUnderlay() {
    if (!run.beacons.length) return;
    var pct = clamp(run.beaconActiveTimer / run.beaconMaxDuration, 0, 1);
    for (var i = 0; i < run.beacons.length; i++) {
      var bc = run.beacons[i];
      drawFloatingShadow(bc.x, bc.y + 16, bc.r * 0.9, 16, 0, false);

      ctx.save();
      ctx.translate(bc.x, bc.y);

      // 2.5D Elliptical Hologram Pad on floor
      ctx.fillStyle = '#131130';
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 18, bc.r, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      // Volumetric Hologram Light Beam rising upward
      var beamGrad = ctx.createLinearGradient(0, 18, 0, -34);
      beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
      beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0.0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-bc.r * 0.92, 18); ctx.lineTo(-bc.r * 0.72, -34);
      ctx.lineTo(bc.r * 0.72, -34); ctx.lineTo(bc.r * 0.92, 18);
      ctx.closePath(); ctx.fill();

      // Rising Hologram Scanlines
      var scanY = 14 - ((run.elapsed * 32 + i * 16) % 44);
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-bc.r * 0.75, scanY); ctx.lineTo(bc.r * 0.75, scanY); ctx.stroke();

      // Counter-rotating concentric HUD rings
      ctx.save();
      ctx.rotate(run.elapsed * 0.6);
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)'; ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(0, 0, bc.r, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Countdown Arc
      ctx.strokeStyle = pct < 0.28 ? '#FB7185' : '#67E8F9';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, bc.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct); ctx.stroke();

      // 4 Rotating Gold Lock Lugs
      ctx.save();
      ctx.rotate(-run.elapsed * 1.1);
      ctx.fillStyle = '#FEF08A';
      for (var k = 0; k < 4; k++) {
        var ka = (k * Math.PI) / 2;
        ctx.fillRect(Math.cos(ka) * (bc.r - 5) - 2, Math.sin(ka) * (bc.r - 5) - 2, 4, 4);
      }
      ctx.restore();

      if (bc.captureProg > 0) {
        ctx.fillStyle = 'rgba(52, 211, 153, 0.38)';
        ctx.beginPath(); ctx.arc(0, 0, bc.r * clamp(bc.captureProg, 0, 1), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawBeaconsTextOverlay() {
    if (!run.beacons.length) return;
    for (var i = 0; i < run.beacons.length; i++) {
      var bc = run.beacons[i];
      ctx.save();
      ctx.translate(bc.x, bc.y);

      ctx.font = '800 12px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var words = String(bc.meaning || '').split(' ');
      var lines = [];
      var cur = '';
      for (var wi = 0; wi < words.length; wi++) {
        var test = cur ? cur + ' ' + words[wi] : words[wi];
        if (ctx.measureText(test).width > 76 && cur) { lines.push(cur); cur = words[wi]; }
        else cur = test;
      }
      if (cur) lines.push(cur);
      lines = lines.slice(0, 3);
      var lh = 14;
      var boxH = lines.length * lh + 10;
      var boxW = 86;

      // High-contrast dark glass pill
      ctx.fillStyle = 'rgba(11, 10, 32, 0.94)';
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 1.5;
      ctx.fillRect(-boxW / 2, -boxH / 2, boxW, boxH);
      ctx.strokeRect(-boxW / 2, -boxH / 2, boxW, boxH);

      var sy = -((lines.length - 1) * lh) / 2;
      ctx.fillStyle = '#FFFFFF';
      for (var li = 0; li < lines.length; li++) {
        ctx.fillText(lines[li], 0, sy + li * lh);
      }

      if (!run.firstBeaconDone && bc.correct) {
        ctx.fillStyle = '#34D399';
        ctx.fillRect(-40, -bc.r - 22, 80, 16);
        ctx.fillStyle = '#0B1120';
        ctx.font = '900 9.5px ui-monospace, monospace';
        ctx.fillText('ĐẠP VÀO ĐÂY', 0, -bc.r - 14);
      }
      ctx.restore();
    }
  }

  function drawPlayerShip() {
    var p = run.player;
    if (p.iFrame > 0 && Math.floor(run.elapsed * 18) % 2 === 1) return;
    var shipPal = (CFG.V7_GRAPHICS && CFG.V7_GRAPHICS.echoSurvivor.ships[activePlane.id]) || {
      lit: '#F8FAFC', dark: '#94A3B8', accent: '#38BDF8', plasma: ['#38BDF8', '#FFFFFF'],
    };
    var rot = p.angle + Math.PI / 2;

    // Floating 3D Drop Shadow
    drawFloatingShadow(p.x, p.y, 16, 14, rot, false);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(rot);

    // Dynamic Plasma Exhaust scaled by movement speed
    var spdMag = Math.hypot(p.vx, p.vy);
    var fl = 11 + (spdMag / 220) * 9 + Math.sin(run.elapsed * 38) * 3.5;
    var jets = activePlane.id === 'falcon' ? [-6, 6] : activePlane.id === 'tempest' ? [-8, 0, 8] : [0];
    for (var ji = 0; ji < jets.length; ji++) {
      var jx = jets[ji];
      ctx.fillStyle = shipPal.plasma[0];
      ctx.beginPath(); ctx.moveTo(jx - 4, 12); ctx.lineTo(jx, 12 + fl); ctx.lineTo(jx + 4, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = shipPal.plasma[1];
      ctx.beginPath(); ctx.moveTo(jx - 2, 12); ctx.lineTo(jx, 12 + fl * 0.58); ctx.lineTo(jx + 2, 12); ctx.closePath(); ctx.fill();
    }

    // 3D Split-Spine Bevel Hull (Left Lit Half + Right Dark Half!)
    var litCol = p.hitFlash > 0 ? '#FFFFFF' : shipPal.lit;
    var darkCol = p.hitFlash > 0 ? '#E2E8F0' : shipPal.dark;

    if (activePlane.id === 'falcon') {
      // Forward-swept Twin-Blade Valkyrie
      ctx.fillStyle = litCol;
      ctx.beginPath(); ctx.moveTo(0, -21); ctx.lineTo(-19, -4); ctx.lineTo(-14, 14); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = darkCol;
      ctx.beginPath(); ctx.moveTo(0, -21); ctx.lineTo(19, -4); ctx.lineTo(14, 14); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
    } else if (activePlane.id === 'tempest') {
      // Wide Armored Heavy Cruiser
      ctx.fillStyle = litCol;
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-13, -10); ctx.lineTo(-20, 10); ctx.lineTo(-8, 15); ctx.lineTo(0, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = darkCol;
      ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(13, -10); ctx.lineTo(20, 10); ctx.lineTo(8, 15); ctx.lineTo(0, 12); ctx.closePath(); ctx.fill();
    } else if (activePlane.id === 'aegis') {
      // Stealth Delta Spectre
      ctx.fillStyle = litCol;
      ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(-21, 13); ctx.lineTo(-6, 9); ctx.lineTo(0, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = darkCol;
      ctx.beginPath(); ctx.moveTo(0, -23); ctx.lineTo(21, 13); ctx.lineTo(6, 9); ctx.lineTo(0, 14); ctx.closePath(); ctx.fill();
    } else {
      // Sleek Interceptor Vanguard
      ctx.fillStyle = litCol;
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(-18, 11); ctx.lineTo(-7, 14); ctx.lineTo(0, 11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = darkCol;
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(18, 11); ctx.lineTo(7, 14); ctx.lineTo(0, 11); ctx.closePath(); ctx.fill();
    }

    // Center white spine highlight + accent trim
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -21); ctx.lineTo(0, 11); ctx.stroke();

    // Glossy 3D Cockpit Canopy
    var cg = ctx.createLinearGradient(-3, -10, 3, 2);
    cg.addColorStop(0, '#E0F2FE'); cg.addColorStop(0.5, '#0284C7'); cg.addColorStop(1, '#0C4A6E');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(0, -4, 4, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-2, -8, 1.8, 3);

    // Wingtip Navigation Lights (Red Left, Emerald Right)
    ctx.fillStyle = '#FB7185'; ctx.beginPath(); ctx.arc(-16, 9, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#34D399'; ctx.beginPath(); ctx.arc(16, 9, 2.2, 0, Math.PI * 2); ctx.fill();

    ctx.restore();

    // Rotating 3D Fresnel Hex Shield when player has Shield!
    if (p.shield > 0) {
      var R = 25;
      ctx.save();
      ctx.translate(p.x, p.y);
      var sg = ctx.createRadialGradient(0, 0, R * 0.25, 0, 0, R);
      sg.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
      sg.addColorStop(1, 'rgba(56, 189, 248, 0.24)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();

      // 2 spinning 3D meridian ellipses
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)'; ctx.lineWidth = 1.2;
      for (var m = 0; m < 2; m++) {
        var rx = Math.max(2, Math.abs(R * Math.cos(run.elapsed * 1.8 + m * 1.05)));
        ctx.beginPath(); ctx.ellipse(0, 0, rx, R, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // Outer rotating hexagon + 6 glowing nodes
      ctx.rotate(run.elapsed * 0.7);
      ctx.strokeStyle = '#67E8F9'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (var h = 0; h < 6; h++) {
        var ha = (h * Math.PI) / 3;
        var hx = Math.cos(ha) * R, hy = Math.sin(ha) * R;
        if (h === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      for (var h2 = 0; h2 < 6; h2++) {
        var ha2 = (h2 * Math.PI) / 3;
        ctx.beginPath(); ctx.arc(Math.cos(ha2) * R, Math.sin(ha2) * R, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawBots() {
    for (var i = 0; i < run.enemies.length; i++) {
      var e = run.enemies[i];
      if (e.kind === 'charger' && e.chargeState === 'WARN') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 183, 3, 0.82)'; ctx.lineWidth = 2; ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.dashVx * 0.55, e.y + e.dashVy * 0.55); ctx.stroke();
        ctx.restore();
      }
      if (e.afterimages && e.afterimages.length) {
        for (var ai = 0; ai < e.afterimages.length; ai++) {
          ctx.fillStyle = 'rgba(255, 183, 3, ' + (0.14 + ai * 0.1) + ')';
          ctx.beginPath(); ctx.arc(e.afterimages[ai].x, e.afterimages[ai].y, e.r * 0.8, 0, Math.PI * 2); ctx.fill();
        }
      }

      drawFloatingShadow(e.x, e.y, e.r * 0.95, e.r * 0.72, 0, false);

      ctx.save();
      ctx.translate(e.x, e.y);
      var flash = e.hitFlash > 0;

      if (e.kind === 'swarmer') {
        // 3D Armored Red Sphere with off-center top-left highlight
        var sg = ctx.createRadialGradient(-3, -3, 1.5, 0, 0, e.r);
        sg.addColorStop(0, flash ? '#FFFFFF' : '#FFE4E6');
        sg.addColorStop(0.45, flash ? '#FFFFFF' : '#FB7185');
        sg.addColorStop(1, flash ? '#E2E8F0' : '#881337');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFDF8'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.arc(0, 0, 2.8 + Math.sin(run.elapsed * 8 + i) * 0.7, 0, Math.PI * 2); ctx.fill();
      } else if (e.kind === 'rusher') {
        // 3D Split-Spine Gold Dasher Arrowhead pointing at Player
        var ang = Math.atan2(run.player.y - e.y, run.player.x - e.x) + Math.PI / 2;
        ctx.rotate(ang);
        ctx.fillStyle = flash ? '#FFFFFF' : '#FEF08A';
        ctx.beginPath(); ctx.moveTo(0, -e.r - 3); ctx.lineTo(-e.r, e.r); ctx.lineTo(0, e.r * 0.45); ctx.closePath(); ctx.fill();
        ctx.fillStyle = flash ? '#E2E8F0' : '#B45309';
        ctx.beginPath(); ctx.moveTo(0, -e.r - 3); ctx.lineTo(e.r, e.r); ctx.lineTo(0, e.r * 0.45); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#FFFDF8'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(0, -e.r - 3); ctx.lineTo(0, e.r * 0.45); ctx.stroke();
      } else {
        // 3D Beveled Violet Brute Octagon with pulsing core
        ctx.fillStyle = flash ? '#FFFFFF' : '#C084FC';
        ctx.beginPath(); ctx.moveTo(0, -e.r - 2); ctx.lineTo(-e.r, 0); ctx.lineTo(0, e.r + 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = flash ? '#E2E8F0' : '#6B21A8';
        ctx.beginPath(); ctx.moveTo(0, -e.r - 2); ctx.lineTo(e.r, 0); ctx.lineTo(0, e.r + 2); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#F5D0FE'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(0, -e.r - 2); ctx.lineTo(e.r, 0); ctx.lineTo(0, e.r + 2); ctx.lineTo(-e.r, 0); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawBossTurret(tx, ty, aimAngle, accent) {
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(aimAngle);
    ctx.fillStyle = '#334155'; ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 1.4;
    ctx.fillRect(0, -4.5, 16, 3.2);
    ctx.fillRect(0, 1.3, 16, 3.2);
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawBoss() {
    var b = run.boss;
    if (!b) return;
    var pal = (CFG.V7_GRAPHICS && CFG.V7_GRAPHICS.echoSurvivor.bosses[b.id]) || {
      lit: b.spec.color, dark: '#1E1B4B', accent: b.spec.accent, core: '#34D399',
    };

    // 3-Layer High-Energy Laser Beams (60 FPS crisp glow)
    if ((b.id === 'dreadnought' || b.id === 'apex_titan') && (b.laserState === 'WARN' || b.laserState === 'FIRE')) {
      var pulse = Math.sin(run.elapsed * 45) * 2.2;
      for (var li = 0; li < b.laserAngles.length; li++) {
        var ang = b.laserAngles[li];
        var ex = b.x + Math.cos(ang) * 820;
        var ey = b.y + Math.sin(ang) * 820;
        ctx.save();
        if (b.laserState === 'WARN') {
          ctx.strokeStyle = 'rgba(255, 65, 108, 0.65)'; ctx.lineWidth = 3; ctx.setLineDash([10, 7]);
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(255, 45, 85, 0.24)'; ctx.lineWidth = 18 + pulse;
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 75, 110, 0.78)'; ctx.lineWidth = 10 + pulse * 0.6;
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 4.2;
          ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(ex, ey); ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Large Floating Boss Drop Shadow (+10, +18)
    drawFloatingShadow(b.x, b.y, b.r * 1.08, b.r * 0.85, 0, true);

    var aimToPlayer = Math.atan2(run.player.y - b.y, run.player.x - b.x);
    var lit = b.hitFlash > 0 ? '#FFFFFF' : pal.lit;
    var dark = b.hitFlash > 0 ? '#E2E8F0' : pal.dark;

    ctx.save();
    ctx.translate(b.x, b.y);

    // v9.0 3D Split-Pass Boss Energy Ring — PASS 1 (Back half behind Boss hull)
    var ringRx = b.r * 1.48;
    var ringRy = b.r * 0.52;
    var ringTilt = 0.28;
    var ringCol = b.phase === 2 ? '#FF1E42' : '#38BDF8';
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, ringRx, ringRy, ringTilt, Math.PI, Math.PI * 2);
    ctx.stroke();

    // v9.0 3D Extruded Boss Lower Hull Pedestal (+3, +6)
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(3, 6, b.r * 0.96, 0, Math.PI * 2);
    ctx.fill();

    // Distinct 3D 2-Facet Armored Hull per Boss Turn!
    if (b.id === 'vanguard') {
      // Turn 1: Iron Aegis Hex Fortress (6 alternating lit/dark bevel plates)
      for (var h = 0; h < 6; h++) {
        var a1 = (h * Math.PI) / 3 + run.elapsed * 0.25;
        var a2 = a1 + Math.PI / 3;
        ctx.fillStyle = h < 3 ? lit : dark;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a1) * b.r, Math.sin(a1) * b.r); ctx.lineTo(Math.cos(a2) * b.r, Math.sin(a2) * b.r);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.stroke();
    } else if (b.id === 'dreadnought') {
      // Turn 2: Twin-Hull Crimson Laser Battleship
      ctx.fillStyle = lit; ctx.fillRect(-38, -28, 22, 56);
      ctx.fillStyle = dark; ctx.fillRect(16, -28, 22, 56);
      ctx.fillStyle = pal.accent; ctx.fillRect(-16, -12, 32, 24);
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6;
      ctx.strokeRect(-38, -28, 22, 56); ctx.strokeRect(16, -28, 22, 56);
    } else if (b.id === 'carrier') {
      // Turn 3: Wide V-Wing Viper Carrier + blinking drone bays
      ctx.fillStyle = lit;
      ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(-46, 12); ctx.lineTo(-22, 28); ctx.lineTo(0, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(46, 12); ctx.lineTo(22, 28); ctx.lineTo(0, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = Math.floor(run.elapsed * 5) % 2 === 0 ? '#38BDF8' : '#0284C7';
      ctx.fillRect(-32, 4, 12, 6); ctx.fillRect(20, 4, 12, 6);
    } else if (b.id === 'overlord') {
      // Turn 4: Dual Counter-Rotating Octagonal Solar Core Rings
      ctx.save(); ctx.rotate(run.elapsed * 0.7);
      ctx.strokeStyle = lit; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.rotate(-run.elapsed * 1.1);
      ctx.fillStyle = dark; ctx.strokeStyle = pal.accent; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (var o = 0; o < 8; o++) {
        var oa = (o * Math.PI) / 4;
        var ox = Math.cos(oa) * (b.r * 0.74), oy = Math.sin(oa) * (b.r * 0.74);
        if (o === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else {
      // Turn 5+: Omega Apex Titan (3-tier Diamond + 2 orbiting Floating Wing Pods!)
      var podOff = Math.sin(run.elapsed * 3) * 8;
      ctx.fillStyle = pal.accent;
      ctx.fillRect(-b.r - 14, -12 + podOff, 10, 24);
      ctx.fillRect(b.r + 4, -12 - podOff, 10, 24);
      ctx.fillStyle = lit;
      ctx.beginPath(); ctx.moveTo(0, -b.r - 4); ctx.lineTo(-b.r, 0); ctx.lineTo(0, b.r + 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath(); ctx.moveTo(0, -b.r - 4); ctx.lineTo(b.r, 0); ctx.lineTo(0, b.r + 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = pal.accent; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, -b.r - 4); ctx.lineTo(b.r, 0); ctx.lineTo(0, b.r + 4); ctx.lineTo(-b.r, 0); ctx.closePath(); ctx.stroke();
    }

    // Pulsing Energy Core (Raised 3D Top Cap shifted -2, -4 + white specular highlight!)
    var coreScale = b.phase === 2 ? (1 + 0.16 * Math.sin(run.elapsed * 14)) : (1 + 0.08 * Math.sin(run.elapsed * 7));
    ctx.fillStyle = b.phase === 2 ? '#FF1E42' : '#1D1B2E';
    ctx.beginPath(); ctx.arc(-2, -4, 15 * coreScale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = b.phase === 2 ? '#FFF1F2' : pal.core;
    ctx.beginPath(); ctx.arc(-2, -4, 8 * coreScale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(-5, -7, 2.6, 0, Math.PI * 2); ctx.fill();

    // Rotating Shoulder Twin Turrets tracking Player!
    drawBossTurret(-24, 6, aimToPlayer, pal.accent);
    drawBossTurret(24, 6, aimToPlayer, pal.accent);

    // v9.0 3D Split-Pass Boss Energy Ring — PASS 2 (Front half over Boss hull + 2 orbiting beads!)
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, ringRx, ringRy, ringTilt, 0, Math.PI);
    ctx.stroke();
    var cosT = Math.cos(ringTilt), sinT = Math.sin(ringTilt);
    for (var orb = 0; orb < 2; orb++) {
      var oa = run.elapsed * (b.phase === 2 ? 3.2 : 2.0) + orb * Math.PI;
      var lx = Math.cos(oa) * ringRx;
      var ly = Math.sin(oa) * ringRy;
      var rx = lx * cosT - ly * sinT;
      var ry = lx * sinT + ly * cosT;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(rx, ry, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = ringCol; ctx.lineWidth = 1.6; ctx.stroke();
    }

    // Phase 2 Crackling Electric Arcs (refreshed every 60ms!)
    if (b.phase === 2) {
      for (var arc = 0; arc < 3; arc++) {
        var baseA = (arc * Math.PI * 2) / 3 + (run.arcSeed * 0.7);
        ctx.strokeStyle = 'rgba(255, 65, 108, 0.62)'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(0, 0);
        var pts = [{ x: 0, y: 0 }];
        for (var seg = 1; seg <= 4; seg++) {
          var rad = (b.r * seg) / 4;
          var jitter = Math.sin(run.arcSeed * 19 + arc * 7 + seg * 13) * 0.25;
          var px = Math.cos(baseA + jitter) * rad;
          var py = Math.sin(baseA + jitter) * rad;
          pts.push({ x: px, y: py });
          ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, 0);
        for (var p2 = 1; p2 < pts.length; p2++) ctx.lineTo(pts[p2].x, pts[p2].y);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  function render() {
    if (!ctx || !run) return;
    ctx.save();
    if (run.shakeTimer > 0) {
      ctx.translate((Math.random() * 2 - 1) * run.shakeAmp, (Math.random() * 2 - 1) * run.shakeAmp);
    }

    drawArenaBg();
    drawBeaconsUnderlay();

    // 3-Tier 3D Shockwave Rings
    for (var ri = 0; ri < run.shockwaves.length; ri++) {
      var sw = run.shockwaves[ri];
      if (sw.delay && sw.delay > 0) continue;
      var frac = clamp(sw.life / sw.maxLife, 0, 1);
      ctx.strokeStyle = sw.color || '#34D399';
      ctx.globalAlpha = frac;
      ctx.lineWidth = 1 + frac * (sw.tier === 'floor' ? 7 : 5);
      ctx.beginPath();
      if (sw.tier === 'floor') ctx.ellipse(sw.x, sw.y + 14, sw.r, sw.r * 0.55, 0, 0, Math.PI * 2);
      else ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Pickups
    for (var pi = 0; pi < run.pickups.length; pi++) {
      var pk = run.pickups[pi];
      if (pk.type === 'gold') {
        ctx.fillStyle = '#FACC15';
        ctx.beginPath(); ctx.arc(pk.x, pk.y, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath(); ctx.arc(pk.x - 1.5, pk.y - 1.5, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (pk.type === 'xp') {
        ctx.fillStyle = '#2DD4BF';
        ctx.beginPath(); ctx.moveTo(pk.x, pk.y - 5); ctx.lineTo(pk.x + 5, pk.y); ctx.lineTo(pk.x, pk.y + 5); ctx.lineTo(pk.x - 5, pk.y); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = '#22C55E'; ctx.fillRect(pk.x - 7, pk.y - 7, 14, 14);
        ctx.fillStyle = '#FFFDF8'; ctx.fillRect(pk.x - 2, pk.y - 5, 4, 10); ctx.fillRect(pk.x - 5, pk.y - 2, 10, 4);
      }
    }

    // Bombs, Bots, Boss, Bullets
    for (var bmbI = 0; bmbI < run.bombs.length; bmbI++) {
      ctx.fillStyle = '#C084FC';
      ctx.beginPath(); ctx.arc(run.bombs[bmbI].x, run.bombs[bmbI].y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(run.bombs[bmbI].x - 2, run.bombs[bmbI].y - 2, 3, 0, Math.PI * 2); ctx.fill();
    }
    drawBots();
    drawBoss();

    for (var bi = 0; bi < run.bullets.length; bi++) {
      var bl = run.bullets[bi];
      ctx.fillStyle = bl.color;
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(bl.x, bl.y, bl.r * 0.45, 0, Math.PI * 2); ctx.fill();
    }
    for (var ebi = 0; ebi < run.enemyBullets.length; ebi++) {
      var eb = run.enemyBullets[ebi];
      ctx.fillStyle = eb.color;
      ctx.beginPath(); ctx.arc(eb.x, eb.y, eb.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FFFDF8';
      ctx.beginPath(); ctx.arc(eb.x - 1, eb.y - 1, eb.r * 0.4, 0, Math.PI * 2); ctx.fill();
    }

    // v9.0 Multi-Layer Plasma Trail (ring buffer max 6 behind player ship!)
    if (run.player.trail && run.player.trail.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      for (var ti = 0; ti < run.player.trail.length - 1; ti++) {
        var tFrac = 1 - ti / (run.player.trail.length - 1);
        var p0 = run.player.trail[ti];
        var p1 = run.player.trail[ti + 1];
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = 2 + 9 * tFrac;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1 + 5 * tFrac;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 0.5 + 2 * tFrac;
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      }
      ctx.restore();
    }

    drawPlayerShip();
    drawBeaconsTextOverlay();

    // 3D Flipping Polygon Shatter Debris
    for (var di = 0; di < run.debris.length; di++) {
      var db = run.debris[di];
      var cosF = Math.cos(db.flip);
      ctx.save();
      ctx.globalAlpha = clamp(db.life / db.maxLife, 0, 1);
      ctx.translate(db.x, db.y);
      ctx.rotate(db.rot);
      ctx.scale(1, Math.max(0.18, Math.abs(cosF)));
      ctx.fillStyle = cosF >= 0 ? db.lit : db.dark;
      ctx.beginPath();
      ctx.moveTo(0, -db.size); ctx.lineTo(db.size * 0.9, db.size * 0.8); ctx.lineTo(-db.size * 0.9, db.size * 0.6);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Particles & Floating Texts
    for (var qi = 0; qi < run.particles.length; qi++) {
      var pt = run.particles[qi];
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (var fi = 0; fi < run.floatingTexts.length; fi++) {
      var ft = run.floatingTexts[fi];
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = '900 ' + Math.round(13 * ft.scale) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0F172A'; ctx.fillText(ft.text, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    // v8.1 Dopamine Word-Flash Pill at Shockwave blast center (1.2s, clamped strictly inside 450x800, 0 glow blur)
    for (var wfi = 0; wfi < run.wordFlashes.length; wfi++) {
      var wf = run.wordFlashes[wfi];
      var age = wf.maxLife - wf.life;
      var popScale = age < 0.14 ? (0.78 + (age / 0.14) * 0.30) : age < 0.24 ? (1.08 - ((age - 0.14) / 0.10) * 0.08) : 1.0;
      var alpha = wf.life < 0.28 ? clamp(wf.life / 0.28, 0, 1) : 1.0;
      ctx.save();
      ctx.font = '900 14px system-ui, -apple-system, sans-serif';
      var label = String(wf.text || '');
      if (label.length > 34) label = label.slice(0, 33) + '…';
      var textW = Math.min(390, Math.max(130, ctx.measureText(label).width));
      var pillW = textW + 28;
      var pillH = 34;
      var px = clamp(wf.x, pillW * 0.5 + 10, VIEW_W - pillW * 0.5 - 10);
      var py = clamp(wf.y - age * 14, 174, VIEW_H - 42);
      ctx.globalAlpha = alpha;
      ctx.translate(px, py);
      ctx.scale(popScale, popScale);
      // Bottom 3D ledge
      ctx.fillStyle = '#065F46';
      ctx.fillRect(-pillW * 0.5, -pillH * 0.5 + 3, pillW, pillH);
      // High-contrast body
      ctx.fillStyle = '#0B122B';
      ctx.fillRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH);
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-pillW * 0.5, -pillH * 0.5, pillW, pillH);
      ctx.fillStyle = '#FEF08A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 1);
      ctx.restore();
    }

    // Floating Virtual Joystick visual
    if (joy.active) {
      ctx.strokeStyle = 'rgba(255, 253, 248, 0.35)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(joy.ox, joy.oy, 46, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.beginPath(); ctx.arc(joy.cx, joy.cy, 18, 0, Math.PI * 2); ctx.fill();
    }

    // Top Boss HP Bar
    if (run.boss) {
      var bx = 24, by = 148, bw = VIEW_W - 48, bh = 17;
      var bpct = clamp(run.boss.hp / run.boss.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = run.boss.phase === 2 ? '#EF4444' : run.boss.spec.color;
      ctx.fillRect(bx + 2, by + 2, (bw - 4) * bpct, bh - 4);
      ctx.strokeStyle = '#FFFDF8'; ctx.lineWidth = 1.5; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = '#FFFDF8';
      ctx.font = '900 10px ui-monospace, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('👑 ' + run.boss.name.toUpperCase() + ' (' + Math.ceil(run.boss.hp) + '/' + run.boss.maxHp + ')' + (run.boss.phase === 2 ? ' · P2' : ''), VIEW_W / 2, by + bh / 2);
    }

    // Center Turn/Boss Banner
    if (run.bannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = clamp(run.bannerTimer, 0, 1);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.fillRect(24, 340, VIEW_W - 48, 70);
      ctx.strokeStyle = '#FDE047'; ctx.lineWidth = 2.5; ctx.strokeRect(24, 340, VIEW_W - 48, 70);
      ctx.fillStyle = '#FDE047'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(run.bannerText, VIEW_W / 2, 366);
      ctx.fillStyle = '#FFFDF8'; ctx.font = '700 11.5px ui-monospace, monospace';
      ctx.fillText(run.bannerSub, VIEW_W / 2, 392);
      ctx.restore();
    }

    if (run.screenFlash > 0) {
      ctx.fillStyle = run.screenFlashColor;
      ctx.globalAlpha = run.screenFlash * 0.42;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function loop(nowMs) {
    if (mode === 'IDLE') return;
    var dt = Math.min((nowMs - lastTimeMs) / 1000, 0.05);
    lastTimeMs = nowMs;
    if (mode === 'PLAYING') update(dt);
    render();
    rafId = window.requestAnimationFrame(loop);
  }

  // ==================== FLOATING JOYSTICK + CONTROLS ====================
  function getCanvasPoint(clientX, clientY) {
    var rect = dom.canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  function bindEvents() {
    if (dom.canvas) {
      dom.canvas.addEventListener('pointerdown', function (e) {
        if (mode !== 'PLAYING' || !run) return;
        AudioSys.unlock();
        var pt = getCanvasPoint(e.clientX, e.clientY);
        if (pt.y < 142) return;
        joy.active = true;
        joy.id = e.pointerId;
        joy.ox = pt.x; joy.oy = pt.y;
        joy.cx = pt.x; joy.cy = pt.y;
        joy.dx = 0; joy.dy = 0;
        try { dom.canvas.setPointerCapture(e.pointerId); } catch (_e) {}
      });

      dom.canvas.addEventListener('pointermove', function (e) {
        if (!joy.active || e.pointerId !== joy.id || mode !== 'PLAYING') return;
        var pt = getCanvasPoint(e.clientX, e.clientY);
        var vx = pt.x - joy.ox, vy = pt.y - joy.oy;
        var maxR = 46;
        var len = Math.hypot(vx, vy) || 1;
        var clamped = Math.min(len, maxR);
        joy.cx = joy.ox + (vx / len) * clamped;
        joy.cy = joy.oy + (vy / len) * clamped;
        joy.dx = (vx / len) * (clamped / maxR);
        joy.dy = (vy / len) * (clamped / maxR);
      });

      var endJoy = function (e) {
        if (joy.active && (e.pointerId === undefined || e.pointerId === joy.id)) {
          joy.active = false; joy.id = null; joy.dx = 0; joy.dy = 0;
        }
      };
      dom.canvas.addEventListener('pointerup', endJoy);
      dom.canvas.addEventListener('pointercancel', endJoy);
    }

    if (dom.btnReplay) dom.btnReplay.addEventListener('click', function () {
      AudioSys.unlock();
      if (run && run.activeWord) AudioSys.speakWord(run.activeWord.word);
    });
    if (dom.btnSilent) dom.btnSilent.addEventListener('click', function () { if (callbacks && callbacks.toggleSilent) callbacks.toggleSilent(); });
    if (dom.btnHard) dom.btnHard.addEventListener('click', function () { if (callbacks && callbacks.toggleHard) callbacks.toggleHard(); });
    if (dom.btnPause) dom.btnPause.addEventListener('click', pauseGame);
    if (dom.btnResume) dom.btnResume.addEventListener('click', resumeGame);
    if (dom.btnPauseRestart) dom.btnPauseRestart.addEventListener('click', function () { start(activeLevel, vocabData); });
    if (dom.btnPauseHub) dom.btnPauseHub.addEventListener('click', function () { if (callbacks && callbacks.returnToHub) callbacks.returnToHub('games'); });

    if (dom.btnReroll) {
      dom.btnReroll.addEventListener('click', function () {
        if (run.rerolledThisLevel) return;
        Ads.showRewarded('reroll', function (res) {
          if (res.rewarded) {
            run.rerolledThisLevel = true;
            run.currentSkillOffer = buildSkillOffer();
            renderSkillOffer();
            showToast('↻ Đã đổi 3 kỹ năng mới!', 1400);
          } else showToast('Đang Offline — không thể đổi kỹ năng.', 1500);
        });
      });
    }
    if (dom.btnReviveAd) {
      dom.btnReviveAd.addEventListener('click', function () {
        Ads.showRewarded('revive', function (res) {
          if (res.rewarded) performRevive();
          else { showToast('Mất mạng — chuyển sang tổng kết.', 1500); finalizeGameOver(); }
        });
      });
    }
    if (dom.btnReviveSkip) dom.btnReviveSkip.addEventListener('click', finalizeGameOver);

    if (dom.btnDoubleGold) {
      dom.btnDoubleGold.addEventListener('click', function () {
        if (!run || run.doubleGoldClaimed || run.goldEarned <= 0) return;
        Ads.showRewarded('double_gold', function (res) {
          if (res.rewarded) {
            run.doubleGoldClaimed = true;
            Storage.addGold(run.goldEarned);
            run.goldEarned *= 2;
            if (dom.goGold) dom.goGold.textContent = '+' + run.goldEarned;
            dom.btnDoubleGold.disabled = true;
            dom.btnDoubleGold.textContent = '✓ Đã nhận x2 Vàng';
            if (callbacks && callbacks.onProgressChange) callbacks.onProgressChange();
            showToast('🪙 Đã nhân đôi Vàng trận này!', 1500);
          } else showToast('Đang Offline — không thể xem quảng cáo.', 1500);
        });
      });
    }

    if (dom.btnGoReplay) dom.btnGoReplay.addEventListener('click', function () { start(activeLevel, vocabData); });
    if (dom.btnGoBlitz) dom.btnGoBlitz.addEventListener('click', function () { if (callbacks && callbacks.switchGame) callbacks.switchGame('flash_blitz'); });
    if (dom.btnGoHangar) dom.btnGoHangar.addEventListener('click', function () { if (callbacks && callbacks.openHangar) callbacks.openHangar(); });
    if (dom.btnGoHub) dom.btnGoHub.addEventListener('click', function () { if (callbacks && callbacks.returnToHub) callbacks.returnToHub('games'); });
  }

  function pauseGame() {
    if (mode !== 'PLAYING' || !run) return;
    mode = 'PAUSED';
    keys.up = keys.down = keys.left = keys.right = false;
    joy.active = false;
    AudioSys.stopSpeech();
    if (dom.pauseSummary) {
      dom.pauseSummary.textContent = activeLevel + ' · ' + activePlane.name + ' · Turn ' + run.turn + ' · Điểm ' + run.score + ' · 🪙+' + run.goldEarned;
    }
    if (dom.pauseSkills) {
      var list = CFG.BALANCE.skills.filter(function (s) { return (run.skills[s.id] || 0) > 0; });
      dom.pauseSkills.innerHTML = list.length
        ? list.map(function (s) { return '<span class="skill-chip mono">' + s.icon + ' ' + s.name + ' Lv.' + run.skills[s.id] + '</span>'; }).join('')
        : 'Chưa có kỹ năng nào';
    }
    setModal(dom.screenPause, true);
  }

  function resumeGame() {
    if (mode !== 'PAUSED') return;
    setModal(dom.screenPause, false);
    mode = 'PLAYING';
    lastTimeMs = performance.now();
  }

  function handleKeyDown(e) {
    if (mode === 'IDLE') return;
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (mode === 'PLAYING') pauseGame();
      else if (mode === 'PAUSED') resumeGame();
      return;
    }
    if (e.code === 'Space' && mode === 'PLAYING') {
      e.preventDefault();
      if (run && run.activeWord) AudioSys.speakWord(run.activeWord.word);
      return;
    }
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
  }

  function handleKeyUp(e) {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
  }

  function handleBlur() {
    keys.up = keys.down = keys.left = keys.right = false;
    joy.active = false;
    if (mode === 'PLAYING') pauseGame();
  }

  function init(cbs) {
    if (initialized) return;
    callbacks = cbs || {};
    cacheDom();
    setupCanvas();
    bindEvents();
    initialized = true;
  }

  function start(levelId, data) {
    if (!initialized) init(callbacks);
    stop();
    activeLevel = levelId || Storage.getState().activeLevel || 'A1';
    cefrSpec = CFG.getCefrSpec(activeLevel);
    vocabData = data || window.VOCAB_CEFR_FALLBACK;
    var st = Storage.getState();
    levelAllWords = Vocab.getLevelWords(vocabData, activeLevel, Storage.getUnlockedTier(activeLevel));
    var poolInfo = Vocab.buildSmartWordPool(vocabData, activeLevel, st.poolMode, st);
    wordPool = poolInfo.words.length ? poolInfo.words : levelAllWords;

    run = createRun();
    hideAllModals();
    if (dom.hudOverlay) dom.hudOverlay.classList.remove('hidden');
    if (dom.vocabFeedback) dom.vocabFeedback.classList.add('hidden');
    syncSettingsUi();
    renderVocabCard();
    updateHudDom();
    showCenterBanner('TURN 1 · ĐỢT 1/2', activePlane.name.toUpperCase() + ' · DI CHUYỂN 360° & HẠ BOSS!', 1.7);

    mode = 'PLAYING';
    lastTimeMs = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }

  function stop() {
    mode = 'IDLE';
    if (rafId) { window.cancelAnimationFrame(rafId); rafId = null; }
    keys.up = keys.down = keys.left = keys.right = false;
    joy.active = false;
    AudioSys.stopSpeech();
    hideAllModals();
  }

  function getDebugState() {
    if (!run) return { mode: mode, run: null };
    return {
      mode: mode,
      turn: run.turn,
      subWave: run.subWave,
      turnPhase: run.turnPhase,
      planeId: activePlane.id,
      hp: run.player.hp,
      maxHp: run.player.maxHp,
      shield: run.player.shield,
      enemyCount: run.enemies.length,
      beaconCount: run.beacons.length,
      boss: run.boss ? { id: run.boss.id, name: run.boss.name, hp: run.boss.hp, maxHp: run.boss.maxHp, phase: run.boss.phase } : null,
      score: run.score,
      goldEarned: run.goldEarned,
    };
  }

  window.EchoSurvivorGame = {
    init: init,
    start: start,
    stop: stop,
    isActive: function () { return mode !== 'IDLE'; },
    syncSettingsUi: syncSettingsUi,
    handleKeyDown: handleKeyDown,
    handleKeyUp: handleKeyUp,
    handleBlur: handleBlur,
    getDebugState: getDebugState,
  };
})();
