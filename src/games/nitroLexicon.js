(function () {
  'use strict';

  var CFG = window.ECHO_CONFIG;
  var Storage = window.EchoStorage;
  var AudioSys = window.EchoAudio;
  var Ads = window.AdManager;
  var Vocab = window.VocabCefrLoader;

  var VIEW_W = 450;
  var VIEW_H = 800;
  var PX_PER_M = 12;
  var BASE_GROUND_Y = 530;

  var dom = {};
  var ctx = null;
  var initialized = false;
  var callbacks = null;

  var mode = 'IDLE'; // 'IDLE' | 'PLAYING' | 'PAUSED' | 'REVIVE' | 'GAMEOVER'
  var rafId = null;
  var lastTimeMs = 0;

  var activeLevel = 'A1';
  var activeMap = CFG.getHillMapById('countryside');
  var activeVehicle = CFG.getHillVehicleById('jeep');
  var vehParts = { engine: 1, suspension: 1, tires: 1, fuel: 1 };
  var vocabData = null;
  var vocabList = [];
  var run = null;

  // Multi-touch safe pedal tracking using Set of pointerIds + keyboard flags
  var activeGasPointers = new Set();
  var activeBrakePointers = new Set();
  var keyInput = { gas: false, brake: false };

  var cachedSkyMapId = null;
  var cachedSkyGrad = null;

  function isGasPressed() {
    return keyInput.gas || activeGasPointers.size > 0;
  }

  function isBrakePressed() {
    return keyInput.brake || activeBrakePointers.size > 0;
  }

  function clearAllInputs() {
    keyInput.gas = false;
    keyInput.brake = false;
    activeGasPointers.clear();
    activeBrakePointers.clear();
    if (dom.btnGas) dom.btnGas.classList.remove('pressed');
    if (dom.btnBrake) dom.btnBrake.classList.remove('pressed');
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function normalizeAngle(a) {
    var x = a % (Math.PI * 2);
    if (x > Math.PI) x -= Math.PI * 2;
    if (x < -Math.PI) x += Math.PI * 2;
    return x;
  }

  function hashFrac(cell, seed) {
    var h = Math.sin(cell * 127.1 + seed * 311.7) * 43758.5453;
    return h - Math.floor(h);
  }

  function getVehArt(vid) {
    var v7 = CFG.V7_GRAPHICS && CFG.V7_GRAPHICS.hillClimb && CFG.V7_GRAPHICS.hillClimb.vehicles;
    return (v7 && v7[vid]) || (v7 && v7.jeep) || {
      paint: ['#FF6B6B', '#DC2626', '#7F1D1D'], bevelHi: '#FCA5A5', bevelLo: '#450A0A',
      coil: '#FACC15', wheelR: 16, lugs: 12, rearX: -28, frontX: 28,
      seat: [-8, -12], shoulder: [-8, -24], handle: [10, -14], helmetR: 9.5, liftY: 0,
    };
  }

  function getMapArt(mid) {
    var v7 = CFG.V7_GRAPHICS && CFG.V7_GRAPHICS.hillClimb && CFG.V7_GRAPHICS.hillClimb.maps;
    return (v7 && v7[mid]) || (v7 && v7.countryside);
  }

  function getV8Art() {
    return CFG.V8_DETAIL_ART;
  }

  // ==================== SINGLE SOURCE OF TRUTH: DRIVER HEAD LOCAL & WORLD ====================
  function getDriverHeadLocal(vehicleId, bodyLean, headTilt) {
    var art = getVehArt(vehicleId);
    var lean = Number(bodyLean) || 0;
    var tilt = Number(headTilt) || 0;
    var sx = art.seat[0];
    var sy = art.seat[1];
    var torsoLen = Math.hypot(art.shoulder[0] - sx, art.shoulder[1] - sy) || 13;
    var shoulderX = sx + Math.sin(lean) * torsoLen;
    var shoulderY = sy - Math.cos(lean) * torsoLen;
    var headLocalX = shoulderX + Math.sin(tilt) * 11;
    var headLocalY = shoulderY - Math.cos(tilt) * 11;
    return {
      seatX: sx,
      seatY: sy,
      shoulderX: shoulderX,
      shoulderY: shoulderY,
      handleX: art.handle[0],
      handleY: art.handle[1],
      headLocalX: headLocalX,
      headLocalY: headLocalY,
      helmetR: art.helmetR || 9.5,
    };
  }

  function computeHeadWorld(vehicleId, carX, carY, carAngle, bodyLean, headTilt) {
    var local = getDriverHeadLocal(vehicleId, bodyLean, headTilt);
    var cosA = Math.cos(carAngle);
    var sinA = Math.sin(carAngle);
    return {
      local: local,
      x: carX + local.headLocalX * cosA - local.headLocalY * sinA,
      y: carY + local.headLocalX * sinA + local.headLocalY * cosA,
      helmetR: local.helmetR,
    };
  }

  function showToast(msg, ms) {
    if (callbacks && callbacks.showToast) callbacks.showToast(msg, ms);
  }

  function cacheDom() {
    dom.canvas = document.getElementById('nitro-canvas');
    dom.fuelFill = document.getElementById('nitro-fuel-fill');
    dom.fuelText = document.getElementById('nitro-fuel-text');
    dom.distLabel = document.getElementById('nitro-dist-label');
    dom.speedLabel = document.getElementById('nitro-speed-label');
    dom.comboBadge = document.getElementById('nitro-combo-badge');
    dom.goldVal = document.getElementById('nitro-gold-val');
    dom.btnPause = document.getElementById('nitro-btn-pause');

    dom.vocabWord = document.getElementById('nitro-vocab-word');
    dom.vocabSub = document.getElementById('nitro-vocab-sub');
    dom.vocabFeedback = document.getElementById('nitro-vocab-feedback');
    dom.btnReplay = document.getElementById('nitro-btn-replay');
    dom.btnSilent = document.getElementById('nitro-btn-silent');
    dom.btnHard = document.getElementById('nitro-btn-hard');

    dom.btnBrake = document.getElementById('nitro-btn-brake');
    dom.btnGas = document.getElementById('nitro-btn-gas');

    dom.screenPause = document.getElementById('nitro-screen-pause');
    dom.pauseSummary = document.getElementById('nitro-pause-summary');
    dom.btnResume = document.getElementById('nitro-btn-resume');
    dom.btnPauseRestart = document.getElementById('nitro-btn-pause-restart');
    dom.btnPauseHub = document.getElementById('nitro-btn-pause-hub');

    dom.screenRevive = document.getElementById('nitro-screen-refuel');
    dom.reviveTitle = document.getElementById('nitro-refuel-title');
    dom.reviveStats = document.getElementById('nitro-refuel-stats');
    dom.reviveVocabBox = document.getElementById('nitro-revive-vocab-box');
    dom.reviveWord = document.getElementById('nitro-revive-word');
    dom.reviveSpeak = document.getElementById('nitro-revive-speak');
    dom.reviveOpt0 = document.getElementById('nitro-revive-opt-0');
    dom.reviveOpt1 = document.getElementById('nitro-revive-opt-1');
    dom.reviveFeedback = document.getElementById('nitro-revive-feedback');
    dom.btnReviveAd = document.getElementById('nitro-btn-refuel-ad');
    dom.btnReviveSkip = document.getElementById('nitro-btn-refuel-skip');

    dom.screenGameOver = document.getElementById('nitro-screen-gameover');
    dom.goBadges = document.getElementById('nitro-go-badges');
    dom.goDist = document.getElementById('nitro-go-dist');
    dom.goBest = document.getElementById('nitro-go-best');
    dom.goScore = document.getElementById('nitro-go-score');
    dom.goCombo = document.getElementById('nitro-go-combo');
    dom.goFlips = document.getElementById('nitro-go-words');
    dom.goGold = document.getElementById('nitro-go-gold');
    dom.goWordsReview = document.getElementById('nitro-go-words-review');
    dom.btnDoubleGold = document.getElementById('nitro-btn-double-gold');
    dom.btnGoReplay = document.getElementById('nitro-btn-go-replay');
    dom.btnGoGarage = document.getElementById('nitro-btn-go-garage');
    dom.btnGoExam = document.getElementById('nitro-btn-go-exam');
    dom.btnGoGrid = document.getElementById('nitro-btn-go-grid');
    dom.btnGoHub = document.getElementById('nitro-btn-go-hub');
  }

  function setupCanvas() {
    if (!dom.canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    dom.canvas.width = VIEW_W * dpr;
    dom.canvas.height = VIEW_H * dpr;
    ctx = dom.canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cachedSkyMapId = null;
  }

  function setModal(el, show) {
    if (!el) return;
    el.classList.toggle('hidden', !show);
    el.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  function hideAllModals() {
    setModal(dom.screenPause, false);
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
  }

  function getMetaLevel(id) {
    var st = Storage.getState();
    return (st.upgrades && st.upgrades[id]) || 0;
  }

  // ==================== v8.1 3-STAGE BALANCED TERRAIN (0-160m SMOOTH -> 160-300m SKILL -> 300m+ WALL) ====================
  function terrainYForMap(mapSpec, worldX) {
    if (worldX < 220) return BASE_GROUND_Y;
    var distM = Math.max(0, (worldX - 120) / PX_PER_M);
    // Smooth warm-up ramp across 0..160m so players cruise comfortably & collect coins early
    var ramp = clamp((worldX - 220) / (160 * PX_PER_M), 0, 1);

    var progScale = 0.85 + Math.min(1.0, distM / 380);
    var slopeScale = mapSpec.slopeScale || 1.0;
    var bumpiness = mapSpec.bumpiness || 1.0;
    var amp = mapSpec.hillAmp * slopeScale * ramp * progScale;
    var f = mapSpec.hillFreq;

    var s1 = Math.sin(worldX * f);
    var h1 = s1 * amp;
    // Sharp crests fade in smoothly after 100m -> full intensity in 160-300m+ skill zone
    var crestFade = clamp((distM - 100) / 80, 0, 1);
    var sharpCrest = (s1 >= 0 ? 1 : -1) * Math.pow(Math.abs(s1), 1.45) * (amp * 0.26 * crestFade);
    var h2 = Math.sin(worldX * f * 2.25 + 1.1) * (amp * 0.30 * bumpiness);
    var h3 = Math.cos(worldX * f * 0.55 + 0.6) * (amp * 0.36);

    var extra = 0;
    if (mapSpec.id === 'canyon') extra = Math.sin(worldX * f * 3.15) * (amp * 0.20 * bumpiness);
    else if (mapSpec.id === 'desert') extra = Math.cos(worldX * f * 2.65) * (amp * 0.24 * bumpiness);
    else if (mapSpec.id === 'arctic') extra = Math.sin(worldX * f * 2.95 + 0.5) * (amp * 0.22 * bumpiness);
    else if (mapSpec.id === 'moon') extra = -Math.pow(Math.abs(Math.sin(worldX * f * 1.45)), 0.72) * (amp * 0.46 * bumpiness);

    return BASE_GROUND_Y - (h1 + sharpCrest + h2 + h3 + extra);
  }

  function terrainY(worldX) {
    return terrainYForMap(activeMap, worldX);
  }

  function terrainSlope(worldX) {
    return clamp((terrainY(worldX + 6) - terrainY(worldX - 6)) / 12, -1.04, 1.04);
  }

  function createWeatherParticles() {
    var arr = [];
    var count = activeMap.weather === 'space' ? 54 : activeMap.weather === 'snow' ? 46 : 12;
    for (var i = 0; i < count; i++) {
      var near = i % 2 === 0;
      arr.push({
        x: Math.random() * VIEW_W,
        y: Math.random() * (activeMap.weather === 'snow' ? VIEW_H : 420),
        r: activeMap.weather === 'space' ? (near ? 1.7 : 1.0) : (near ? 2.6 : 1.5),
        spd: activeMap.weather === 'snow' ? (near ? 74 : 34) : (18 + Math.random() * 28),
        near: near,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return arr;
  }

  function createRun() {
    var st = Storage.getState();
    var hc = st.hillClimb || {};
    activeMap = CFG.getHillMapById(hc.activeMapId || 'countryside');
    activeVehicle = CFG.getHillVehicleById(hc.activeVehicleId || 'jeep');
    var pUpg = (hc.upgrades && hc.upgrades[activeVehicle.id]) || { engine: 1, suspension: 1, tires: 1, fuel: 1 };
    vehParts = {
      engine: pUpg.engine || 1,
      suspension: pUpg.suspension || 1,
      tires: pUpg.tires || 1,
      fuel: pUpg.fuel || 1,
    };

    var art = getVehArt(activeVehicle.id);
    var startX = 120;
    var wheelDrop = 14 + (art.liftY || 0);
    var startY = terrainY(startX) - art.wheelR - wheelDrop;

    var hs = activeMap.hazardSpec || { startM: 130 };
    var os = activeMap.obstacleSpec || { startM: 85 };

    var r = {
      elapsed: 0,
      camX: 0,
      camY: 0,
      maxWorldX: startX,
      distM: 0,
      score: 0,
      goldEarned: 0,
      goldCommitted: false,
      doubleGoldClaimed: false,
      reviveUsed: false,
      failReason: '', // 'fuel' | 'flip'

      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      prevVx: 0,
      prevRearX: startX + art.rearX,
      prevRearY: startY + wheelDrop + art.wheelR,
      angle: 0,
      angVel: 0,
      wheelSpin: 0,
      grounded: true,
      compressL: 0,
      compressR: 0,
      bodyLean: 0,
      headTilt: 0,
      reviveGrace: 0,
      headScrapeTimer: 0,
      activeHazardType: null,
      activeAlertKey: null,
      highLoad: false,
      sinkVisualPx: 0,
      nitroTimer: 0,
      nextArchM: (CFG.V9_SPEC && CFG.V9_SPEC.vocabArch.spacingM) || 140,
      vocabArches: [],
      reviveQuiz: null,
      encounteredWords: [],
      archesPassedCount: 0,

      fuel: 100,
      fuelMaxSec: (activeVehicle.fuelSec || 23) * (1 + (vehParts.fuel - 1) * 0.18 + getMetaLevel('resonance_amp') * 0.05),
      emptyStopTimer: 0,

      airTimer: 0,
      airSpinAccum: 0,
      flipsCount: 0,
      airTimeCount: 0,
      bestAirSec: 0,

      coins: [],
      fuelCans: [],
      hazardZones: [],
      bumpObstacles: [],
      warningSigns: [],
      tireTracks: [],
      sparks: [],

      nextCoinX: 280,
      nextFuelM: (activeMap.fuelGapMin || activeMap.fuelSpacingM || 115),
      nextHazardM: hs.startM || 130,
      nextObstacleM: os.startM || 85,
      nextObstacleIdx: 0,
      nextPassiveWordM: 120,
      lastWord: null,
      wordIdx: 0,
      feedbackTimer: 0,

      weather: createWeatherParticles(),
      particles: [],
      floatingTexts: [],
      shakeTimer: 0,
      shakeAmp: 0,
    };

    populateWorldAhead(r);
    return r;
  }

  // v8.2 Smart Valley/Flat Placement: never spawn mud/quicksand/ice on steep uphills!
  function findGentleHazardStart(baseStartX, lenPx) {
    var bestX = baseStartX;
    var bestScore = Infinity;
    for (var step = 0; step <= 16; step++) {
      var candX = baseStartX + step * 35;
      var steepestUp = 0; // negative terrainSlope = uphill in canvas Y-down coords
      var sumAbs = 0;
      var maxAbs = 0;
      var samples = 7;
      for (var s = 0; s < samples; s++) {
        var sx = candX + (lenPx * s) / (samples - 1);
        var sl = terrainSlope(sx);
        if (sl < steepestUp) steepestUp = sl;
        var a = Math.abs(sl);
        sumAbs += a;
        if (a > maxAbs) maxAbs = a;
      }
      var avgAbs = sumAbs / samples;
      // Ideal valley/flat/gentle zone: no steep uphill (< -0.22) and gentle overall slope
      if (steepestUp >= -0.22 && maxAbs <= 0.22) {
        return candX;
      }
      var score = Math.max(0, -steepestUp) * 2.2 + avgAbs;
      if (score < bestScore) {
        bestScore = score;
        bestX = candX;
      }
    }
    return bestX;
  }

  function populateWorldAhead(r, forcedHorizonX) {
    var horizonX = forcedHorizonX || (r.x + VIEW_W + 760);
    var hs = activeMap.hazardSpec;
    var os = activeMap.obstacleSpec;
    var leadPx = (getV8Art() && getV8Art().warningSign.leadDistPx) || 115;

    // 1. v8.2 Surface Hazard Zones FIRST (smart valley/flat placement, zero steep-slope softlocks!)
    if (hs) {
      while (r.nextHazardM * PX_PER_M + 120 < horizonX) {
        var rawStartX = r.nextHazardM * PX_PER_M + 120;
        var lenM = hs.lenMinM + hashFrac(r.nextHazardM, 17) * (hs.lenMaxM - hs.lenMinM);
        var lenPx = lenM * PX_PER_M;
        var startX = findGentleHazardStart(rawStartX, lenPx);
        var endX = startX + lenPx;
        r.hazardZones.push({
          type: hs.type,
          startX: startX,
          endX: endX,
          gripMult: hs.gripMult,
          dragMult: hs.dragMult,
          sinkPx: hs.sinkPx || 0,
          alertKey: hs.alertKey || 'mud',
        });
        r.warningSigns.push({ x: startX - leadPx, signType: hs.signType || 'mud' });
        var hGap = hs.gapMinM + hashFrac(r.nextHazardM, 31) * (hs.gapMaxM - hs.gapMinM);
        r.nextHazardM = Math.max(r.nextHazardM + Math.round(lenM + hGap), Math.round((endX - 120) / PX_PER_M + hGap));
      }
    }

    // 2. v8.2 Hard Bump Obstacles SECOND (always >= 50px clear of every Hazard Zone!)
    if (os) {
      while (r.nextObstacleM * PX_PER_M + 120 < horizonX) {
        var ox = r.nextObstacleM * PX_PER_M + 120;
        for (var hi = 0; hi < r.hazardZones.length; hi++) {
          var hz = r.hazardZones[hi];
          if (ox >= hz.startX - 50 && ox <= hz.endX + 50) {
            ox = hz.endX + 55;
          }
        }
        var oType = (os.altType && r.nextObstacleIdx % 2 === 1) ? os.altType : os.type;
        r.nextObstacleIdx += 1;
        r.bumpObstacles.push({
          type: oType,
          x: ox,
          width: os.width,
          height: os.height,
          bounceVy: os.bounceVy,
          pitchKick: os.pitchKick,
          slowRatio: os.slowRatio,
          hit: false,
          cooldown: 0,
        });
        if (r.nextObstacleIdx % 2 === 1) {
          r.warningSigns.push({ x: ox - leadPx, signType: os.signType || 'rock' });
        }
        var oGap = os.gapMinM + hashFrac(r.nextObstacleM, 43) * (os.gapMaxM - os.gapMinM);
        r.nextObstacleM = Math.max(r.nextObstacleM + Math.round(oGap), Math.round((ox - 120) / PX_PER_M + oGap));
      }
    }

    // 3. Red Fuel Cans THIRD (never overlap hard bumpObstacles!)
    var gapMin = activeMap.fuelGapMin || activeMap.fuelSpacingM || 115;
    var gapMax = activeMap.fuelGapMax || gapMin;
    while (r.nextFuelM * PX_PER_M + 120 < horizonX) {
      var fx = r.nextFuelM * PX_PER_M + 120;
      for (var oi = 0; oi < r.bumpObstacles.length; oi++) {
        if (Math.abs(fx - r.bumpObstacles[oi].x) < 46) {
          fx = r.bumpObstacles[oi].x + 52;
        }
      }
      r.fuelCans.push({ x: fx, y: terrainY(fx) - 24, taken: false });
      r.nextFuelM += Math.round(gapMin + Math.random() * Math.max(0, gapMax - gapMin));
    }

    // 4. Coins (denser clusters in 0-160m warm-up zone so players farm Gold smoothly early!)
    var warmupEndX = 120 + 160 * PX_PER_M;
    while (r.nextCoinX < horizonX) {
      var inWarmup = r.nextCoinX < warmupEndX;
      var groupLen = inWarmup ? (5 + Math.floor(Math.random() * 2)) : (4 + Math.floor(Math.random() * 3));
      var baseVal = Math.random() < (inWarmup ? 0.28 : 0.2) ? 15 : 5;
      var lift = Math.random() < 0.35 ? 46 : 24;
      for (var i = 0; i < groupLen; i++) {
        var cx = r.nextCoinX + i * 32;
        var cy = terrainY(cx) - lift - Math.sin((i / Math.max(1, groupLen - 1)) * Math.PI) * 16;
        r.coins.push({ x: cx, y: cy, val: baseVal, taken: false });
      }
      r.nextCoinX += groupLen * 32 + (inWarmup ? (110 + Math.random() * 65) : (170 + Math.random() * 140));
    }

    // 5. v9.0 Roadside 3D Vocab Arches every 140m (ZERO PAUSE! Drive right through!)
    var archSpacing = (CFG.V9_SPEC && CFG.V9_SPEC.vocabArch.spacingM) || 140;
    while (r.nextArchM * PX_PER_M + 120 < horizonX) {
      var ax = r.nextArchM * PX_PER_M + 120;
      var wObj = vocabList.length ? vocabList[(r.wordIdx++) % vocabList.length] : null;
      if (wObj) {
        r.vocabArches.push({
          x: ax,
          wordObj: wObj,
          passed: false,
          flashTimer: 0,
        });
      }
      r.nextArchM += archSpacing;
    }
  }

  function recordEncounteredWord(w) {
    if (!run || !w || !w.id) return;
    run.encounteredWords = run.encounteredWords.filter(function (x) { return x.id !== w.id; });
    run.encounteredWords.unshift(w);
    if (run.encounteredWords.length > 6) run.encounteredWords.length = 6;
  }

  function pickNextSrsWord() {
    if (!vocabList.length) return null;
    var st = Storage.getState();
    var poolInfo = Vocab.buildSmartWordPool(vocabData || window.VOCAB_CEFR_FALLBACK, activeLevel, st.poolMode, st);
    var weak = poolInfo.priorityWeakWords || [];
    if (weak.length > 0 && Math.random() < 0.65) {
      return weak[run.wordIdx++ % weak.length];
    }
    var src = poolInfo.words.length ? poolInfo.words : vocabList;
    return src[run.wordIdx++ % src.length];
  }

  function triggerPassiveVocab() {
    var w = pickNextSrsWord();
    if (!w) return;
    run.lastWord = w;
    recordEncounteredWord(w);
    var mean = String(w.meaningVi || w.correct || '');
    if (dom.vocabWord) dom.vocabWord.textContent = String(w.word || '').toUpperCase() + (w.phonetic ? '  ' + w.phonetic : '');
    if (dom.vocabSub) dom.vocabSub.textContent = '📖 Ôn nhanh: ' + mean + ' · ' + activeMap.name;
    AudioSys.speakWord(w.word);
  }

  // ==================== v9.0 ZERO-INTERRUPT FREE VOCAB REVIVE (ONLY ON REVIVE MODAL) ====================
  function setupReviveVocabQuiz() {
    if (!run || !dom.reviveVocabBox) return;
    var w = (run.encounteredWords && run.encounteredWords.length) ? run.encounteredWords[0] : pickNextSrsWord();
    if (!w) {
      dom.reviveVocabBox.classList.add('hidden');
      run.reviveQuiz = null;
      return;
    }
    var correctMean = String(w.meaningVi || w.correct || '');
    var distMean = (Array.isArray(w.distractors) && w.distractors.length)
      ? String(w.distractors[Math.floor(Math.random() * w.distractors.length)])
      : 'nghỉ ngơi';
    if (!distMean || distMean.toLowerCase() === correctMean.toLowerCase()) {
      for (var i = 0; i < vocabList.length; i++) {
        var cand = String(vocabList[i].meaningVi || vocabList[i].correct || '');
        if (cand && cand.toLowerCase() !== correctMean.toLowerCase()) { distMean = cand; break; }
      }
    }
    var opts = Math.random() < 0.5
      ? [{ label: correctMean, correct: true }, { label: distMean, correct: false }]
      : [{ label: distMean, correct: false }, { label: correctMean, correct: true }];

    run.reviveQuiz = { word: w, options: opts, locked: false };
    dom.reviveVocabBox.classList.remove('hidden');
    if (dom.reviveWord) dom.reviveWord.textContent = String(w.word || '').toUpperCase() + (w.phonetic ? ' ' + w.phonetic : '');
    if (dom.reviveOpt0) { dom.reviveOpt0.textContent = opts[0].label; dom.reviveOpt0.disabled = false; }
    if (dom.reviveOpt1) { dom.reviveOpt1.textContent = opts[1].label; dom.reviveOpt1.disabled = false; }
    if (dom.reviveFeedback) dom.reviveFeedback.classList.add('hidden');
    AudioSys.speakWord(w.word);
  }

  function handleReviveVocabPick(idx) {
    if (!run || !run.reviveQuiz || run.reviveQuiz.locked || mode !== 'REVIVE') return;
    AudioSys.unlock();
    run.reviveQuiz.locked = true;
    var opt = run.reviveQuiz.options[idx];
    var w = run.reviveQuiz.word;
    if (dom.reviveOpt0) dom.reviveOpt0.disabled = true;
    if (dom.reviveOpt1) dom.reviveOpt1.disabled = true;

    if (opt && opt.correct) {
      Storage.recordWordOutcome(w.id, true);
      if (AudioSys.haptic) AudioSys.haptic('correct');
      performRevive();
      showToast('⚡ Đúng "' + String(w.word || '').toUpperCase() + '"! Hồi sinh miễn phí + đầy 100% xăng!', 2000);
    } else {
      Storage.recordWordOutcome(w.id, false);
      AudioSys.sfxWrongBeacon();
      if (dom.reviveFeedback) {
        dom.reviveFeedback.textContent = '✕ Đáp án đúng: ' + String(w.meaningVi || w.correct || '') + ' (Có thể bấm Xem Ad Hồi sinh bên dưới)';
        dom.reviveFeedback.classList.remove('hidden');
      }
    }
  }

  function addFloat(x, y, text, color, scale) {
    if (!run) return;
    if (run.floatingTexts.length >= 22) run.floatingTexts.shift();
    run.floatingTexts.push({
      x: x, y: y, vy: -54, text: text, color: color || '#FEF08A',
      scale: scale || 1, life: 1.0, maxLife: 1.0,
    });
  }

  function spawnParticles(x, y, color, count, spd, lifeSec, rMin, rMax) {
    if (!run) return;
    var maxP = 95;
    for (var i = 0; i < count; i++) {
      if (run.particles.length >= maxP) run.particles.shift();
      var a = Math.random() * Math.PI * 2;
      var s = 28 + Math.random() * (spd || 130);
      var life = lifeSec || (0.3 + Math.random() * 0.25);
      var r0 = rMin || 2;
      var r1 = rMax || 5;
      run.particles.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 28,
        r: r0 + Math.random() * (r1 - r0), color: color, life: life, maxLife: life,
      });
    }
  }

  function spawnSparks(x, y, count) {
    if (!run) return;
    var cols = ['#FFFFFF', '#FACC15', '#F97316'];
    for (var i = 0; i < count; i++) {
      if (run.sparks.length >= 36) run.sparks.shift();
      var a = -Math.PI * 0.15 - Math.random() * Math.PI * 0.7;
      var s = 110 + Math.random() * 190;
      var life = 0.24 + Math.random() * 0.14;
      run.sparks.push({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        color: cols[i % cols.length], life: life, maxLife: life,
      });
    }
  }

  function addTireTrack(x1, y1, x2, y2, surfaceType) {
    if (!run) return;
    var maxT = 28;
    if (run.tireTracks.length >= maxT) run.tireTracks.shift();
    var col = surfaceType === 'mud' ? 'rgba(58, 31, 14, 0.65)'
      : surfaceType === 'quicksand' ? 'rgba(161, 98, 7, 0.48)'
      : surfaceType === 'black_ice' ? 'rgba(240, 249, 255, 0.62)'
      : 'rgba(25, 22, 20, 0.42)';
    run.tireTracks.push({
      x1: x1, y1: y1, x2: x2, y2: y2,
      color: col, width: surfaceType === 'black_ice' ? 2 : 4,
      life: 1.6, maxLife: 1.6,
    });
  }

  function showBannerFeedback(text, isGood) {
    if (!dom.vocabFeedback) return;
    dom.vocabFeedback.textContent = text;
    dom.vocabFeedback.classList.remove('hidden', 'good', 'bad');
    dom.vocabFeedback.classList.add(isGood ? 'good' : 'bad');
    run.feedbackTimer = 1.6;
  }

  // ==================== v8.1 REFINED DRIVER HEAD IMPACT (95° GRACE + 0ms INVERTED DEATH) ====================
  function checkDriverHeadImpact(dt) {
    if (!run || run.reviveGrace > 0) return false;
    var hw = computeHeadWorld(activeVehicle.id, run.x, run.y, run.angle, run.bodyLean, run.headTilt);
    var groundYAtHead = terrainY(hw.x);
    var groundAngle = Math.atan(terrainSlope(hw.x));
    var relAngle = Math.abs(normalizeAngle(run.angle - groundAngle));
    var headTouches = hw.y + hw.helmetR >= groundYAtHead - 2;

    if (!headTouches || relAngle < 1.66) {
      run.headScrapeTimer = 0;
      return false;
    }

    var hardInverted = relAngle >= 2.05 || Math.cos(run.angle - groundAngle) < -0.45;
    if (!hardInverted) {
      run.headScrapeTimer = (run.headScrapeTimer || 0) + (dt || 0.016);
      if (run.headScrapeTimer < 0.10) return false;
    }

    run.shakeAmp = 10;
    run.shakeTimer = 0.32;
    spawnParticles(hw.x, hw.y, '#FDE047', 14, 180, 0.55);
    spawnSparks(hw.x, hw.y, 10);
    addFloat(hw.x, hw.y - 26, '💥 ĐẬP ĐẦU! DRIVER DOWN', '#FB7185', 1.3);
    triggerRunEnd('flip');
    return true;
  }

  // ==================== v8.1 3-STAGE BALANCED 2D PHYSICS UPDATE ====================
  function update(dt) {
    if (mode !== 'PLAYING' || !run) return;
    run.elapsed += dt;
    if (run.reviveGrace > 0) run.reviveGrace = Math.max(0, run.reviveGrace - dt);
    if (run.nitroTimer > 0) run.nitroTimer = Math.max(0, run.nitroTimer - dt);
    if (run.gateGoldBuffTimer > 0) run.gateGoldBuffTimer = Math.max(0, run.gateGoldBuffTimer - dt);
    if (run.shakeTimer > 0) run.shakeTimer = Math.max(0, run.shakeTimer - dt);
    if (run.feedbackTimer > 0) {
      run.feedbackTimer -= dt;
      if (run.feedbackTimer <= 0 && dom.vocabFeedback) dom.vocabFeedback.classList.add('hidden');
    }

    var gasNow = isGasPressed();
    var brakeNow = isBrakePressed();

    // v8.1 Fuel Drain: 1.30 gas / 0.78 idle
    var fuelDrainMult = activeMap.fuelDrainMult || 1.0;
    var drainPerSec = (100 / run.fuelMaxSec) * fuelDrainMult * (gasNow ? 1.30 : 0.78);
    run.fuel = Math.max(0, run.fuel - drainPerSec * dt);

    // Driver lean & head tilt (1:1 synced with hitbox)
    var accelX = (run.vx - run.prevVx) / Math.max(0.008, dt);
    run.prevVx = run.vx;
    var targetLean = activeVehicle.id === 'motocross'
      ? (gasNow ? 0.22 : brakeNow ? -0.18 : 0.04)
      : (gasNow ? -0.08 : brakeNow ? 0.12 : 0);
    run.bodyLean += (targetLean - run.bodyLean) * Math.min(1, dt * 10);
    var targetTilt = clamp(-accelX * 0.0005 + run.angVel * 0.14, -0.38, 0.38);
    run.headTilt += (targetTilt - run.headTilt) * Math.min(1, dt * 10);

    // 1. CHECK HEAD IMPACT FIRST
    if (checkDriverHeadImpact(dt)) return;

    var art = getVehArt(activeVehicle.id);
    // v8.1 Upgrade formulas (Engine / Suspension / Tires / Fuel)
    var nitroBoost = run.nitroTimer > 0 ? 1.38 : 1.0;
    var enginePow = activeVehicle.enginePower * (1 + (vehParts.engine - 1) * 0.18 + getMetaLevel('pulse_core') * 0.05) * nitroBoost;
    var maxSpd = activeVehicle.maxSpeed * (1 + (vehParts.engine - 1) * 0.10 + getMetaLevel('swift_boots') * 0.04) * (run.nitroTimer > 0 ? 1.28 : 1.0);
    var suspFactor = activeVehicle.suspension * (1 + (vehParts.suspension - 1) * 0.16);
    var baseGrip = clamp(activeMap.grip * activeVehicle.grip * (1 + (vehParts.tires - 1) * 0.18), 0.32, 1.65);
    var gravity = 780 * activeMap.gravity;

    var cosA = Math.cos(run.angle);
    var sinA = Math.sin(run.angle);
    var wheelDrop = 14 + (art.liftY || 0);
    var rearX = run.x + art.rearX * cosA - wheelDrop * sinA;
    var rearY = run.y + art.rearX * sinA + wheelDrop * cosA;
    var frontX = run.x + art.frontX * cosA - wheelDrop * sinA;
    var frontY = run.y + art.frontX * sinA + wheelDrop * cosA;

    var rearGround = terrainY(rearX) - art.wheelR;
    var frontGround = terrainY(frontX) - art.wheelR;
    var groundAngleCenter = Math.atan(terrainSlope(run.x));
    var relAngleCenter = Math.abs(normalizeAngle(run.angle - groundAngleCenter));

    var rearTouch = rearY >= rearGround - 4;
    var frontTouch = frontY >= frontGround - 4;
    var wasGrounded = run.grounded;
    var isUprightLanding = relAngleCenter <= 1.60 && Math.cos(run.angle - groundAngleCenter) >= -0.05;
    run.grounded = (rearTouch || frontTouch) && isUprightLanding;

    run.compressL = (rearTouch && isUprightLanding) ? clamp((rearY - rearGround) * 0.38 + 3, 0, 10) : 0;
    run.compressR = (frontTouch && isUprightLanding) ? clamp((frontY - frontGround) * 0.38 + 3, 0, 10) : 0;

    // Check active Hazard Zone at vehicle X
    var activeHz = null;
    for (var hi = 0; hi < run.hazardZones.length; hi++) {
      var hz = run.hazardZones[hi];
      if (run.x >= hz.startX && run.x <= hz.endX) { activeHz = hz; break; }
    }
    run.activeHazardType = (run.grounded && activeHz) ? activeHz.type : null;
    run.sinkVisualPx += (((run.grounded && activeHz) ? activeHz.sinkPx : 0) - run.sinkVisualPx) * Math.min(1, dt * 10);

    run.vy += gravity * dt;

    var slopeAngleNow = Math.atan(terrainSlope(run.x));
    run.highLoad = false;
    run.activeAlertKey = null;

    if (run.grounded) {
      if (!wasGrounded) {
        if (run.airTimer > run.bestAirSec) run.bestAirSec = run.airTimer;
        if (run.airTimer >= 0.75) {
          run.airTimeCount += 1;
          var airGold = Math.round((12 + Math.floor(run.airTimer * 10)) * activeMap.goldMult);
          run.goldEarned += airGold;
          run.score += airGold * 10;
          AudioSys.sfxPickup('gold');
          addFloat(run.x, run.y - 52, 'AIR TIME ' + run.airTimer.toFixed(1) + 's! +' + airGold + '🪙', '#38BDF8', 1.15);
        }
        var flips = Math.floor(Math.abs(run.airSpinAccum) / (Math.PI * 1.65));
        if (flips >= 1) {
          run.flipsCount += flips;
          var flipGold = Math.round(50 * flips * activeMap.goldMult);
          run.goldEarned += flipGold;
          run.score += flipGold * 12;
          AudioSys.sfxLevelUp();
          spawnParticles(run.x, run.y, '#FDE047', 16, 170);
          addFloat(run.x, run.y - 78, (run.airSpinAccum < 0 ? 'BACK FLIP' : 'FRONT FLIP') + ' +' + flipGold + '🪙!', '#FDE047', 1.3);
          showBannerFeedback('★ ' + (flips > 1 ? flips + '× ' : '') + 'FLIP THÀNH CÔNG! +' + flipGold + '🪙!', true);
        }
        run.airTimer = 0;
        run.airSpinAccum = 0;
      }

      var sinkOffset = activeHz ? activeHz.sinkPx : 0;
      var groundCenter = (terrainY(rearX) + terrainY(frontX)) * 0.5 - art.wheelR - wheelDrop + 2 + sinkOffset;
      var targetAngle = Math.atan2(terrainY(frontX) - terrainY(rearX), Math.max(14, frontX - rearX));

      if (run.y > groundCenter) {
        run.y = groundCenter;
        if (run.vy > 0) run.vy *= -0.05;
      }

      // v8.1 planted alignment (11.5 / 4.8) so 0-160m feels super smooth & controllable
      var angleDiff = normalizeAngle(targetAngle - run.angle);
      var alignK = (rearTouch && frontTouch) ? (11.5 * suspFactor) : (4.8 * suspFactor);
      run.angVel += angleDiff * alignK * dt;
      run.angVel *= Math.pow(0.18, dt);

      // Apply Hazard Zone grip & drag (mitigated by Tires Lv1..5!)
      var effGrip = baseGrip;
      if (activeHz) {
        var tireMit = (vehParts.tires - 1) * 0.14;
        var effHzGrip = activeHz.gripMult + (1 - activeHz.gripMult) * tireMit;
        var effHzDrag = activeHz.dragMult * (1 - (vehParts.tires - 1) * 0.11);
        effGrip *= effHzGrip;
        run.vx -= run.vx * effHzDrag * dt;
        run.activeAlertKey = activeHz.alertKey || 'mud';
      }

      // v8.1 3-Stage Slope Gravity pull (gentle <160m -> 1.18 at 250m -> 1.32 Upgrade Wall at 300m+)
      var hasFuel = run.fuel > 0;
      var slopeSin = Math.sin(targetAngle);
      var slopeGravFactor = run.distM < 160
        ? 0.92
        : run.distM < 250
          ? 0.92 + ((run.distM - 160) / 90) * 0.26
          : 1.18 + clamp((run.distM - 250) / 140, 0, 1) * 0.16;
      run.vx += slopeSin * gravity * slopeGravFactor * dt;

      var moonBonus = activeMap.id === 'moon' ? 1.8 : 0;
      if ((gasNow || run.nitroTimer > 0) && hasFuel) {
        run.vx += enginePow * effGrip * dt;

        // v8.2 Anti-Softlock Traction Floor: slow & muddy feel, yet ALWAYS crawls through 100%!
        if (activeHz) {
          var minCrawlVx = 82 + (vehParts.tires - 1) * 24 + (vehParts.engine - 1) * 14;
          if (run.vx < minCrawlVx) {
            run.vx = Math.min(minCrawlVx, Math.max(run.vx + 360 * dt, minCrawlVx * 0.72));
          }
        }

        // v8.2 gentler wheelie on mild slopes & damped wheelie when tires slip in mud/ice; Suspension Lv1-5 clearly tames flip!
        var stageWheelieScale = run.distM < 145 ? 0.50 : (0.50 + clamp((run.distM - 145) / 75, 0, 1) * 0.80);
        var hzWheelieDamp = activeHz ? 0.35 : 1.0;
        var wheelieT = ((1.05 + Math.max(0, -slopeSin) * 5.6 + moonBonus) * stageWheelieScale * hzWheelieDamp) / Math.pow(suspFactor, 1.35);
        run.angVel -= wheelieT * dt;

        // v8.2 Crest Launch (moderate hop + pitch-up when holding GAS blindly; Suspension upgrades strongly stabilize!)
        var curv = terrainSlope(run.x + 18) - terrainSlope(run.x - 18);
        if (curv > 0.10 && run.vx > 220 && run.distM > 145 && !activeHz) {
          run.vy -= curv * run.vx * 0.20 * dt * 12;
          run.angVel -= curv * (run.vx / 220) * (1.35 / Math.pow(suspFactor, 1.55)) * dt * 12;
        }

        // High Engine Load Telemetry (black smoke + subtle vibration + ⚠ QUÁ DỐC / ⚠ LẦY!)
        if ((slopeAngleNow < -0.22 || run.activeHazardType === 'mud' || run.activeHazardType === 'quicksand') && run.vx < 145) {
          run.highLoad = true;
          if (!run.activeAlertKey && slopeAngleNow < -0.22) run.activeAlertKey = 'slope';
        }

        // Surface kick-up & Hazard particles
        if (Math.random() < (activeHz ? 0.75 : 0.42)) {
          var kickCol = activeHz && activeHz.type === 'mud' ? '#4A2814'
            : activeHz && activeHz.type === 'quicksand' ? '#D97706'
            : activeHz && activeHz.type === 'black_ice' ? '#BAE6FD'
            : activeMap.id === 'desert' ? '#FDE68A'
            : activeMap.id === 'arctic' ? '#F0F9FF'
            : activeMap.id === 'moon' ? '#CBD5E1'
            : activeMap.id === 'canyon' ? '#F4A261' : '#86EFAC';
          spawnParticles(rearX, rearY + art.wheelR, kickCol, activeHz ? 2 : 1, activeHz ? 95 : 65, activeMap.id === 'moon' ? 1.1 : 0.42, 2.2, 4.4);
        }

        // Exhaust smoke & Checkpoint Nitro Flame!
        if (run.nitroTimer > 0 && Math.random() < 0.85) {
          spawnParticles(run.x - cosA * 40, run.y - sinA * 40, Math.random() < 0.5 ? '#38BDF8' : '#FDE047', 2, 120, 0.34, 3, 6);
        } else if (Math.random() < (run.highLoad ? 0.65 : 0.35)) {
          var exCol = run.highLoad ? 'rgba(32, 35, 44, 0.72)'
            : activeVehicle.id === 'rally' ? '#38BDF8' : 'rgba(240, 235, 225, 0.52)';
          spawnParticles(run.x - cosA * 38, run.y - sinA * 38, exCol, 1, 45, 0.48, run.highLoad ? 4.5 : 2.5, run.highLoad ? 9 : 5);
          if (run.highLoad && Math.random() < 0.25) {
            spawnParticles(run.x - cosA * 38, run.y - sinA * 38, '#F97316', 1, 70, 0.3, 1.5, 2.5);
          }
        }
      } else if (brakeNow && hasFuel) {
        var brakeGrip = clamp(effGrip, 0.35, 1.45);
        if (run.vx > 20) run.vx -= enginePow * 1.18 * brakeGrip * dt;
        else run.vx -= enginePow * 0.55 * brakeGrip * dt;
        run.angVel += (1.3 / suspFactor) * dt;
      } else {
        var coastDrag = (activeMap.grip < 0.7 || (activeHz && activeHz.type === 'black_ice')) ? 0.84 : 0.58;
        run.vx *= Math.pow(coastDrag, dt);
      }

      // v8.0 Tire tracks on hard braking, black_ice, mud, or quicksand
      if ((brakeNow && Math.abs(run.vx) > 65) || (activeHz && Math.abs(run.vx) > 25)) {
        var rGroundY = terrainY(rearX);
        if (Math.hypot(rearX - run.prevRearX, rGroundY - run.prevRearY) > 7) {
          addTireTrack(run.prevRearX, run.prevRearY, rearX, rGroundY, activeHz ? activeHz.type : 'dirt');
          run.prevRearX = rearX;
          run.prevRearY = rGroundY;
        }
      } else {
        run.prevRearX = rearX;
        run.prevRearY = terrainY(rearX);
      }

      // v8.2 Hard Bump Obstacles collision: ONE-TIME trigger (obs.hit = true) & never pushes vx negative!
      var monsterScale = activeVehicle.id === 'monster' ? 0.75 : 1.0;
      for (var oi = 0; oi < run.bumpObstacles.length; oi++) {
        var obs = run.bumpObstacles[oi];
        if (obs.hit) continue;
        var hitFront = Math.abs(frontX - obs.x) < obs.width * 0.52;
        var hitCenter = Math.abs(run.x - obs.x) < obs.width * 0.45;
        if (hitFront || hitCenter) {
          obs.hit = true;
          var spdRatio = clamp(Math.abs(run.vx) / 260, 0.35, 1.45);
          run.vy = Math.min(run.vy, (obs.bounceVy * spdRatio * monsterScale) / suspFactor);
          run.angVel += (obs.pitchKick * spdRatio * monsterScale * (gasNow ? 1.35 : 0.75)) / suspFactor;
          var slowedVx = run.vx * (1 - obs.slowRatio / Math.sqrt(suspFactor));
          run.vx = (gasNow || run.nitroTimer > 0) ? Math.max(65, slowedVx) : slowedVx;
          run.shakeAmp = Math.max(run.shakeAmp, 3.5);
          run.shakeTimer = Math.max(run.shakeTimer, 0.14);
          AudioSys.sfxWrongBeacon();
          if (obs.type === 'log') {
            spawnParticles(obs.x, terrainY(obs.x) - 6, '#8B5A2B', 6, 120, 0.45);
            spawnParticles(obs.x, terrainY(obs.x) - 6, '#4ADE80', 4, 90, 0.4);
          } else {
            spawnSparks(obs.x, terrainY(obs.x) - 6, 8);
            spawnParticles(obs.x, terrainY(obs.x) - 6, obs.type === 'ice_ridge' ? '#BAE6FD' : '#CBD5E1', 5, 110, 0.45);
          }
        }
      }

      run.vx = clamp(run.vx, -165, maxSpd);
    } else {
      // Airborne OR Inverted crash fall!
      run.airTimer += dt;
      var airSpinRate = activeVehicle.airSpin * (1 + (vehParts.suspension - 1) * 0.08);
      if (gasNow) run.angVel -= airSpinRate * 2.35 * dt;
      // v8.1: +25% BRAKE mid-air responsiveness to save backflips smoothly!
      if (brakeNow) run.angVel += airSpinRate * 2.35 * 1.25 * dt;
      run.angVel = clamp(run.angVel, -7.0, 7.0);
      run.angVel *= Math.pow(0.74, dt);
      run.airSpinAccum += run.angVel * dt;

      // v8.1 Mid-air nose-up warning (> 52° = 0.91 rad)
      if (run.angle < -0.91 && run.angle > -2.35) {
        run.activeAlertKey = 'brakeAir';
      }

      // NEVER bounce inverted vehicles upright!
      if (relAngleCenter <= 1.55) {
        var centerFloor = terrainY(run.x) - 18;
        if (run.y > centerFloor) {
          run.y = centerFloor;
          if (run.vy > 0) run.vy *= -0.10;
        }
      }
    }

    // Integrate motion + anti-left-wall snag
    run.x += run.vx * dt;
    if (run.x < 46) {
      run.x = 46;
      if (run.vx < 0) run.vx = 0;
    }
    run.y += run.vy * dt;
    run.angle = normalizeAngle(run.angle + run.angVel * dt);
    run.wheelSpin += (run.vx / Math.max(10, art.wheelR)) * dt;

    // 2. CHECK HEAD IMPACT IMMEDIATELY AFTER INTEGRATION
    if (checkDriverHeadImpact(dt)) return;

    // Out-of-fuel stop check
    if (run.fuel <= 0 && Math.abs(run.vx) < 22) {
      run.emptyStopTimer += dt;
      if (run.emptyStopTimer >= 1.0) {
        triggerRunEnd('fuel');
        return;
      }
    } else {
      run.emptyStopTimer = 0;
    }

    // Distance & v9.0 ZERO-INTERRUPT Roadside 3D Vocab Arches (never pauses!)
    if (run.x > run.maxWorldX) {
      var gainM = (run.x - run.maxWorldX) / PX_PER_M;
      run.maxWorldX = run.x;
      run.distM = Math.floor((run.maxWorldX - 120) / PX_PER_M);
      run.score += Math.round(gainM * 6 * activeMap.goldMult);
    }

    for (var ai = 0; ai < run.vocabArches.length; ai++) {
      var arch = run.vocabArches[ai];
      if (arch.flashTimer > 0) arch.flashTimer = Math.max(0, arch.flashTimer - dt);
      if (!arch.passed && run.x >= arch.x) {
        arch.passed = true;
        arch.flashTimer = 0.24;
        run.archesPassedCount += 1;
        var aw = arch.wordObj;
        var archReward = Math.round(((CFG.V9_SPEC && CFG.V9_SPEC.vocabArch.rewardGold) || 15) * activeMap.goldMult);
        run.goldEarned += archReward;
        run.score += archReward * 8;
        run.lastWord = aw;
        recordEncounteredWord(aw);
        var aMean = String(aw.meaningVi || aw.correct || '');
        if (dom.vocabWord) dom.vocabWord.textContent = String(aw.word || '').toUpperCase() + (aw.phonetic ? '  ' + aw.phonetic : '');
        if (dom.vocabSub) dom.vocabSub.textContent = '🏛 Cổng từ vựng: → ' + aMean + ' (+' + archReward + '🪙)';
        showBannerFeedback('🏛 ' + String(aw.word || '').toUpperCase() + ' → ' + aMean + ' (+' + archReward + '🪙)', true);
        run.feedbackTimer = 2.4;
        AudioSys.sfxPickup('gold');
        if (AudioSys.haptic) AudioSys.haptic('archPass');
        if (!Storage.getState().settings.silent) AudioSys.speakWord(aw.word);
        spawnParticles(arch.x, terrainY(arch.x) - 65, '#34D399', 6, 150, 0.55);
        spawnParticles(arch.x, terrainY(arch.x) - 65, '#FDE047', 4, 150, 0.55);
        addFloat(arch.x, terrainY(arch.x) - 85, '+' + archReward + '🪙 ' + String(aw.word || '').toUpperCase(), '#34D399', 1.15);
      }
    }

    populateWorldAhead(run);
    var pruneX = run.x - 460;
    run.coins = run.coins.filter(function (c) { return !c.taken && c.x > pruneX; });
    run.fuelCans = run.fuelCans.filter(function (f) { return !f.taken && f.x > pruneX; });
    run.hazardZones = run.hazardZones.filter(function (h) { return h.endX > pruneX; });
    run.bumpObstacles = run.bumpObstacles.filter(function (o) { return o.x > pruneX; });
    run.warningSigns = run.warningSigns.filter(function (s) { return s.x > pruneX; });
    run.vocabArches = run.vocabArches.filter(function (a) { return a.x > pruneX; });

    // Coin pickup
    for (var ci = 0; ci < run.coins.length; ci++) {
      var c = run.coins[ci];
      var dx = run.x - c.x, dy = run.y - c.y;
      if (dx * dx + dy * dy < 40 * 40) {
        c.taken = true;
        var gVal = Math.max(1, Math.round(c.val * activeMap.goldMult));
        run.goldEarned += gVal;
        run.score += gVal * 5;
        AudioSys.sfxPickup('gold');
        addFloat(c.x, c.y - 14, '+' + gVal + '🪙', '#FDE047', 0.94);
      }
    }

    // Red Fuel Can pickup
    for (var fi = 0; fi < run.fuelCans.length; fi++) {
      var fc = run.fuelCans[fi];
      var fdx = run.x - fc.x, fdy = run.y - fc.y;
      if (fdx * fdx + fdy * fdy < 46 * 46) {
        fc.taken = true;
        run.fuel = 100;
        AudioSys.sfxCorrectShockwave();
        spawnParticles(fc.x, fc.y, '#EF4444', 12, 120);
        addFloat(fc.x, fc.y - 24, '⛽ FULL FUEL!', '#4ADE80', 1.15);
        triggerPassiveVocab();
      }
    }

    // Smooth camera follow
    var targetCamX = run.x - 135;
    var targetCamY = clamp(run.y - 470, -260, 130);
    run.camX += (targetCamX - run.camX) * Math.min(1, dt * 8.5);
    run.camY += (targetCamY - run.camY) * Math.min(1, dt * 5.0);

    // Weather particles
    for (var wi = 0; wi < run.weather.length; wi++) {
      var wp = run.weather[wi];
      if (activeMap.weather === 'snow') {
        wp.y += wp.spd * dt;
        wp.x -= (wp.near ? 36 : 16) * dt;
        if (wp.y > VIEW_H) { wp.y = -6; wp.x = Math.random() * VIEW_W; }
        if (wp.x < -6) wp.x = VIEW_W + 6;
      } else if (activeMap.weather === 'clouds' || activeMap.weather === 'sunset') {
        wp.x -= (wp.spd * 0.25 + Math.max(0, run.vx) * 0.03) * dt;
        if (wp.x < -90) wp.x = VIEW_W + 90;
      }
    }

    // Particles, Sparks, Tire Tracks & Floating Texts decay
    var pGrav = activeMap.id === 'moon' ? 95 : 260;
    for (var qi = run.particles.length - 1; qi >= 0; qi--) {
      var pt = run.particles[qi];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += pGrav * dt; pt.life -= dt;
      if (pt.life <= 0) run.particles.splice(qi, 1);
    }
    for (var spi = run.sparks.length - 1; spi >= 0; spi--) {
      var sp = run.sparks[spi];
      sp.x += sp.vx * dt; sp.y += sp.vy * dt; sp.vy += 380 * dt; sp.life -= dt;
      if (sp.life <= 0) run.sparks.splice(spi, 1);
    }
    for (var tti = run.tireTracks.length - 1; tti >= 0; tti--) {
      run.tireTracks[tti].life -= dt;
      if (run.tireTracks[tti].life <= 0) run.tireTracks.splice(tti, 1);
    }
    for (var fli = run.floatingTexts.length - 1; fli >= 0; fli--) {
      var ft = run.floatingTexts[fli];
      ft.y += ft.vy * dt; ft.life -= dt;
      if (ft.life <= 0) run.floatingTexts.splice(fli, 1);
    }

    updateHudDom();
  }

  function updateHudDom() {
    if (!run) return;
    if (dom.fuelFill) {
      dom.fuelFill.style.width = clamp(run.fuel, 0, 100).toFixed(1) + '%';
      dom.fuelFill.style.background = run.fuel < 25 ? '#EF4444' : '#22C55E';
    }
    if (dom.fuelText) dom.fuelText.textContent = '⛽ ' + Math.round(run.fuel) + '%';
    if (dom.distLabel) dom.distLabel.textContent = activeMap.name.split(' ')[0] + ' · ' + run.distM + 'm';
    if (dom.speedLabel) dom.speedLabel.textContent = Math.round(Math.abs(run.vx) * 0.34) + ' km/h';
    if (dom.goldVal) dom.goldVal.textContent = String(run.goldEarned);
    if (dom.comboBadge) {
      dom.comboBadge.classList.toggle('hidden', run.flipsCount < 1);
      dom.comboBadge.textContent = '↻ ' + run.flipsCount + ' FLIP';
    }
  }

  function triggerRunEnd(reason) {
    AudioSys.sfxGameOver();
    clearAllInputs();
    run.failReason = reason;
    hideAllModals();

    if (!run.reviveUsed) {
      mode = 'REVIVE';
      if (AudioSys.haptic) AudioSys.haptic('crash');
      if (dom.reviveTitle) {
        dom.reviveTitle.textContent = reason === 'flip' ? '💥 Đập Đầu! Dựng Xe & Đổ Đầy Xăng?' : '⛽ Cạn Xăng! Đổ Đầy Bình & Chạy Tiếp?';
      }
      if (dom.reviveStats) {
        dom.reviveStats.textContent =
          activeMap.name + ' · Đang ở ' + run.distM + 'm · ' + run.flipsCount + ' Flip · +' + run.goldEarned + '🪙.';
      }
      setupReviveVocabQuiz();
      setModal(dom.screenRevive, true);
    } else {
      finalizeGameOver();
    }
  }

  function performRevive() {
    var art = getVehArt(activeVehicle.id);
    run.reviveUsed = true;
    run.fuel = 100;
    run.angle = 0;
    run.angVel = 0;
    run.vx = 0;
    run.vy = 0;
    run.bodyLean = 0;
    run.headTilt = 0;
    run.reviveGrace = 1.2;
    run.y = terrainY(run.x) - art.wheelR - (14 + (art.liftY || 0)) - 14;
    run.emptyStopTimer = 0;
    AudioSys.sfxCorrectShockwave();
    setModal(dom.screenRevive, false);
    mode = 'PLAYING';
    lastTimeMs = performance.now();
    showToast('⛽ Đã dựng thẳng xe + đầy 100% xăng (bảo vệ 1.2s)!', 1700);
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
    var rec = Storage.recordHillRun(activeLevel, activeMap.id, run.distM, run.score, run.flipsCount);

    if (dom.goDist) dom.goDist.textContent = run.distM + 'm';
    if (dom.goBest) dom.goBest.textContent = rec.mapBestDist + 'm';
    if (dom.goScore) dom.goScore.textContent = String(run.score);
    if (dom.goCombo) dom.goCombo.textContent = run.bestAirSec.toFixed(1) + 's';
    if (dom.goFlips) dom.goFlips.textContent = String(run.flipsCount);
    if (dom.goGold) dom.goGold.textContent = '+' + run.goldEarned;

    if (dom.goBadges) {
      var badges = [];
      if (studyBuffBonus > 0) badges.push('<span class="go-badge best mono">⚡ STUDY BUFF x1.5 (+' + studyBuffBonus + '🪙)</span>');
      if (rec.newMapBest) badges.push('<span class="go-badge best mono">★ KỶ LỤC ' + activeMap.name.toUpperCase() + '</span>');
      if (run.flipsCount > 0) badges.push('<span class="go-badge mono">↻ ' + run.flipsCount + ' FLIP</span>');
      badges.push('<span class="go-badge mono">🚙 ' + activeVehicle.name.toUpperCase() + '</span>');
      dom.goBadges.innerHTML = badges.join('');
    }
    if (rec.newMapBest && callbacks && callbacks.celebrate) callbacks.celebrate('is-cheer', true);

    // v8.1 "3 Từ Vừa Gặp" Review Card in Game Over
    if (dom.goWordsReview) {
      dom.goWordsReview.innerHTML = '';
      var recent = (run.encounteredWords || []).slice(0, 3);
      if (!recent.length) {
        var emptyEl = document.createElement('div');
        emptyEl.className = 'review-empty';
        emptyEl.textContent = 'Chạy qua Bình Xăng hoặc Cổng 200m để thu thập từ vựng ôn nhanh!';
        dom.goWordsReview.appendChild(emptyEl);
      } else {
        recent.forEach(function (w) {
          var row = document.createElement('div');
          row.className = 'review-card';
          var wMean = String(w.meaningVi || w.correct || '');
          row.innerHTML =
            '<div class="review-info">' +
            '  <div class="review-word-row"><span class="review-word">' + String(w.word || '') + '</span><span class="review-phonetic mono">' + String(w.phonetic || '') + '</span></div>' +
            '  <div class="review-meaning">→ ' + wMean + '</div>' +
            '</div>';
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'review-audio-btn';
          btn.textContent = '🔊';
          btn.addEventListener('click', function () {
            AudioSys.unlock();
            if (AudioSys.isSilent()) { showToast('Đang bật SILENT — tắt Silent để nghe phát âm.', 1600); return; }
            AudioSys.speakWord(w.word);
          });
          row.appendChild(btn);
          dom.goWordsReview.appendChild(row);
        });
      }
    }

    if (dom.btnDoubleGold) {
      dom.btnDoubleGold.disabled = run.doubleGoldClaimed || run.goldEarned <= 0;
      dom.btnDoubleGold.textContent = run.doubleGoldClaimed
        ? '✓ Đã nhận x2 Vàng'
        : '🪙 x2 Vàng chuyến leo dốc (+' + run.goldEarned + '🪙 · Xem Ad)';
    }

    setModal(dom.screenGameOver, true);
    if (callbacks && callbacks.onProgressChange) callbacks.onProgressChange();
    Ads.maybeShowInterstitial(function () {});
  }

  // ==================== v8.0 14-LAYER DETAILED 2.5D/3D RENDERING (60 FPS) ====================
  function drawSkyAndCelestials(mArt) {
    if (cachedSkyMapId !== activeMap.id || !cachedSkyGrad) {
      var g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
      for (var i = 0; i < mArt.sky.length; i++) {
        g.addColorStop(i / Math.max(1, mArt.sky.length - 1), mArt.sky[i]);
      }
      cachedSkyGrad = g;
      cachedSkyMapId = activeMap.id;
    }
    ctx.fillStyle = cachedSkyGrad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (activeMap.id === 'moon') {
      for (var si = 0; si < run.weather.length; si++) {
        var st = run.weather[si];
        var a = st.near ? (0.55 + 0.35 * Math.sin(run.elapsed * 2.5 + st.phase)) : 0.4;
        ctx.fillStyle = 'rgba(255, 253, 248, ' + a.toFixed(2) + ')';
        ctx.fillRect(st.x, st.y, st.r, st.r);
      }
      // v8.0 Shooting Star every 4.5s!
      var shootCycle = run.elapsed % 4.5;
      if (shootCycle < 0.45) {
        var sp = shootCycle / 0.45;
        var sx0 = 40 + sp * 280, sy0 = 160 + sp * 110;
        ctx.strokeStyle = 'rgba(224, 242, 254, ' + (1 - sp).toFixed(2) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx0 - 52, sy0 - 20); ctx.stroke();
      }
      // 3D Earth
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath(); ctx.arc(352, 215, 54, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1D4ED8';
      ctx.beginPath(); ctx.arc(352, 215, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#22C55E';
      ctx.beginPath(); ctx.arc(338, 206, 15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(365, 226, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath(); ctx.ellipse(344, 219, 18, 5, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(4, 6, 14, 0.42)';
      ctx.beginPath(); ctx.arc(368, 222, 38, -Math.PI * 0.45, Math.PI * 0.55); ctx.fill();
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(352, 215, 45, 0, Math.PI * 2); ctx.stroke();
    } else if (activeMap.id === 'arctic') {
      // v8.0 3-Layer Flowing Aurora Borealis!
      var aurCols = ['rgba(45, 212, 191, 0.22)', 'rgba(56, 189, 248, 0.18)', 'rgba(168, 85, 247, 0.16)'];
      for (var r = 0; r < 3; r++) {
        ctx.fillStyle = aurCols[r];
        ctx.beginPath();
        ctx.moveTo(0, 165 + r * 26);
        for (var ax = 0; ax <= VIEW_W; ax += 30) {
          var ay = 180 + r * 28 + Math.sin(ax * 0.015 + run.elapsed * (0.85 + r * 0.25) + r * 1.4) * 22;
          ctx.lineTo(ax, ay);
        }
        ctx.lineTo(VIEW_W, 295); ctx.lineTo(0, 295); ctx.closePath(); ctx.fill();
      }
    } else if (activeMap.id === 'canyon') {
      ctx.fillStyle = 'rgba(253, 230, 138, 0.14)';
      ctx.beginPath(); ctx.arc(335, 235, 72, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(335, 235, 60, 0, Math.PI * 2); ctx.fill();
      var sg = ctx.createLinearGradient(335, 181, 335, 289);
      sg.addColorStop(0, '#FFF3B0'); sg.addColorStop(1, '#FF7A18');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(335, 235, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F08A5D';
      ctx.fillRect(280, 248, 110, 3); ctx.fillRect(280, 258, 110, 4);
    } else if (activeMap.id === 'desert') {
      ctx.fillStyle = 'rgba(254, 240, 138, 0.2)';
      ctx.beginPath(); ctx.arc(350, 205, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.arc(350, 205, 36, 0, Math.PI * 2); ctx.fill();
    } else {
      for (var ci = 0; ci < run.weather.length; ci++) {
        var cl = run.weather[ci];
        var cy = 175 + (ci % 4) * 32;
        ctx.fillStyle = '#CBD5E1';
        ctx.beginPath(); ctx.ellipse(cl.x + 18, cy + 8, 36, 12, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cl.x, cy, 17, 0, Math.PI * 2);
        ctx.arc(cl.x + 18, cy - 6, 22, 0, Math.PI * 2);
        ctx.arc(cl.x + 36, cy, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawFarMountains3D(mArt) {
    var scroll = run.camX * 0.15;
    var step = 135;
    var first = Math.floor((scroll - 160) / step);
    var last = Math.ceil((scroll + VIEW_W + 160) / step);
    var baseY = 470 - run.camY * 0.18;

    for (var i = first; i <= last; i++) {
      var frac = hashFrac(i, mArt.seed + 3);
      var cx = i * step - scroll;
      var w = 90 + frac * 70;
      var h = 95 + hashFrac(i, mArt.seed + 9) * 85;

      if (activeMap.id === 'canyon') {
        var topW = w * 0.45;
        ctx.fillStyle = mArt.mtnLit;
        ctx.beginPath(); ctx.moveTo(cx - w, baseY); ctx.lineTo(cx - topW, baseY - h); ctx.lineTo(cx, baseY - h); ctx.lineTo(cx, baseY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = mArt.mtnDark;
        ctx.beginPath(); ctx.moveTo(cx, baseY - h); ctx.lineTo(cx + topW, baseY - h); ctx.lineTo(cx + w, baseY); ctx.lineTo(cx, baseY); ctx.closePath(); ctx.fill();
      } else if (activeMap.id === 'desert') {
        ctx.fillStyle = mArt.mtnLit;
        ctx.beginPath(); ctx.moveTo(cx - w * 0.9, baseY); ctx.lineTo(cx, baseY - h); ctx.lineTo(cx - w * 0.1, baseY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = mArt.mtnDark;
        ctx.beginPath(); ctx.moveTo(cx, baseY - h); ctx.lineTo(cx + w * 0.9, baseY); ctx.lineTo(cx - w * 0.1, baseY); ctx.closePath(); ctx.fill();
        // v8.0 Pyramid stone brick horizontal courses
        ctx.strokeStyle = 'rgba(146, 64, 14, 0.25)'; ctx.lineWidth = 1;
        for (var k = 1; k <= 4; k++) {
          var t = k / 5;
          var py = baseY - h * (1 - t);
          ctx.beginPath(); ctx.moveTo(cx - w * 0.9 * t, py); ctx.lineTo(cx + w * 0.9 * t, py); ctx.stroke();
        }
      } else {
        ctx.fillStyle = mArt.rockLit;
        ctx.beginPath(); ctx.moveTo(cx - w, baseY); ctx.lineTo(cx, baseY - h); ctx.lineTo(cx + w * 0.08, baseY); ctx.closePath(); ctx.fill();
        ctx.fillStyle = mArt.rockDark;
        ctx.beginPath(); ctx.moveTo(cx, baseY - h); ctx.lineTo(cx + w, baseY); ctx.lineTo(cx + w * 0.08, baseY); ctx.closePath(); ctx.fill();
        var capH = h * 0.42;
        ctx.fillStyle = mArt.mtnLit;
        ctx.beginPath(); ctx.moveTo(cx - w * 0.42, baseY - h + capH); ctx.lineTo(cx, baseY - h); ctx.lineTo(cx + w * 0.04, baseY - h + capH); ctx.closePath(); ctx.fill();
        ctx.fillStyle = mArt.mtnDark;
        ctx.beginPath(); ctx.moveTo(cx, baseY - h); ctx.lineTo(cx + w * 0.42, baseY - h + capH); ctx.lineTo(cx + w * 0.04, baseY - h + capH); ctx.closePath(); ctx.fill();
      }
    }
  }

  // L3: Midground hills + v8.0 Iconic Background Landmarks (0.38x parallax every 460px)
  function drawMidground(mArt) {
    var scroll = run.camX * 0.38;
    ctx.fillStyle = mArt.midDark;
    ctx.beginPath();
    ctx.moveTo(0, VIEW_H);
    for (var sx = 0; sx <= VIEW_W + 20; sx += 20) {
      var wx = sx + scroll;
      var py = 495 - Math.sin(wx * 0.009) * 38 - Math.cos(wx * 0.004) * 24 - run.camY * 0.25;
      ctx.lineTo(sx, py);
    }
    ctx.lineTo(VIEW_W, VIEW_H); ctx.closePath(); ctx.fill();

    // v8.0 Landmarks per Map!
    var lmStep = 460;
    var fLm = Math.floor((scroll - 120) / lmStep);
    var lLm = Math.ceil((scroll + VIEW_W + 120) / lmStep);
    for (var i = fLm; i <= lLm; i++) {
      var wxLm = i * lmStep + 140;
      var lx = wxLm - scroll;
      var ly = 495 - Math.sin(wxLm * 0.009) * 38 - Math.cos(wxLm * 0.004) * 24 - run.camY * 0.25;

      ctx.save();
      ctx.translate(lx, ly);
      if (activeMap.id === 'countryside') {
        // Spinning Farm Windmill + Red Barn!
        ctx.fillStyle = '#D6B48C'; ctx.beginPath(); ctx.moveTo(-12, 4); ctx.lineTo(-6, -46); ctx.lineTo(0, -46); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#A17C54'; ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(6, -46); ctx.lineTo(12, 4); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
        ctx.save(); ctx.translate(0, -42); ctx.rotate(run.elapsed * 0.65);
        ctx.strokeStyle = '#92400E'; ctx.lineWidth = 2.4;
        for (var b = 0; b < 4; b++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -26); ctx.stroke();
          ctx.fillStyle = 'rgba(255, 253, 248, 0.82)'; ctx.fillRect(1, -24, 6, 16);
        }
        ctx.restore();
        // Red Barn beside windmill
        ctx.fillStyle = '#B91C1C'; ctx.fillRect(22, -24, 34, 28);
        ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.moveTo(19, -24); ctx.lineTo(39, -38); ctx.lineTo(59, -24); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#FFFDF8'; ctx.lineWidth = 1.6; ctx.strokeRect(32, -14, 14, 16);
        ctx.beginPath(); ctx.moveTo(32, -14); ctx.lineTo(46, 2); ctx.moveTo(46, -14); ctx.lineTo(32, 2); ctx.stroke();
      } else if (activeMap.id === 'canyon') {
        // Natural Stone Arch + Wooden Trestle Bridge
        ctx.fillStyle = '#D97757';
        ctx.beginPath(); ctx.arc(0, 0, 38, Math.PI, 0); ctx.lineTo(24, 0); ctx.arc(0, 0, 22, 0, Math.PI, true); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#5B2333'; ctx.fillRect(22, -18, 16, 20);
        ctx.strokeStyle = '#6B3423'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-60, -14); ctx.lineTo(-28, -14); ctx.moveTo(-54, -14); ctx.lineTo(-54, 4); ctx.moveTo(-36, -14); ctx.lineTo(-36, 4); ctx.stroke();
      } else if (activeMap.id === 'desert') {
        // Shimmering Oasis Lake + 3 Palm Trees
        ctx.fillStyle = '#0EA5E9';
        ctx.beginPath(); ctx.ellipse(0, 2, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
        var shim = Math.sin(run.elapsed * 2.5) * 3;
        ctx.fillStyle = '#E0F2FE'; ctx.fillRect(-14 + shim, 0, 14, 2); ctx.fillRect(4 - shim, 3, 10, 1.5);
        for (var p = -1; p <= 1; p++) {
          var px = p * 22;
          ctx.strokeStyle = '#78350F'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(px, 2); ctx.quadraticCurveTo(px + 4, -16, px + 2, -30); ctx.stroke();
          ctx.fillStyle = '#15803D';
          ctx.beginPath(); ctx.ellipse(px - 8, -30, 11, 3.5, -0.3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(px + 10, -29, 11, 3.5, 0.3, 0, Math.PI * 2); ctx.fill();
        }
      } else if (activeMap.id === 'arctic') {
        // Arctic Research Dome + Blinking Antenna
        ctx.fillStyle = '#F8FAFC'; ctx.beginPath(); ctx.arc(0, 4, 28, Math.PI, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#94A3B8'; ctx.beginPath(); ctx.arc(0, 4, 28, -Math.PI * 0.5, 0); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#F97316'; ctx.fillRect(-26, -6, 52, 4);
        ctx.fillStyle = '#FDE047'; ctx.fillRect(-14, -14, 6, 5); ctx.fillRect(-3, -14, 6, 5); ctx.fillRect(8, -14, 6, 5);
        ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(18, -18); ctx.lineTo(18, -42); ctx.stroke();
        ctx.fillStyle = Math.floor(run.elapsed * 2) % 2 === 0 ? '#EF4444' : '#7F1D1D';
        ctx.beginPath(); ctx.arc(18, -44, 3, 0, Math.PI * 2); ctx.fill();
      } else {
        // Lunar Lander with gold foil base & V-legs!
        ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-12, -10); ctx.lineTo(-22, 4); ctx.moveTo(12, -10); ctx.lineTo(22, 4); ctx.stroke();
        ctx.fillStyle = '#F59E0B'; ctx.fillRect(-14, -16, 28, 10);
        ctx.fillStyle = '#CBD5E1'; ctx.fillRect(-10, -28, 20, 12);
        ctx.fillStyle = Math.floor(run.elapsed * 3) % 2 === 0 ? '#4ADE80' : '#166534';
        ctx.beginPath(); ctx.arc(0, -22, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
  }

  // L4: Deterministic Roadside Props
  function drawRoadsideProps(mArt) {
    var step = mArt.propStep || 160;
    var first = Math.floor((run.camX - 80) / step);
    var last = Math.ceil((run.camX + VIEW_W + 80) / step);
    for (var cell = first; cell <= last; cell++) {
      if (cell < 2) continue;
      var r = hashFrac(cell, mArt.seed);
      if (r < 0.25) continue;
      var wx = cell * step + (hashFrac(cell, mArt.seed + 5) - 0.5) * 44;
      var sx = wx - run.camX;
      var sy = terrainY(wx) - run.camY;
      var slopeA = Math.atan(terrainSlope(wx)) * 0.4;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(slopeA);

      if (activeMap.id === 'countryside') {
        if (r < 0.58) {
          ctx.fillStyle = '#92400E'; ctx.fillRect(-14, -18, 4, 18); ctx.fillRect(10, -18, 4, 18);
          ctx.fillStyle = '#B45309'; ctx.fillRect(-16, -15, 32, 3.5); ctx.fillRect(-16, -8, 32, 3.5);
        } else {
          ctx.fillStyle = '#78350F'; ctx.fillRect(-3.5, -24, 7, 24);
          ctx.fillStyle = '#15803D'; ctx.beginPath(); ctx.arc(4, -32, 16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#4ADE80'; ctx.beginPath(); ctx.arc(-4, -34, 14, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#FACC15'; ctx.beginPath(); ctx.arc(-12, -3, 2.5, 0, Math.PI * 2); ctx.fill();
        }
      } else if (activeMap.id === 'canyon') {
        ctx.fillStyle = '#166534';
        ctx.fillRect(-4, -34, 8, 34); ctx.fillRect(-13, -24, 9, 5); ctx.fillRect(-13, -31, 5, 11);
        ctx.fillRect(4, -20, 9, 5); ctx.fillRect(8, -28, 5, 12);
        ctx.fillStyle = '#4ADE80'; ctx.fillRect(-4, -34, 3, 32);
      } else if (activeMap.id === 'desert') {
        ctx.fillStyle = '#D99B3D';
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-2, -16); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#92400E';
        ctx.beginPath(); ctx.moveTo(-2, -16); ctx.lineTo(14, 0); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
      } else if (activeMap.id === 'arctic') {
        ctx.fillStyle = '#1E3A5F';
        ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(13, 0); ctx.lineTo(-13, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(7, -16); ctx.lineTo(-7, -16); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = '#CBD5E1'; ctx.fillRect(-1.5, -34, 3, 34);
        var wave = Math.sin(run.elapsed * 3 + cell) * 2;
        ctx.fillStyle = '#F97316';
        ctx.beginPath(); ctx.moveTo(1.5, -33); ctx.lineTo(22, -31 + wave); ctx.lineTo(22, -21 + wave); ctx.lineTo(1.5, -21); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }
  }

  // ★ NEW v8.0 Layer 5: 3D Warning Signposts ahead of Hazards & Obstacles
  function drawWarningSignposts() {
    var ws = getV8Art().warningSign;
    for (var i = 0; i < run.warningSigns.length; i++) {
      var sg = run.warningSigns[i];
      var sx = sg.x - run.camX;
      if (sx < -40 || sx > VIEW_W + 40) continue;
      var sy = terrainY(sg.x) - run.camY;
      var distPx = Math.abs(sg.x - run.x);
      var nearPulse = distPx < ws.pulseDistPx && Math.floor(run.elapsed * 8) % 2 === 0;
      var label = ws.labels[sg.signType] || 'DỐC';

      ctx.save();
      ctx.translate(sx, sy);

      // Ground shadow + 2-tone iron post
      ctx.fillStyle = 'rgba(15, 12, 8, 0.38)';
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = ws.colors.postLit; ctx.fillRect(-2, -44, 2, 44);
      ctx.fillStyle = ws.colors.postDark; ctx.fillRect(0, -44, 2, 44);

      // 3D Thick Warning Triangle
      ctx.lineJoin = 'round';
      ctx.fillStyle = ws.colors.ledge;
      ctx.beginPath(); ctx.moveTo(0, -50); ctx.lineTo(13, -27); ctx.lineTo(-13, -27); ctx.closePath(); ctx.fill();

      ctx.fillStyle = ws.colors.face;
      ctx.strokeStyle = ws.colors.border; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(12, -29); ctx.lineTo(-12, -29); ctx.closePath(); ctx.fill(); ctx.stroke();

      if (nearPulse) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)'; ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // '!' symbol
      ctx.fillStyle = '#1D1B2E'; ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('!', 0, -37);

      // Label pill below triangle
      ctx.fillStyle = '#1D1B2E'; ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 1.2;
      ctx.fillRect(-22, -25, 44, 13); ctx.strokeRect(-22, -25, 44, 13);
      ctx.fillStyle = '#FEF08A'; ctx.font = '900 8.5px ui-monospace, monospace';
      ctx.fillText(label, 0, -18.5);

      ctx.restore();
    }
  }

  // L6: Layered 3D Terrain Cross-Section with rich strata (roots, fossils, ice crystals, mineral veins)
  function drawTerrain3D(mArt) {
    var startX = Math.floor(run.camX / 12) * 12 - 24;
    var endX = run.camX + VIEW_W + 36;

    ctx.fillStyle = mArt.soil[mArt.soil.length - 1];
    ctx.beginPath();
    ctx.moveTo(startX - run.camX, VIEW_H + 140);
    for (var wx = startX; wx <= endX; wx += 12) ctx.lineTo(wx - run.camX, terrainY(wx) - run.camY);
    ctx.lineTo(endX - run.camX, VIEW_H + 140);
    ctx.closePath(); ctx.fill();

    ctx.fillStyle = mArt.soil[0];
    ctx.beginPath();
    for (var ux = startX; ux <= endX; ux += 12) {
      var uy = terrainY(ux) - run.camY + 8;
      if (ux === startX) ctx.moveTo(ux - run.camX, uy); else ctx.lineTo(ux - run.camX, uy);
    }
    for (var bx = endX; bx >= startX; bx -= 12) ctx.lineTo(bx - run.camX, terrainY(bx) - run.camY + 54);
    ctx.closePath(); ctx.fill();

    // Rich subsurface geological details
    var detailStep = 68;
    var df = Math.floor((run.camX - 40) / detailStep);
    var dl = Math.ceil((run.camX + VIEW_W + 40) / detailStep);
    for (var dc = df; dc <= dl; dc++) {
      var dx = dc * detailStep + hashFrac(dc, mArt.seed + 7) * 32;
      var dsx = dx - run.camX;
      var topY = terrainY(dx) - run.camY;
      var dsy = topY + 28 + hashFrac(dc, mArt.seed + 13) * 44;

      if (activeMap.id === 'countryside') {
        // Tree roots hanging under grass + pebbles
        ctx.strokeStyle = '#5C341B'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(dsx, topY + 12); ctx.quadraticCurveTo(dsx - 6, topY + 22, dsx + 3, topY + 34); ctx.stroke();
        ctx.fillStyle = 'rgba(82, 45, 24, 0.45)';
        ctx.beginPath(); ctx.ellipse(dsx + 12, dsy, 9, 5, 0.2, 0, Math.PI * 2); ctx.fill();
      } else if (activeMap.id === 'canyon') {
        // Spiral ammonite fossil hidden in deep strata!
        ctx.strokeStyle = 'rgba(254, 215, 170, 0.35)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(dsx, dsy, 7, 0, Math.PI * 1.8); ctx.stroke();
        ctx.beginPath(); ctx.arc(dsx, dsy, 3.5, 0, Math.PI * 1.6); ctx.stroke();
      } else if (activeMap.id === 'desert') {
        ctx.strokeStyle = 'rgba(198, 134, 50, 0.55)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(dsx - 16, dsy); ctx.quadraticCurveTo(dsx, dsy - 5, dsx + 16, dsy); ctx.stroke();
      } else if (activeMap.id === 'arctic') {
        // Ice crystal shard + Y-crack
        ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
        ctx.beginPath(); ctx.moveTo(dsx, dsy - 9); ctx.lineTo(dsx + 6, dsy); ctx.lineTo(dsx, dsy + 9); ctx.lineTo(dsx - 6, dsy); ctx.closePath(); ctx.fill();
      } else {
        // Moon craters + mineral silver-blue vein
        ctx.fillStyle = '#1E293B';
        ctx.beginPath(); ctx.ellipse(dsx, dsy, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.28)'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(dsx - 12, dsy + 14); ctx.lineTo(dsx + 10, dsy + 20); ctx.stroke();
      }
    }

    // v9.0 Volumetric 28° Diagonal Sun/Moon Rays (0 blur)
    var rayColor = activeMap.id === 'canyon' ? 'rgba(253, 186, 116, 0.18)'
      : activeMap.id === 'arctic' ? 'rgba(125, 211, 252, 0.15)'
      : activeMap.id === 'moon' ? 'rgba(186, 230, 253, 0.11)'
      : 'rgba(255, 251, 214, 0.16)';
    var rayScroll = (run.camX * 0.05) % 240;
    var rayWidths = [48, 72, 56];
    for (var ri = 0; ri < 3; ri++) {
      var rx0 = ((ri * 175 - rayScroll + 480) % 540) - 60;
      var rw = rayWidths[ri];
      var rg = ctx.createLinearGradient(rx0, 0, rx0 - 240, 520);
      rg.addColorStop(0, rayColor);
      rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(rx0, 0);
      ctx.lineTo(rx0 + rw, 0);
      ctx.lineTo(rx0 + rw - 275, 520);
      ctx.lineTo(rx0 - 275, 520);
      ctx.closePath();
      ctx.fill();
    }

    // 3D Beveled Top Crust + v9.0 Under-Crust Cross-Section Shadow (terrainY + 13px)
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(10, 12, 24, 0.32)'; ctx.lineWidth = 10;
    ctx.beginPath();
    for (var sbx = startX; sbx <= endX; sbx += 12) {
      var sby = terrainY(sbx) - run.camY + 13;
      if (sbx === startX) ctx.moveTo(sbx - run.camX, sby); else ctx.lineTo(sbx - run.camX, sby);
    }
    ctx.stroke();

    ctx.strokeStyle = mArt.topShad; ctx.lineWidth = 16;
    ctx.beginPath();
    for (var tx = startX; tx <= endX; tx += 12) {
      var ty = terrainY(tx) - run.camY + 6;
      if (tx === startX) ctx.moveTo(tx - run.camX, ty); else ctx.lineTo(tx - run.camX, ty);
    }
    ctx.stroke();

    ctx.strokeStyle = mArt.topMain; ctx.lineWidth = 11;
    ctx.beginPath();
    for (var mx = startX; mx <= endX; mx += 12) {
      var my = terrainY(mx) - run.camY + 3;
      if (mx === startX) ctx.moveTo(mx - run.camX, my); else ctx.lineTo(mx - run.camX, my);
    }
    ctx.stroke();

    ctx.strokeStyle = mArt.topHi; ctx.lineWidth = 3;
    ctx.beginPath();
    for (var hx = startX; hx <= endX; hx += 12) {
      var hy = terrainY(hx) - run.camY - 1;
      if (hx === startX) ctx.moveTo(hx - run.camX, hy); else ctx.lineTo(hx - run.camX, hy);
    }
    ctx.stroke();

    // Distance milestone posts every 100m
    var firstPostM = Math.max(100, Math.floor((run.camX - 120) / (100 * PX_PER_M)) * 100);
    for (var m = firstPostM; m <= firstPostM + 400; m += 100) {
      var px = 120 + m * PX_PER_M;
      var sx = px - run.camX;
      if (sx < -30 || sx > VIEW_W + 30) continue;
      var py = terrainY(px) - run.camY;
      ctx.fillStyle = '#E2E8F0'; ctx.fillRect(sx - 2, py - 34, 4, 34);
      ctx.fillStyle = '#1D1B2E'; ctx.fillRect(sx - 21, py - 48, 42, 16);
      ctx.fillStyle = '#FDE047'; ctx.font = '900 9.5px ui-monospace, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(m + 'm', sx, py - 40);
    }
  }

  // ★ NEW v8.0 Layer 7: 3D Surface Hazards & Hard Obstacles
  function drawTerrainHazards3D() {
    var hzArt = getV8Art().hazards;

    // 7A. Surface Hazard Zones (mud, gravel, quicksand, black_ice, moon_dust)
    for (var i = 0; i < run.hazardZones.length; i++) {
      var hz = run.hazardZones[i];
      if (hz.endX < run.camX - 40 || hz.startX > run.camX + VIEW_W + 40) continue;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      var step = 10;

      if (hz.type === 'black_ice') {
        ctx.strokeStyle = hzArt.black_ice.base; ctx.lineWidth = 11;
        ctx.beginPath();
        for (var ix = hz.startX; ix <= hz.endX; ix += step) {
          var iy = terrainY(ix) - run.camY + 2;
          if (ix === hz.startX) ctx.moveTo(ix - run.camX, iy); else ctx.lineTo(ix - run.camX, iy);
        }
        ctx.stroke();
        ctx.strokeStyle = hzArt.black_ice.glaze; ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (var ix2 = hz.startX; ix2 <= hz.endX; ix2 += step) {
          var iy2 = terrainY(ix2) - run.camY - 2;
          if (ix2 === hz.startX) ctx.moveTo(ix2 - run.camX, iy2); else ctx.lineTo(ix2 - run.camX, iy2);
        }
        ctx.stroke();
        // Moving mirror sheen diagonals!
        var sheenShift = (run.camX * 0.25) % 28;
        ctx.strokeStyle = hzArt.black_ice.sheen; ctx.lineWidth = 2;
        for (var shx = hz.startX + 10; shx < hz.endX - 10; shx += 28) {
          var rx = shx - sheenShift;
          if (rx < hz.startX || rx > hz.endX) continue;
          var ssx = rx - run.camX, ssy = terrainY(rx) - run.camY;
          ctx.beginPath(); ctx.moveTo(ssx - 5, ssy + 4); ctx.lineTo(ssx + 5, ssy - 4); ctx.stroke();
        }
      } else if (hz.type === 'quicksand') {
        ctx.strokeStyle = hzArt.quicksand.outer; ctx.lineWidth = 15;
        ctx.beginPath();
        for (var qx = hz.startX; qx <= hz.endX; qx += step) {
          var qy = terrainY(qx) - run.camY + 4;
          if (qx === hz.startX) ctx.moveTo(qx - run.camX, qy); else ctx.lineTo(qx - run.camX, qy);
        }
        ctx.stroke();
        ctx.strokeStyle = hzArt.quicksand.core; ctx.lineWidth = 8; ctx.stroke();
        // Shrinking vortex rings
        var midX = (hz.startX + hz.endX) * 0.5;
        var msx = midX - run.camX, msy = terrainY(midX) - run.camY + 3;
        ctx.strokeStyle = hzArt.quicksand.swirl; ctx.lineWidth = 1.4;
        for (var k = 0; k < 3; k++) {
          var prog = 1 - ((run.elapsed * 0.9 + k * 0.33) % 1);
          ctx.beginPath(); ctx.ellipse(msx, msy, 22 * prog, 5 * prog, 0, 0, Math.PI * 2); ctx.stroke();
        }
      } else {
        // Mud / Gravel / Moon Dust
        var pal = hzArt[hz.type] || hzArt.mud;
        ctx.strokeStyle = pal.rim || pal.outer; ctx.lineWidth = 15;
        ctx.beginPath();
        for (var mx = hz.startX; mx <= hz.endX; mx += step) {
          var my = terrainY(mx) - run.camY + 4;
          if (mx === hz.startX) ctx.moveTo(mx - run.camX, my); else ctx.lineTo(mx - run.camX, my);
        }
        ctx.stroke();
        ctx.strokeStyle = pal.bodyTop || pal.mid; ctx.lineWidth = 9; ctx.stroke();
        if (hz.type === 'mud') {
          // Animated mud bubbles!
          for (var b = 0; b < 4; b++) {
            var bx = hz.startX + ((hz.endX - hz.startX) * (b + 0.5)) / 4;
            var br = 2 + Math.abs(Math.sin(run.elapsed * 3.2 + b)) * 2.5;
            ctx.fillStyle = pal.bubble;
            ctx.beginPath(); ctx.arc(bx - run.camX, terrainY(bx) - run.camY + 2, br, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#C2956E';
            ctx.fillRect(bx - run.camX - 1, terrainY(bx) - run.camY + 0.5, 1.5, 1.5);
          }
        }
      }
      ctx.restore();
    }

    // 7B. Hard 3D Bump Obstacles (log, rock, dune_crest, ice_ridge, meteor_rock, crater_lip)
    for (var oi = 0; oi < run.bumpObstacles.length; oi++) {
      var obs = run.bumpObstacles[oi];
      var sx = obs.x - run.camX;
      if (sx < -50 || sx > VIEW_W + 50) continue;
      var sy = terrainY(obs.x) - run.camY;
      var slopeA = Math.atan(terrainSlope(obs.x));

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(slopeA);

      if (obs.type === 'log') {
        ctx.fillStyle = 'rgba(15, 12, 8, 0.42)';
        ctx.beginPath(); ctx.ellipse(4, 2, 16, 4.5, 0, 0, Math.PI * 2); ctx.fill();
        var lg = ctx.createLinearGradient(0, -14, 0, 2);
        lg.addColorStop(0, '#8B5A2B'); lg.addColorStop(0.5, '#5C3A21'); lg.addColorStop(1, '#382110');
        ctx.fillStyle = lg;
        ctx.fillRect(-13, -13, 22, 14);
        // 3D Cut End with wood rings + moss
        ctx.fillStyle = '#E7C896'; ctx.strokeStyle = '#5C3A21'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(9, -6, 5.5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#9A6B3F'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(9, -6, 2.5, 3.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath(); ctx.arc(-6, -13, 3, 0, Math.PI * 2); ctx.arc(-2, -14, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (obs.type === 'crater_lip') {
        // 2.5D Deep Crater Pit + 2 Raised Rim Lips
        ctx.fillStyle = '#0F172A';
        ctx.beginPath(); ctx.ellipse(0, 4, 26, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(-22, -9); ctx.lineTo(-14, 2); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(22, -9); ctx.lineTo(30, 2); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#475569';
        ctx.beginPath(); ctx.moveTo(-22, -9); ctx.lineTo(-14, 2); ctx.lineTo(-19, 2); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(22, -9); ctx.lineTo(30, 2); ctx.lineTo(25, 2); ctx.closePath(); ctx.fill();
      } else {
        // 3-Facet 3D Rock / Dune Crest / Ice Ridge / Meteor Rock
        var rp = obs.type === 'ice_ridge' ? hzArt.ice_ridge
          : obs.type === 'meteor_rock' ? hzArt.meteor_rock
          : obs.type === 'dune_crest' ? hzArt.dune_crest
          : activeMap.id === 'canyon' ? hzArt.rockCanyon : hzArt.rockMeadow;
        var hw = obs.width * 0.52, hh = obs.height;
        ctx.fillStyle = 'rgba(15, 12, 8, 0.36)';
        ctx.beginPath(); ctx.ellipse(3, 2, hw * 1.08, 4.5, 0, 0, Math.PI * 2); ctx.fill();

        ctx.fillStyle = rp.lit;
        ctx.beginPath(); ctx.moveTo(-hw, 1); ctx.lineTo(-hw * 0.25, -hh); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rp.mid;
        ctx.beginPath(); ctx.moveTo(-hw * 0.25, -hh); ctx.lineTo(hw * 0.45, -hh * 0.72); ctx.lineTo(hw * 0.35, 1); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = rp.dark;
        ctx.beginPath(); ctx.moveTo(hw * 0.45, -hh * 0.72); ctx.lineTo(hw, 1); ctx.lineTo(hw * 0.35, 1); ctx.closePath(); ctx.fill();

        if (obs.type === 'ice_ridge') {
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(-hw * 0.4, -2); ctx.lineTo(0, -hh * 0.85); ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  // ★ NEW v8.0 Layer 8: Tire Tracks Ring Buffer
  function drawTireTracks() {
    for (var i = 0; i < run.tireTracks.length; i++) {
      var tr = run.tireTracks[i];
      ctx.globalAlpha = clamp(tr.life / tr.maxLife, 0, 1);
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = tr.width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tr.x1 - run.camX, tr.y1 - run.camY);
      ctx.lineTo(tr.x2 - run.camX, tr.y2 - run.camY);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // L9: 3D Spinning Coins & Volumetric Red Fuel Cans
  function drawPickups3D() {
    for (var i = 0; i < run.coins.length; i++) {
      var c = run.coins[i];
      if (c.taken) continue;
      var sx = c.x - run.camX;
      var sy = c.y - run.camY + Math.sin(run.elapsed * 4.5 + c.x * 0.03) * 3;
      if (sx < -24 || sx > VIEW_W + 24) continue;

      var r = 12;
      var spin = Math.cos(run.elapsed * 4.5 + c.x * 0.02);
      var rx = Math.max(2.2, r * Math.abs(spin));
      var edgeOff = (spin >= 0 ? -1 : 1) * (1 - Math.abs(spin)) * 3.8;

      ctx.fillStyle = '#B45309';
      ctx.beginPath(); ctx.ellipse(sx + edgeOff, sy, rx, r, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath(); ctx.ellipse(sx, sy, rx, r, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FEF08A';
      ctx.beginPath(); ctx.ellipse(sx - rx * 0.12, sy - 2, rx * 0.72, r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
      if (Math.abs(spin) > 0.45) {
        ctx.fillStyle = '#92400E'; ctx.font = '900 10px ui-monospace, monospace';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(c.val), sx, sy + 0.5);
      }
      if (Math.abs(spin) > 0.82) {
        ctx.fillStyle = '#FFFFFF'; ctx.fillRect(sx - rx * 0.45, sy - 6, 3, 3);
      }
    }

    for (var fi = 0; fi < run.fuelCans.length; fi++) {
      var fc = run.fuelCans[fi];
      if (fc.taken) continue;
      var fx = fc.x - run.camX;
      var fy = fc.y - run.camY + Math.sin(run.elapsed * 3.4) * 3;
      if (fx < -30 || fx > VIEW_W + 30) continue;

      var fg = ctx.createLinearGradient(fx - 12, fy, fx + 12, fy);
      fg.addColorStop(0, '#FF6B6B'); fg.addColorStop(0.5, '#DC2626'); fg.addColorStop(1, '#7F1D1D');
      ctx.fillStyle = fg; ctx.strokeStyle = '#450A0A'; ctx.lineWidth = 1.8;
      ctx.fillRect(fx - 12, fy - 14, 24, 26); ctx.strokeRect(fx - 12, fy - 14, 24, 26);
      ctx.strokeStyle = '#991B1B'; ctx.lineWidth = 3; ctx.strokeRect(fx - 7, fy - 19, 10, 5);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath(); ctx.moveTo(fx + 5, fy - 14); ctx.lineTo(fx + 14, fy - 22); ctx.lineTo(fx + 17, fy - 19); ctx.lineTo(fx + 9, fy - 14); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx - 9, fy - 11); ctx.lineTo(fx - 9, fy + 9); ctx.stroke();
      ctx.fillStyle = '#FFFDF8'; ctx.font = '900 8.5px ui-monospace, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('FUEL', fx, fy + 1);
    }
  }

  // ==================== v8.0 DETAILED 3D VEHICLES (CONTROL ARMS, BRAKE LIGHTS, RIVETS, HIGH LOAD) ====================
  function drawGroundShadow(sx, carScreenY, groundScreenY, slopeAngle, baseRx) {
    var h = Math.max(0, groundScreenY - carScreenY);
    var scale = Math.max(0.32, 1.05 - h / 220);
    var alpha = Math.max(0.08, 0.44 - h / 420);
    ctx.save();
    ctx.translate(sx, groundScreenY + 2);
    ctx.rotate(slopeAngle);
    ctx.fillStyle = 'rgba(12, 14, 24, ' + (alpha * 0.55).toFixed(2) + ')';
    ctx.beginPath(); ctx.ellipse(0, 0, baseRx * scale * 1.18, 7 * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(12, 14, 24, ' + alpha.toFixed(2) + ')';
    ctx.beginPath(); ctx.ellipse(0, 0, baseRx * scale * 0.82, 4.5 * scale, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawControlArms(rearX, wyL, frontX, wyR) {
    // Articulated A-arms connecting chassis center mounts to both wheel hubs!
    var pairs = [[-6, 4, rearX, wyL], [6, 4, frontX, wyR]];
    for (var i = 0; i < pairs.length; i++) {
      var p = pairs[i];
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[2], p[3]); ctx.stroke();
      ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p[0], p[1] - 1); ctx.lineTo(p[2], p[3] - 1); ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.4, 0, Math.PI * 2); ctx.arc(p[2], p[3], 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawCoilSpring(x1, y1, x2, y2, coils, halfW, color) {
    var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    var ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
    ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x1 + nx, y1 + ny); ctx.lineTo(x2 + nx, y2 + ny); ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1);
    for (var i = 1; i <= coils * 2 - 1; i++) {
      var t = i / (coils * 2);
      var side = (i % 2 === 0 ? -1 : 1) * halfW;
      ctx.lineTo(x1 + dx * t + nx * side, y1 + dy * t + ny * side);
    }
    ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawWheel3D(wx, wy, r, lugs, spin, rimTint) {
    ctx.save();
    ctx.translate(wx, wy);

    ctx.save();
    ctx.rotate(spin);
    ctx.fillStyle = '#181A22';
    for (var k = 0; k < lugs; k++) {
      var a = (k * Math.PI * 2) / lugs;
      ctx.save();
      ctx.rotate(a);
      ctx.fillRect(-2.6, -r - 3, 5.2, 4);
      ctx.fillStyle = '#3F4559'; ctx.fillRect(-2, -r - 3, 4, 1.2);
      ctx.fillStyle = '#181A22';
      ctx.restore();
    }
    ctx.restore();

    var tg = ctx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.2, 0, 0, r);
    tg.addColorStop(0, '#383E52'); tg.addColorStop(0.65, '#1C1F2B'); tg.addColorStop(1, '#11131C');
    ctx.fillStyle = tg;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#475569';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath(); ctx.arc(r * 0.34, -r * 0.24, r * 0.18, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.rotate(spin);
    ctx.strokeStyle = rimTint || '#E2E8F0'; ctx.lineWidth = Math.max(2, r * 0.14);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.58, 0, Math.PI * 2); ctx.stroke();
    for (var s = 0; s < 5; s++) {
      var sa = (s * Math.PI * 2) / 5;
      ctx.strokeStyle = rimTint || '#CBD5E1';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(sa) * r * 0.55, Math.sin(sa) * r * 0.55); ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#CBD5E1'; ctx.beginPath(); ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#334155'; ctx.beginPath(); ctx.arc(0, 0, r * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(-r * 0.1, -r * 0.1, 2, 2);

    ctx.restore();
  }

  function drawDriverRig(vid) {
    var rig = getDriverHeadLocal(vid, run.bodyLean, run.headTilt);

    if (vid === 'jeep') {
      ctx.strokeStyle = '#FACC15'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(rig.shoulderX - 2, rig.shoulderY + 1);
      var flutter = Math.sin(run.elapsed * 18) * 3.5;
      var trail = clamp(Math.abs(run.vx) * 0.06, 8, 22);
      ctx.quadraticCurveTo(rig.shoulderX - trail * 0.6, rig.shoulderY + flutter, rig.shoulderX - trail, rig.shoulderY - 2 - flutter);
      ctx.stroke();
    }

    ctx.strokeStyle = vid === 'jeep' ? '#1E3A8A' : vid === 'motocross' ? '#1F2937' : vid === 'monster' ? '#14532D' : '#0F172A';
    ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(rig.seatX, rig.seatY); ctx.lineTo(rig.shoulderX, rig.shoulderY); ctx.stroke();
    ctx.strokeStyle = vid === 'motocross' ? '#F97316' : 'rgba(255,255,255,0.22)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rig.seatX + 2, rig.seatY - 1); ctx.lineTo(rig.shoulderX + 2, rig.shoulderY); ctx.stroke();

    var elbowX = (rig.shoulderX + rig.handleX) * 0.5 - 2;
    var elbowY = (rig.shoulderY + rig.handleY) * 0.5 + 5;
    ctx.strokeStyle = vid === 'motocross' ? '#F97316' : '#334155'; ctx.lineWidth = 4.2; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(rig.shoulderX + 1, rig.shoulderY + 2); ctx.lineTo(elbowX, elbowY); ctx.lineTo(rig.handleX, rig.handleY); ctx.stroke();

    ctx.save();
    ctx.translate(rig.headLocalX, rig.headLocalY);
    ctx.rotate(run.headTilt);
    var hr = rig.helmetR;

    if (vid === 'motocross') {
      ctx.fillStyle = '#FFFDF8'; ctx.strokeStyle = '#1D1B2E'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F97316'; ctx.beginPath(); ctx.arc(0, 0, hr, -Math.PI * 0.9, -Math.PI * 0.15); ctx.fill();
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.ellipse(hr * 0.42, 0, hr * 0.48, hr * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(hr * 0.25, -2.5, 4.5, 2);
    } else if (vid === 'jeep') {
      ctx.fillStyle = '#FDBA74'; ctx.beginPath(); ctx.arc(0, 1, hr * 0.85, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#DC2626'; ctx.beginPath(); ctx.arc(0, -1, hr, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillRect(-1, -3, hr + 4, 3.2);
    } else if (vid === 'monster') {
      ctx.fillStyle = '#FACC15'; ctx.strokeStyle = '#1D1B2E'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F97316'; ctx.fillRect(1, -3, hr - 1, 5);
    } else {
      ctx.fillStyle = '#E2E8F0'; ctx.strokeStyle = '#0284C7'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, hr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#38BDF8'; ctx.fillRect(1, -3, hr - 1, 4.5);
    }
    ctx.restore();
  }

  function drawRivets(points) {
    for (var i = 0; i < points.length; i++) {
      ctx.fillStyle = '#0F172A'; ctx.beginPath(); ctx.arc(points[i][0], points[i][1], 1.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(points[i][0] - 0.8, points[i][1] - 0.8, 0.9, 0.9);
    }
  }

  function drawBrakeLight3D(vid) {
    var fb = getV8Art().vehicleFeedback;
    var pt = fb.tailLightLocal[vid] || [-41, -10];
    var braking = isBrakePressed();
    if (braking) {
      // Bright red brake glow halo + rearward red light cone!
      ctx.fillStyle = fb.brakeGlow;
      ctx.beginPath(); ctx.moveTo(pt[0], pt[1]); ctx.lineTo(pt[0] - 34, pt[1] - 11); ctx.lineTo(pt[0] - 34, pt[1] + 11); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
      ctx.beginPath(); ctx.ellipse(pt[0] - 4, pt[1], 16, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#FF1E42'; ctx.fillRect(pt[0] - 2, pt[1] - 4, 4, 8);
      ctx.fillStyle = fb.brakeCore; ctx.fillRect(pt[0] - 1, pt[1] - 2, 2, 4);
    } else {
      ctx.fillStyle = '#7F1D1D'; ctx.fillRect(pt[0] - 1.5, pt[1] - 3.5, 3, 7);
    }
  }

  function drawVehicle3D() {
    var vid = activeVehicle.id;
    var art = getVehArt(vid);
    var sx = run.x - run.camX;
    var vibY = run.highLoad ? Math.sin(run.elapsed * 58) * 1.3 : 0;
    var sy = run.y - run.camY + run.sinkVisualPx + vibY;
    var groundScreenY = terrainY(run.x) - run.camY;
    var slopeA = Math.atan(terrainSlope(run.x));

    drawGroundShadow(sx, sy + art.wheelR + (art.liftY || 0) + 12, groundScreenY, slopeA, 46);

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(run.angle);

    var wheelDrop = 14 + (art.liftY || 0);
    var wyL = wheelDrop - run.compressL;
    var wyR = wheelDrop - run.compressR;

    // 1. Control Arms + Coil Springs
    drawControlArms(art.rearX, wyL, art.frontX, wyR);
    if (vid === 'monster') {
      ctx.strokeStyle = '#64748B'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-24, -4); ctx.lineTo(art.frontX, wyR); ctx.moveTo(24, -4); ctx.lineTo(art.rearX, wyL); ctx.stroke();
      drawCoilSpring(-22, -6, art.rearX, wyL, 6, 6, art.coil);
      drawCoilSpring(22, -6, art.frontX, wyR, 6, 6, art.coil);
    } else if (vid === 'motocross') {
      drawCoilSpring(-14, -8, art.rearX, wyL, 5, 4.5, art.coil);
      ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(14, -24); ctx.lineTo(art.frontX, wyR); ctx.stroke();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(13, -24); ctx.lineTo(art.frontX - 1, wyR); ctx.stroke();
    } else {
      drawCoilSpring(art.rearX, -2, art.rearX, wyL, 6, 5.2, art.coil);
      drawCoilSpring(art.frontX, -2, art.frontX, wyR, 6, 5.2, art.coil);
    }

    if (vid !== 'rally') drawDriverRig(vid);

    var lift = art.liftY || 0;
    var bodyGrad = ctx.createLinearGradient(0, -24 - lift, 0, 8 - lift * 0.4);
    bodyGrad.addColorStop(0, art.paint[0]);
    bodyGrad.addColorStop(0.45, art.paint[1]);
    bodyGrad.addColorStop(1, art.paint[2]);

    ctx.fillStyle = bodyGrad; ctx.strokeStyle = art.bevelLo; ctx.lineWidth = 2;

    if (vid === 'jeep') {
      // Metal exhaust pipe + Headlight beam cone
      ctx.fillStyle = '#CBD5E1'; ctx.fillRect(-46, 0, 8, 2.2);
      ctx.fillStyle = '#475569'; ctx.fillRect(-46, 2.2, 8, 2.2);
      ctx.fillStyle = 'rgba(255, 248, 210, 0.22)';
      ctx.beginPath(); ctx.moveTo(42, -10); ctx.lineTo(112, -26); ctx.lineTo(112, 8); ctx.closePath(); ctx.fill();

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-40, 4); ctx.lineTo(-40, -14); ctx.lineTo(8, -14); ctx.lineTo(16, -18);
      ctx.lineTo(42, -14); ctx.lineTo(42, 4); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = art.bevelHi; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-39, -13); ctx.lineTo(8, -13); ctx.lineTo(16, -17); ctx.lineTo(41, -13); ctx.stroke();
      drawRivets([[-34, -10], [-14, -10], [6, -10], [26, -10], [34, -10]]);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-28, -14); ctx.lineTo(-24, -34); ctx.lineTo(-6, -34); ctx.lineTo(-2, -14); ctx.stroke();
      ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-24, -34); ctx.lineTo(-6, -34); ctx.stroke();
      ctx.strokeStyle = '#67E8F9'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, -17); ctx.lineTo(6, -32); ctx.stroke();
      ctx.fillStyle = '#E2E8F0'; ctx.fillRect(38, -12, 4, 12);
      ctx.fillStyle = '#FEF08A'; ctx.fillRect(39, -12, 4, 5);
    } else if (vid === 'motocross') {
      // Headlight beam on fork + perforated heat-shield exhaust
      ctx.fillStyle = 'rgba(224, 242, 254, 0.20)';
      ctx.beginPath(); ctx.moveTo(22, -20); ctx.lineTo(86, -32); ctx.lineTo(86, -4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-18, -6); ctx.lineTo(12, -18); ctx.lineTo(4, 2); ctx.closePath(); ctx.stroke();
      ctx.strokeStyle = '#CBD5E1'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(-32, -16); ctx.stroke();
      ctx.fillStyle = '#1E293B'; ctx.fillRect(-20, -10, 2, 2); ctx.fillRect(-15, -7, 2, 2);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-34, -14); ctx.lineTo(-10, -16); ctx.lineTo(12, -22); ctx.lineTo(34, -14);
      ctx.lineTo(24, -10); ctx.lineTo(8, -12); ctx.lineTo(-24, -8); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = art.bevelHi; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(-32, -14); ctx.lineTo(12, -21); ctx.lineTo(32, -14); ctx.stroke();
    } else if (vid === 'monster') {
      var y0 = -20;
      ctx.fillStyle = '#94A3B8'; ctx.fillRect(-24, y0 - 22, 4, 16);
      ctx.fillStyle = 'rgba(255, 250, 210, 0.2)';
      ctx.beginPath(); ctx.moveTo(14, y0 - 22); ctx.lineTo(74, y0 - 34); ctx.lineTo(74, y0 - 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-44, y0 + 6); ctx.lineTo(-44, y0 - 10); ctx.lineTo(-18, y0 - 10);
      ctx.lineTo(-10, y0 - 24); ctx.lineTo(14, y0 - 24); ctx.lineTo(20, y0 - 10);
      ctx.lineTo(46, y0 - 8); ctx.lineTo(46, y0 + 6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = art.bevelHi; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-43, y0 - 9); ctx.lineTo(-18, y0 - 9); ctx.lineTo(-10, y0 - 23); ctx.lineTo(14, y0 - 23); ctx.stroke();
      ctx.fillStyle = '#FACC15'; ctx.fillRect(-38, y0 - 3, 76, 4);
      drawRivets([[-36, y0 + 3], [-16, y0 + 3], [8, y0 + 3], [32, y0 + 3]]);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(0, y0 - 27, 4, 3); ctx.fillRect(6, y0 - 27, 4, 3); ctx.fillRect(12, y0 - 27, 4, 3);
    } else {
      // Cyber Rally: Nose headlight cone + Twin blue-gold exhaust flames + Rivets
      ctx.fillStyle = 'rgba(224, 242, 254, 0.22)';
      ctx.beginPath(); ctx.moveTo(46, -4); ctx.lineTo(110, -18); ctx.lineTo(110, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#CBD5E1'; ctx.fillRect(-50, -1, 6, 4);
      if (isGasPressed() && run.fuel > 0) {
        var fl = 18 + Math.sin(run.elapsed * 52) * 7;
        ctx.fillStyle = '#F59E0B'; ctx.beginPath(); ctx.moveTo(-48, 1); ctx.lineTo(-48 - fl, -4); ctx.lineTo(-48 - fl * 0.85, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#38BDF8'; ctx.beginPath(); ctx.moveTo(-48, 1); ctx.lineTo(-48 - fl * 0.72, -2); ctx.lineTo(-48 - fl * 0.65, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.moveTo(-48, 1); ctx.lineTo(-48 - fl * 0.4, -0.5); ctx.lineTo(-48 - fl * 0.4, 2.5); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-46, 5); ctx.lineTo(-44, -10); ctx.lineTo(-18, -12); ctx.lineTo(-6, -24);
      ctx.lineTo(16, -22); ctx.lineTo(46, -6); ctx.lineTo(46, 5); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#F97316'; ctx.fillRect(-40, -4, 80, 3.5);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(-14, -6, 22, 6);
      drawRivets([[-36, 2], [-18, 2], [14, 2], [34, 2]]);
      ctx.fillStyle = '#0F172A'; ctx.fillRect(-44, -22, 4, 12);
      ctx.fillStyle = '#F97316'; ctx.fillRect(-50, -24, 16, 4);
      ctx.fillStyle = '#F8FAFC'; ctx.fillRect(-48, -18, 12, 3);
      drawDriverRig(vid);
      var cg = ctx.createLinearGradient(-4, -24, 16, -10);
      cg.addColorStop(0, 'rgba(103, 232, 249, 0.78)'); cg.addColorStop(1, 'rgba(14, 116, 144, 0.55)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(-4, -23); ctx.lineTo(16, -21); ctx.lineTo(24, -11); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-2, -21); ctx.lineTo(10, -19); ctx.stroke();
    }

    // Bright Red Brake Light & Glow Cone on ALL 4 vehicles!
    drawBrakeLight3D(vid);

    var rimCol = vid === 'monster' ? '#F59E0B' : '#E2E8F0';
    drawWheel3D(art.rearX, wyL, art.wheelR, art.lugs, run.wheelSpin, rimCol);
    drawWheel3D(art.frontX, wyR, art.wheelR, art.lugs, run.wheelSpin, rimCol);

    ctx.restore();
  }

  // ★ NEW v8.0 Layer 11: Fast Foreground Silhouette (1.18x parallax, low at bottom edge, never blocks BRAKE/GAS!)
  function drawForegroundDepth() {
    var v8 = getV8Art();
    var fgTint = (v8.foregroundTint && v8.foregroundTint[activeMap.id]) || '#0F3D22';
    var scroll = run.camX * (v8.foregroundParallax || 1.18);
    var step = 130;
    var f = Math.floor((scroll - 80) / step);
    var l = Math.ceil((scroll + VIEW_W + 80) / step);

    ctx.save();
    ctx.globalAlpha = 0.36;
    ctx.fillStyle = fgTint;
    for (var i = f; i <= l; i++) {
      var sx = i * step - scroll;
      var h = 24 + hashFrac(i, 91) * 30;
      ctx.beginPath();
      ctx.moveTo(sx - 24, VIEW_H);
      ctx.lineTo(sx - 6, VIEW_H - h);
      ctx.lineTo(sx + 6, VIEW_H - h * 0.72);
      ctx.lineTo(sx + 26, VIEW_H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // ★ v8.2 Layer 13: Dynamic-width Mini Surface Alert Pill above vehicle (⚠ LẦY! (Nâng Lốp) / ⚠ TRƠN! / ⚠ QUÁ DỐC! / ⚠ RÀ PHANH!)
  function drawVehicleSurfaceAlert() {
    if (!run.activeAlertKey) return;
    var alerts = getV8Art().vehicleFeedback.alerts;
    var al = alerts[run.activeAlertKey];
    if (!al) return;

    ctx.save();
    ctx.font = '900 10.5px ui-monospace, monospace';
    var boxW = Math.max(88, Math.min(164, ctx.measureText(al.text).width + 18));
    var sx = clamp(run.x - run.camX, boxW * 0.5 + 8, VIEW_W - boxW * 0.5 - 8);
    var sy = clamp(run.y - run.camY - 62, 180, VIEW_H - 150);

    ctx.fillStyle = al.bg;
    ctx.strokeStyle = al.border; ctx.lineWidth = 1.8;
    ctx.fillRect(sx - boxW * 0.5, sy - 11, boxW, 22);
    ctx.strokeRect(sx - boxW * 0.5, sy - 11, boxW, 22);
    ctx.fillStyle = al.fg;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(al.text, sx, sy);
    ctx.restore();
  }

  // ★ v9.0 Roadside 3D Vocab Arch — PASS 1 (Back pillar & light curtain BEHIND vehicle)
  function drawVocabArchesBack() {
    if (!run.vocabArches || !run.vocabArches.length) return;
    for (var i = 0; i < run.vocabArches.length; i++) {
      var arch = run.vocabArches[i];
      var sx = arch.x - run.camX;
      if (sx < -120 || sx > VIEW_W + 120) continue;
      var sy = terrainY(arch.x) - run.camY;

      ctx.save();
      // Subtle translucent guide beam through arch
      ctx.fillStyle = arch.passed ? 'rgba(16, 185, 129, 0.22)' : 'rgba(56, 189, 248, 0.14)';
      ctx.fillRect(sx - 16, sy - 118, 34, 118);
      // Back steel pillar (+16px right)
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx + 14, sy - 122, 7, 122);
      ctx.restore();
    }
  }

  // ★ v9.0 Roadside 3D Vocab Arch — PASS 2 (Front 2-tone pillar & 3D LED board IN FRONT OF vehicle!)
  function drawVocabArchesFront() {
    if (!run.vocabArches || !run.vocabArches.length) return;
    var isHard = Storage.getState().settings.hard && !Storage.getState().settings.silent;
    for (var i = 0; i < run.vocabArches.length; i++) {
      var arch = run.vocabArches[i];
      var sx = arch.x - run.camX;
      if (sx < -130 || sx > VIEW_W + 130) continue;
      var sy = terrainY(arch.x) - run.camY;
      var w = arch.wordObj;
      var mean = String(w.meaningVi || w.correct || '');

      ctx.save();
      // Ground shadow + 2-tone foreground steel pillar (-18px left)
      ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
      ctx.beginPath(); ctx.ellipse(sx - 14, sy + 2, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#E2E8F0'; ctx.fillRect(sx - 18, sy - 126, 4.5, 126);
      ctx.fillStyle = '#475569'; ctx.fillRect(sx - 13.5, sy - 126, 4.5, 126);
      // Yellow/dark warning base stripes
      ctx.fillStyle = '#FACC15'; ctx.fillRect(sx - 19, sy - 16, 11, 5);
      ctx.fillStyle = '#1D1B2E'; ctx.fillRect(sx - 19, sy - 11, 11, 5);

      // 3D LED Signboard (176 x 44px) at top of arch
      var bx = sx - 88;
      var by = sy - 144;
      var bw = 176;
      var bh = 44;
      var borderCol = arch.flashTimer > 0 ? '#FFFFFF' : (arch.passed ? '#10B981' : '#38BDF8');

      // 3D Extruded shadow block (+3, +4)
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(bx + 3, by + 4, bw, bh);
      // Main LED body
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = borderCol;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);

      // Line 1: WORD + +15 Gold badge
      ctx.font = '900 13.5px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FEF08A';
      var wordStr = String(w.word || '').toUpperCase();
      ctx.fillText(wordStr.length > 13 ? wordStr.slice(0, 12) + '…' : wordStr, bx + 9, by + 15);

      ctx.font = '900 10.5px ui-monospace, monospace';
      ctx.textAlign = 'right';
      ctx.fillStyle = arch.passed ? '#34D399' : '#FACC15';
      ctx.fillText(arch.passed ? '✓ +15🪙' : '+15🪙', bx + bw - 8, by + 15);

      // Line 2: Vietnamese meaning (or audio hint in HARD mode)
      ctx.font = '700 11px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#F8FAFC';
      var subText = isHard ? '🔊 Nghe phát âm (Hard)' : ('→ ' + mean);
      ctx.fillText(subText, bx + 9, by + 32, 160);
      ctx.restore();
    }
  }

  function render() {
    if (!ctx || !run) return;
    var mArt = getMapArt(activeMap.id);
    ctx.save();
    if (run.shakeTimer > 0) {
      ctx.translate((Math.random() * 2 - 1) * run.shakeAmp, (Math.random() * 2 - 1) * run.shakeAmp);
    }

    drawSkyAndCelestials(mArt);      // 1
    drawFarMountains3D(mArt);        // 2
    drawMidground(mArt);             // 3
    drawRoadsideProps(mArt);         // 4
    drawWarningSignposts();          // 5
    drawTerrain3D(mArt);             // 6
    drawTerrainHazards3D();          // 7
    drawTireTracks();                // 8
    drawPickups3D();                 // 9
    drawVocabArchesBack();           // 9.5a (Back of 3D Vocab Arch)
    drawVehicle3D();                 // 10
    drawVocabArchesFront();          // 10.5b (Front pillar & LED sign — car drives THROUGH!)
    drawForegroundDepth();           // 11

    // 12. Weather + Particles + Sparks
    if (activeMap.weather === 'snow') {
      for (var wi = 0; wi < run.weather.length; wi++) {
        var wp = run.weather[wi];
        ctx.fillStyle = wp.near ? 'rgba(255, 255, 255, 0.86)' : 'rgba(224, 242, 254, 0.42)';
        ctx.beginPath(); ctx.arc(wp.x, wp.y, wp.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    for (var qi = 0; qi < run.particles.length; qi++) {
      var pt = run.particles[qi];
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x - run.camX, pt.y - run.camY, pt.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (var spi = 0; spi < run.sparks.length; spi++) {
      var sp = run.sparks[spi];
      ctx.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1);
      ctx.strokeStyle = sp.color; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sp.x - run.camX, sp.y - run.camY);
      ctx.lineTo(sp.x - sp.vx * 0.03 - run.camX, sp.y - sp.vy * 0.03 - run.camY);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 13. Vehicle Surface Alert
    drawVehicleSurfaceAlert();

    // 14. Floating Texts + HUD Pills
    for (var fi = 0; fi < run.floatingTexts.length; fi++) {
      var ft = run.floatingTexts[fi];
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = '900 ' + Math.round(14 * ft.scale) + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      var fx = clamp(ft.x - run.camX, 75, VIEW_W - 75);
      var fy = clamp(ft.y - run.camY, 155, VIEW_H - 120);
      ctx.fillStyle = '#0F172A'; ctx.fillText(ft.text, fx + 1.5, fy + 1.5);
      ctx.fillStyle = ft.color; ctx.fillText(ft.text, fx, fy);
    }
    ctx.globalAlpha = 1;

    if (run.fuel < 22 && Math.floor(run.elapsed * 6) % 2 === 0) {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)'; ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, VIEW_W - 8, VIEW_H - 8);
    }

    var nextFuelDist = null;
    for (var nfi = 0; nfi < run.fuelCans.length; nfi++) {
      var nfc = run.fuelCans[nfi];
      if (!nfc.taken && nfc.x > run.x - 10) {
        var dm = Math.max(0, Math.round((nfc.x - run.x) / PX_PER_M));
        if (nextFuelDist === null || dm < nextFuelDist) nextFuelDist = dm;
      }
    }
    if (nextFuelDist !== null) {
      var lowFuel = run.fuel < 28;
      ctx.fillStyle = lowFuel ? 'rgba(153, 27, 27, 0.88)' : 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(14, 148, 108, 24);
      ctx.strokeStyle = lowFuel ? '#FCA5A5' : '#EF4444'; ctx.lineWidth = 1.6;
      ctx.strokeRect(14, 148, 108, 24);
      ctx.fillStyle = '#FFFDF8'; ctx.font = '900 11px ui-monospace, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('⛽ ' + nextFuelDist + 'm →', 68, 160);
    }

    if (activeMap.gravity < 0.9) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.fillRect(VIEW_W - 118, 148, 104, 24);
      ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 1.5;
      ctx.strokeRect(VIEW_W - 118, 148, 104, 24);
      ctx.fillStyle = '#38BDF8'; ctx.font = '900 10.5px ui-monospace, monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🌙 GRAVITY ' + activeMap.gravity + 'g', VIEW_W - 66, 160);
    }

    ctx.restore();
  }

  function loop(nowMs) {
    if (mode === 'IDLE') return;
    var dt = Math.min((nowMs - lastTimeMs) / 1000, 0.05);
    lastTimeMs = nowMs;
    if (mode === 'PLAYING') {
      update(dt);
    }
    render();
    rafId = window.requestAnimationFrame(loop);
  }

  // ==================== MULTI-TOUCH POINTER SET PEDAL BINDING ====================
  function bindPedal(btn, pointerSet) {
    if (!btn) return;
    var down = function (e) {
      e.preventDefault();
      AudioSys.unlock();
      pointerSet.add(e.pointerId);
      btn.classList.add('pressed');
      try { btn.setPointerCapture(e.pointerId); } catch (_e) {}
    };
    var release = function (e) {
      pointerSet.delete(e.pointerId);
      if (pointerSet.size === 0) btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    btn.addEventListener('lostpointercapture', release);
  }

  function bindEvents() {
    bindPedal(dom.btnBrake, activeBrakePointers);
    bindPedal(dom.btnGas, activeGasPointers);

    if (dom.btnReplay) {
      dom.btnReplay.addEventListener('click', function () {
        AudioSys.unlock();
        if (run && run.lastWord) AudioSys.speakWord(run.lastWord.word);
      });
    }
    if (dom.btnSilent) dom.btnSilent.addEventListener('click', function () { if (callbacks && callbacks.toggleSilent) callbacks.toggleSilent(); });
    if (dom.btnHard) dom.btnHard.addEventListener('click', function () { if (callbacks && callbacks.toggleHard) callbacks.toggleHard(); });
    if (dom.btnPause) dom.btnPause.addEventListener('click', pauseGame);
    if (dom.btnResume) dom.btnResume.addEventListener('click', resumeGame);
    if (dom.btnPauseRestart) dom.btnPauseRestart.addEventListener('click', function () { start(activeLevel, vocabData); });
    if (dom.btnPauseHub) dom.btnPauseHub.addEventListener('click', function () { if (callbacks && callbacks.returnToHub) callbacks.returnToHub('games'); });

    if (dom.btnReviveAd) {
      dom.btnReviveAd.addEventListener('click', function () {
        Ads.showRewarded('rider_revive', function (res) {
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
            showToast('🪙 Đã nhân đôi Vàng chuyến leo dốc!', 1500);
          } else showToast('Đang Offline — không thể xem quảng cáo.', 1500);
        });
      });
    }

    if (dom.btnGoReplay) dom.btnGoReplay.addEventListener('click', function () { start(activeLevel, vocabData); });
    if (dom.btnGoGarage) dom.btnGoGarage.addEventListener('click', function () { if (callbacks && callbacks.openGarage) callbacks.openGarage(); });
    if (dom.btnGoExam) dom.btnGoExam.addEventListener('click', function () { if (callbacks && callbacks.openExam) callbacks.openExam('full'); });
    if (dom.btnGoGrid) dom.btnGoGrid.addEventListener('click', function () { if (callbacks && callbacks.switchGame) callbacks.switchGame('word_grid', { mode: 'ladder' }); });
    if (dom.btnGoHub) dom.btnGoHub.addEventListener('click', function () { if (callbacks && callbacks.returnToHub) callbacks.returnToHub('games'); });

    // v9.0 Free Vocab Revive Modal Listeners
    if (dom.reviveSpeak) {
      dom.reviveSpeak.addEventListener('click', function () {
        AudioSys.unlock();
        if (run && run.reviveQuiz && run.reviveQuiz.word) AudioSys.speakWord(run.reviveQuiz.word.word);
      });
    }
    if (dom.reviveOpt0) dom.reviveOpt0.addEventListener('click', function () { handleReviveVocabPick(0); });
    if (dom.reviveOpt1) dom.reviveOpt1.addEventListener('click', function () { handleReviveVocabPick(1); });
  }

  function pauseGame() {
    if (mode !== 'PLAYING' || !run) return;
    mode = 'PAUSED';
    clearAllInputs();
    AudioSys.stopSpeech();
    if (dom.pauseSummary) {
      dom.pauseSummary.textContent =
        activeMap.name + ' · ' + activeVehicle.name + ' · ' + run.distM + 'm · ' + run.flipsCount + ' Flip · 🪙+' + run.goldEarned;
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
      if (run && run.lastWord) AudioSys.speakWord(run.lastWord.word);
      return;
    }
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
      keyInput.brake = true;
      if (dom.btnBrake) dom.btnBrake.classList.add('pressed');
    }
    if (e.code === 'KeyD' || e.code === 'ArrowRight' || e.code === 'KeyW' || e.code === 'ArrowUp') {
      keyInput.gas = true;
      if (dom.btnGas) dom.btnGas.classList.add('pressed');
    }
  }

  function handleKeyUp(e) {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') {
      keyInput.brake = false;
      if (activeBrakePointers.size === 0 && dom.btnBrake) dom.btnBrake.classList.remove('pressed');
    }
    if (e.code === 'KeyD' || e.code === 'ArrowRight' || e.code === 'KeyW' || e.code === 'ArrowUp') {
      keyInput.gas = false;
      if (activeGasPointers.size === 0 && dom.btnGas) dom.btnGas.classList.remove('pressed');
    }
  }

  function handleBlur() {
    clearAllInputs();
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
    vocabData = data || window.VOCAB_CEFR_FALLBACK;
    var st = Storage.getState();
    var poolInfo = Vocab.buildSmartWordPool(vocabData, activeLevel, st.poolMode, st);
    vocabList = poolInfo.words.length ? poolInfo.words : Vocab.getLevelWords(vocabData, activeLevel, Storage.getUnlockedTier(activeLevel));

    run = createRun();
    hideAllModals();
    if (dom.vocabFeedback) dom.vocabFeedback.classList.add('hidden');
    if (dom.vocabWord) dom.vocabWord.textContent = activeMap.name.toUpperCase() + ' · ' + activeVehicle.name.toUpperCase();
    if (dom.vocabSub) dom.vocabSub.textContent = 'Nhấp GAS & rà BRAKE vượt dốc gắt, bùn lầy & đá tảng!';

    syncSettingsUi();
    updateHudDom();

    mode = 'PLAYING';
    lastTimeMs = performance.now();
    if (typeof window.requestAnimationFrame === 'function') {
      rafId = window.requestAnimationFrame(loop);
    }
  }

  function stop() {
    mode = 'IDLE';
    if (rafId && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    clearAllInputs();
    AudioSys.stopSpeech();
    hideAllModals();
  }

  function getDebugState() {
    if (!run) return { mode: mode, run: null };
    var hw = computeHeadWorld(activeVehicle.id, run.x, run.y, run.angle, run.bodyLean, run.headTilt);
    var gY = terrainY(hw.x);
    var gAng = Math.atan(terrainSlope(hw.x));
    return {
      mode: mode,
      mapId: activeMap.id,
      vehicleId: activeVehicle.id,
      x: run.x,
      y: run.y,
      vx: run.vx,
      vy: run.vy,
      angle: run.angle,
      fuel: run.fuel,
      distM: run.distM,
      flipsCount: run.flipsCount,
      failReason: run.failReason,
      archesPassedCount: run.archesPassedCount || 0,
      activeHazardType: run.activeHazardType,
      highLoad: run.highLoad,
      headWorld: { x: hw.x, y: hw.y, helmetR: hw.helmetR },
      groundAtHead: gY,
      relAngle: Math.abs(normalizeAngle(run.angle - gAng)),
    };
  }

  function _testSimulateFall(vehicleId, mapId, angleRad, yAboveGround) {
    var st = Storage.getState();
    if (st.hillClimb) {
      st.hillClimb.activeMapId = mapId || 'countryside';
      st.hillClimb.activeVehicleId = vehicleId || 'motocross';
    }
    run = createRun();
    run.x = 320;
    run.angle = angleRad;
    run.y = terrainY(run.x) - (yAboveGround || 16);
    run.vy = 180;
    run.reviveGrace = 0;
    mode = 'PLAYING';
    for (var step = 0; step < 30 && mode === 'PLAYING'; step++) {
      update(0.016);
    }
    return getDebugState();
  }

  // ★ v8.1 QA Helper: Simulate holding GAS 100% continuously for maxSec seconds!
  function _testHoldGasRun(vehicleId, mapId, maxSec, overrideParts) {
    var st = Storage.getState();
    if (st.hillClimb) {
      st.hillClimb.activeMapId = mapId || 'countryside';
      st.hillClimb.activeVehicleId = vehicleId || 'jeep';
      if (overrideParts && st.hillClimb.upgrades[st.hillClimb.activeVehicleId]) {
        st.hillClimb.upgrades[st.hillClimb.activeVehicleId] = overrideParts;
      }
    }
    run = createRun();
    mode = 'PLAYING';
    clearAllInputs();
    keyInput.gas = true;
    var dt = 1 / 60;
    var steps = Math.round((maxSec || 45) / dt);
    var pausedCount = 0;
    for (var s = 0; s < steps && mode === 'PLAYING'; s++) {
      update(dt);
      if (mode === 'PAUSED' || mode === 'VOCAB_GATE') pausedCount++;
    }
    keyInput.gas = false;
    var dbg = getDebugState();
    dbg.pausedPopupsTriggered = pausedCount;
    return dbg;
  }

  // ★ v8.2 QA Helper: Place vehicle at start of first hazardZone & hold GAS up to 12s -> verify ZERO softlocks!
  function _testHazardPassThrough(vehicleId, mapId, overrideParts) {
    var st = Storage.getState();
    var vid = vehicleId || 'jeep';
    var mid = mapId || 'countryside';
    if (st.hillClimb) {
      st.hillClimb.activeMapId = mid;
      st.hillClimb.activeVehicleId = vid;
      st.hillClimb.upgrades[vid] = overrideParts
        ? { engine: overrideParts.engine || 1, suspension: overrideParts.suspension || 1, tires: overrideParts.tires || 1, fuel: overrideParts.fuel || 1 }
        : { engine: 1, suspension: 1, tires: 1, fuel: 1 };
    }
    run = createRun();
    var hs = activeMap.hazardSpec || { startM: 150 };
    populateWorldAhead(run, (hs.startM + 140) * PX_PER_M + 1200);
    var hz = run.hazardZones[0];
    if (!hz) {
      return { passed: false, startX: 0, endX: 0, finalX: 0, minVxInHz: 0, mode: mode, failReason: 'no_hazard' };
    }

    var art = getVehArt(activeVehicle.id);
    var wheelDrop = 14 + (art.liftY || 0);
    run.x = hz.startX + 4;
    run.maxWorldX = run.x;
    run.distM = Math.floor((run.x - 120) / PX_PER_M);
    run.y = terrainY(run.x) - art.wheelR - wheelDrop;
    run.angle = Math.atan(terrainSlope(run.x));
    run.angVel = 0;
    run.vx = 85;
    run.vy = 0;
    run.fuel = 100;
    run.grounded = true;
    run.reviveGrace = 0;
    mode = 'PLAYING';

    clearAllInputs();
    keyInput.gas = true;
    var dt = 1 / 60;
    var maxSteps = Math.round(12 / dt);
    var minVxInHz = Infinity;
    for (var s = 0; s < maxSteps && mode === 'PLAYING' && run.x <= hz.endX; s++) {
      update(dt);
      if (run.x >= hz.startX && run.x <= hz.endX && run.vx < minVxInHz) {
        minVxInHz = run.vx;
      }
    }
    keyInput.gas = false;
    return {
      passed: run.x > hz.endX && mode === 'PLAYING',
      startX: Math.round(hz.startX),
      endX: Math.round(hz.endX),
      finalX: Math.round(run.x),
      minVxInHz: minVxInHz === Infinity ? Math.round(run.vx) : Math.round(minVxInHz),
      mode: mode,
      failReason: run.failReason || '',
    };
  }

  window.NitroLexiconGame = {
    init: init,
    start: start,
    stop: stop,
    isActive: function () { return mode !== 'IDLE'; },
    syncSettingsUi: syncSettingsUi,
    handleKeyDown: handleKeyDown,
    handleKeyUp: handleKeyUp,
    handleBlur: handleBlur,
    getDriverHeadLocal: getDriverHeadLocal,
    getDebugState: getDebugState,
    _testSimulateFall: _testSimulateFall,
    _testHoldGasRun: _testHoldGasRun,
    _testHazardPassThrough: _testHazardPassThrough,
  };
})();
