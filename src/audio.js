(function () {
  'use strict';

  var cfg = window.ECHO_CONFIG ? window.ECHO_CONFIG.ART_SPEC.audio : {
    masterGain: 0.55,
    ttsDuckGain: 0.28,
    duckAttackSec: 0.04,
    duckReleaseSec: 0.08,
  };

  var ctx = null;
  var masterGain = null;
  var sfxGain = null;
  var bgmGain = null;
  var bgmFilter = null;
  var bgmTimer = null;
  var bgmStep = 0;
  var bgmMode = 'hub'; // 'hub' | 'action'
  var bgmEnabled = true;
  var hapticEnabled = true;
  var silent = false;
  var speaking = false;
  var duckSafetyTimer = null;
  var xpStreak = 0;
  var lastXpTimeMs = 0;
  var preferredVoice = null;
  var speechCallbacks = [];

  var BGM_CFG = (window.ECHO_CONFIG && window.ECHO_CONFIG.V9_SPEC && window.ECHO_CONFIG.V9_SPEC.bgm) || {
    stepMs: 250, baseGain: 0.11, ttsDuckGain: 0.025, lowpassHz: 1100,
  };
  var HAPTIC_PATTERNS = (window.ECHO_CONFIG && window.ECHO_CONFIG.V9_SPEC && window.ECHO_CONFIG.V9_SPEC.haptic) || {
    correct: 15, crash: 40, archPass: [12, 24, 18], fever: [15, 30, 15],
  };
  var ARP_HUB = [261.6, 329.6, 392.0, 493.9, 523.3, 493.9, 392.0, 329.6];
  var ARP_ACTION = [220.0, 261.6, 329.6, 392.0, 440.0, 392.0, 329.6, 261.6];

  try {
    var savedBgm = window.localStorage.getItem('lexiplay_bgm');
    if (savedBgm === '0' || savedBgm === 'false') bgmEnabled = false;
  } catch (_e) {}

  function initContext() {
    if (!ctx) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      try {
        ctx = new AudioCtx();
        sfxGain = ctx.createGain();
        bgmGain = ctx.createGain();
        bgmFilter = ctx.createBiquadFilter();
        bgmFilter.type = 'lowpass';
        bgmFilter.frequency.value = BGM_CFG.lowpassHz;
        masterGain = ctx.createGain();
        sfxGain.gain.value = 1.0;
        bgmGain.gain.value = (silent || !bgmEnabled) ? 0.0 : BGM_CFG.baseGain;
        masterGain.gain.value = silent ? 0.0 : cfg.masterGain;
        sfxGain.connect(masterGain);
        bgmFilter.connect(bgmGain);
        bgmGain.connect(masterGain);
        masterGain.connect(ctx.destination);
      } catch (_err) {
        ctx = null;
        return false;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return Boolean(ctx);
  }

  function playBgmStep() {
    if (silent || !bgmEnabled || !ctx || ctx.state !== 'running' || !bgmFilter) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    var t = ctx.currentTime;
    var notes = bgmMode === 'action' ? ARP_ACTION : ARP_HUB;
    var freq = notes[bgmStep % notes.length];

    // Gentle Triangle Arpeggio (180ms)
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    var end = scheduleEnvelope(g, t, 0.015, 0.18, 0.06);
    osc.connect(g);
    g.connect(bgmFilter);
    osc.start(t);
    osc.stop(end + 0.01);

    // Warm Sine Bass on beat 0 & 4 (420ms)
    if (bgmStep % 4 === 0) {
      var bOsc = ctx.createOscillator();
      var bGain = ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime((bgmStep % 8 === 0) ? 130.8 : 110.0, t);
      var bEnd = scheduleEnvelope(bGain, t, 0.02, 0.42, 0.08);
      bOsc.connect(bGain);
      bGain.connect(bgmFilter);
      bOsc.start(t);
      bOsc.stop(bEnd + 0.01);
    }
    bgmStep = (bgmStep + 1) % 8;
  }

  function startBgm(modeName) {
    if (modeName) bgmMode = modeName;
    if (silent || !bgmEnabled) return;
    if (!initContext()) return;
    if (bgmGain) {
      try { bgmGain.gain.setTargetAtTime(speaking ? BGM_CFG.ttsDuckGain : BGM_CFG.baseGain, ctx.currentTime, 0.05); } catch (_e) {}
    }
    if (!bgmTimer) {
      bgmTimer = setInterval(playBgmStep, BGM_CFG.stepMs);
    }
  }

  function stopBgm() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
    if (ctx && bgmGain) {
      try { bgmGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.04); } catch (_e) {}
    }
  }

  function setBgmEnabled(flag) {
    bgmEnabled = Boolean(flag);
    try { window.localStorage.setItem('lexiplay_bgm', bgmEnabled ? '1' : '0'); } catch (_e) {}
    if (!bgmEnabled || silent) stopBgm();
    else startBgm(bgmMode);
  }

  function isBgmEnabled() {
    return bgmEnabled;
  }

  function setHapticEnabled(flag) {
    hapticEnabled = Boolean(flag);
  }

  function isHapticEnabled() {
    return hapticEnabled;
  }

  function haptic(kind) {
    if (silent || !hapticEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(HAPTIC_PATTERNS[kind] || 15);
      }
    } catch (_e) {}
  }

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stopBgm();
      else if (bgmEnabled && !silent && ctx) startBgm(bgmMode);
    });
  }

  function unlock() {
    initContext();
    pickEnglishVoice();
  }

  function canUseTts() {
    return typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  }

  function pickEnglishVoice() {
    if (!canUseTts()) return null;
    try {
      var voices = window.speechSynthesis.getVoices();
      if (!voices || !voices.length) return preferredVoice;
      var exact = voices.find(function (v) {
        return v.lang && v.lang.toLowerCase() === 'en-us' && /natural|google|samantha|aria|david|zira/i.test(v.name);
      });
      if (exact) {
        preferredVoice = exact;
        return preferredVoice;
      }
      var enUs = voices.find(function (v) {
        return v.lang && v.lang.toLowerCase() === 'en-us';
      });
      if (enUs) {
        preferredVoice = enUs;
        return preferredVoice;
      }
      var enAny = voices.find(function (v) {
        return v.lang && v.lang.toLowerCase().indexOf('en') === 0;
      });
      preferredVoice = enAny || voices[0];
    } catch (_err) {}
    return preferredVoice;
  }

  if (canUseTts() && typeof window.speechSynthesis.onvoiceschanged !== 'undefined') {
    try {
      window.speechSynthesis.onvoiceschanged = function () {
        pickEnglishVoice();
      };
    } catch (_err) {}
  }

  function notifySpeaking(isNowSpeaking) {
    speaking = isNowSpeaking;
    for (var i = 0; i < speechCallbacks.length; i++) {
      try {
        speechCallbacks[i](speaking);
      } catch (_err) {}
    }
  }

  function setDuck(active) {
    if (!ctx || !sfxGain) return;
    try {
      var now = ctx.currentTime;
      if (active) {
        sfxGain.gain.setTargetAtTime(cfg.ttsDuckGain, now, cfg.duckAttackSec);
        if (bgmGain && bgmEnabled && !silent) bgmGain.gain.setTargetAtTime(BGM_CFG.ttsDuckGain, now, 0.04);
      } else {
        sfxGain.gain.setTargetAtTime(1.0, now, cfg.duckReleaseSec);
        if (bgmGain && bgmEnabled && !silent) bgmGain.gain.setTargetAtTime(BGM_CFG.baseGain, now, 0.12);
      }
    } catch (_err) {}
  }

  function stopSpeech() {
    if (duckSafetyTimer) {
      clearTimeout(duckSafetyTimer);
      duckSafetyTimer = null;
    }
    if (canUseTts()) {
      try {
        window.speechSynthesis.cancel();
      } catch (_err) {}
    }
    setDuck(false);
    if (speaking) notifySpeaking(false);
  }

  function setSilent(isSilent) {
    silent = Boolean(isSilent);
    if (silent) {
      stopSpeech();
      stopBgm();
    } else if (bgmEnabled && ctx) {
      startBgm(bgmMode);
    }
    if (ctx && masterGain) {
      try {
        var target = silent ? 0.0 : cfg.masterGain;
        masterGain.gain.setTargetAtTime(target, ctx.currentTime, 0.03);
      } catch (_err) {}
    }
  }

  function isSilent() {
    return silent;
  }

  function isSpeaking() {
    return speaking;
  }

  function onSpeakingChange(cb) {
    if (typeof cb === 'function') speechCallbacks.push(cb);
  }

  function speakWord(text, rate) {
    if (!text) return false;
    if (silent) return false;
    if (!canUseTts()) {
      sfxBeaconSpawn();
      return false;
    }

    initContext();
    stopSpeech();

    try {
      var utter = new window.SpeechSynthesisUtterance(text);
      utter.lang = 'en-US';
      utter.rate = (typeof rate === 'number' && rate >= 0.5 && rate <= 1.5) ? rate : 0.95;
      utter.pitch = 1.0;
      utter.volume = 1.0;
      var voice = pickEnglishVoice();
      if (voice) utter.voice = voice;

      var finished = false;
      var finish = function () {
        if (finished) return;
        finished = true;
        if (duckSafetyTimer) {
          clearTimeout(duckSafetyTimer);
          duckSafetyTimer = null;
        }
        setDuck(false);
        notifySpeaking(false);
      };

      utter.onstart = function () {
        setDuck(true);
        notifySpeaking(true);
      };
      utter.onend = finish;
      utter.onerror = finish;

      setDuck(true);
      notifySpeaking(true);
      window.speechSynthesis.speak(utter);

      // Safety timer if browser suppresses onend
      duckSafetyTimer = setTimeout(finish, 2600);
      return true;
    } catch (_err) {
      setDuck(false);
      notifySpeaking(false);
      return false;
    }
  }

  function readyForSfx() {
    if (silent) return false;
    return initContext();
  }

  // Helper: anti-click envelope (starts at 0.0001, ramps up then down to 0.0001)
  function scheduleEnvelope(gainNode, startTime, attackSec, totalSec, peakGain) {
    var safePeak = Math.max(0.0002, peakGain);
    var endTime = startTime + totalSec;
    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.linearRampToValueAtTime(safePeak, startTime + attackSec);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, endTime);
    return endTime;
  }

  // 1. Shoot (triangle 520->210 exp, ±6% pitch, 45ms, gain 0.065)
  function sfxShoot() {
    if (!readyForSfx()) return;
    var t = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    var pitchJitter = 1 + (Math.random() * 0.12 - 0.06);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitchJitter, t);
    osc.frequency.exponentialRampToValueAtTime(210 * pitchJitter, t + 0.045);

    var end = scheduleEnvelope(gain, t, 0.003, 0.045, 0.065);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(t);
    osc.stop(end + 0.01);
  }

  // 2. Kill (square 260->85 LP 1400Hz + sine 130->55, 95ms, gain 0.11)
  function sfxKill() {
    if (!readyForSfx()) return;
    var t = ctx.currentTime;

    var osc1 = ctx.createOscillator();
    var filter = ctx.createBiquadFilter();
    var gain1 = ctx.createGain();
    osc1.type = 'square';
    osc1.frequency.setValueAtTime(260, t);
    osc1.frequency.exponentialRampToValueAtTime(85, t + 0.095);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, t);
    var end1 = scheduleEnvelope(gain1, t, 0.004, 0.095, 0.075);
    osc1.connect(filter);
    filter.connect(gain1);
    gain1.connect(sfxGain);
    osc1.start(t);
    osc1.stop(end1 + 0.01);

    var osc2 = ctx.createOscillator();
    var gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(130, t);
    osc2.frequency.exponentialRampToValueAtTime(55, t + 0.095);
    var end2 = scheduleEnvelope(gain2, t, 0.004, 0.095, 0.11);
    osc2.connect(gain2);
    gain2.connect(sfxGain);
    osc2.start(t);
    osc2.stop(end2 + 0.01);
  }

  // 3. Pickup (XP escalating sine 660->990 +35Hz streak up to +350Hz; Gold 2-note 880 -> 1320)
  function sfxPickup(type) {
    if (!readyForSfx()) return;
    var t = ctx.currentTime;

    if (type === 'gold') {
      var notes = [880, 1320];
      for (var i = 0; i < notes.length; i++) {
        var st = t + i * 0.045;
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(notes[i], st);
        var e = scheduleEnvelope(g, st, 0.004, 0.07, 0.095);
        o.connect(g);
        g.connect(sfxGain);
        o.start(st);
        o.stop(e + 0.01);
      }
      return;
    }

    var nowMs = performance.now();
    if (nowMs - lastXpTimeMs <= 500) {
      xpStreak = Math.min(10, xpStreak + 1);
    } else {
      xpStreak = 0;
    }
    lastXpTimeMs = nowMs;
    var bonus = Math.min(350, xpStreak * 35);

    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660 + bonus, t);
    osc.frequency.linearRampToValueAtTime(990 + bonus, t + 0.07);
    var end = scheduleEnvelope(gain, t, 0.004, 0.07, 0.095);
    osc.connect(gain);
    gain.connect(sfxGain);
    osc.start(t);
    osc.stop(end + 0.01);
  }

  // 4. Beacon Spawn (sine 440->660 + triangle 880, HP 300Hz, 190ms, gain 0.13)
  function sfxBeaconSpawn() {
    if (!readyForSfx()) return;
    var t = ctx.currentTime;
    var hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(300, t);
    hp.connect(sfxGain);

    var osc1 = ctx.createOscillator();
    var g1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(440, t);
    osc1.frequency.exponentialRampToValueAtTime(660, t + 0.19);
    var end1 = scheduleEnvelope(g1, t, 0.02, 0.19, 0.13);
    osc1.connect(g1);
    g1.connect(hp);
    osc1.start(t);
    osc1.stop(end1 + 0.01);

    var osc2 = ctx.createOscillator();
    var g2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, t);
    var end2 = scheduleEnvelope(g2, t, 0.02, 0.19, 0.04);
    osc2.connect(g2);
    g2.connect(hp);
    osc2.start(t);
    osc2.stop(end2 + 0.01);
  }

  // 5. Correct Beacon — Shockwave (L1 Cmaj chime 4 notes 32ms apart; L2 sub 155->42 LP 260Hz)
  function sfxCorrectShockwave() {
    if (!readyForSfx()) return;
    var t = ctx.currentTime;

    var chime = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < chime.length; i++) {
      var st = t + i * 0.032;
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(chime[i], st);
      var dur = i === chime.length - 1 ? 0.184 : 0.11;
      var e = scheduleEnvelope(g, st, 0.005, dur, 0.15);
      o.connect(g);
      g.connect(sfxGain);
      o.start(st);
      o.stop(e + 0.01);
    }

    var sub = ctx.createOscillator();
    var lp = ctx.createBiquadFilter();
    var sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(155, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.24);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, t);
    var subEnd = scheduleEnvelope(sg, t, 0.005, 0.24, 0.24);
    sub.connect(lp);
    lp.connect(sg);
    sg.connect(sfxGain);
    sub.start(t);
    sub.stop(subEnd + 0.01);
  }

  // 6. Wrong Beacon (sawtooth 2 pulses 75ms apart, LP 580Hz, 180ms, gain 0.13)
  function sfxWrongBeacon() {
    if (!readyForSfx()) return;
    var t = ctx.currentTime;
    var pulses = [
      { start: 0, f1: 190, f2: 165 },
      { start: 0.075, f1: 155, f2: 120 },
    ];
    for (var i = 0; i < pulses.length; i++) {
      var p = pulses[i];
      var st = t + p.start;
      var osc = ctx.createOscillator();
      var lp = ctx.createBiquadFilter();
      var g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(p.f1, st);
      osc.frequency.exponentialRampToValueAtTime(p.f2, st + 0.085);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(580, st);
      var end = scheduleEnvelope(g, st, 0.005, 0.085, 0.13);
      osc.connect(lp);
      lp.connect(g);
      g.connect(sfxGain);
      osc.start(st);
      osc.stop(end + 0.01);
    }
  }

  // 7a. Level Up (Arpeggio A4 -> C#5 -> E5 -> A5 + sine shimmer 1760Hz, 420ms, gain 0.17)
  function sfxLevelUp() {
    if (!readyForSfx()) return;
    var t = ctx.currentTime;
    var notes = [440, 554.37, 659.25, 880];
    for (var i = 0; i < notes.length; i++) {
      var st = t + i * 0.065;
      var dur = i === notes.length - 1 ? 0.22 : 0.12;
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(notes[i], st);
      var end = scheduleEnvelope(g, st, 0.006, dur, 0.17);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(st);
      osc.stop(end + 0.01);
    }
    var shimmerStart = t + 3 * 0.065;
    var shimmer = ctx.createOscillator();
    var sg = ctx.createGain();
    shimmer.type = 'sine';
    shimmer.frequency.setValueAtTime(1760, shimmerStart);
    var sEnd = scheduleEnvelope(sg, shimmerStart, 0.01, 0.22, 0.05);
    shimmer.connect(sg);
    sg.connect(sfxGain);
    shimmer.start(shimmerStart);
    shimmer.stop(sEnd + 0.01);
  }

  // 7b. Game Over (power-down 330 -> 247 -> 165 -> 78 exp, LP 900 -> 220Hz, 520ms, gain 0.17)
  function sfxGameOver() {
    if (!readyForSfx()) return;
    var t = ctx.currentTime;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.exponentialRampToValueAtTime(220, t + 0.52);
    lp.connect(sfxGain);

    var steps = [
      { start: 0, dur: 0.12, f1: 330, f2: 315 },
      { start: 0.12, dur: 0.12, f1: 247, f2: 235 },
      { start: 0.24, dur: 0.28, f1: 165, f2: 78 },
    ];
    for (var i = 0; i < steps.length; i++) {
      var st = t + steps[i].start;
      var o1 = ctx.createOscillator();
      var g1 = ctx.createGain();
      o1.type = 'triangle';
      o1.frequency.setValueAtTime(steps[i].f1, st);
      o1.frequency.exponentialRampToValueAtTime(steps[i].f2, st + steps[i].dur);
      var e1 = scheduleEnvelope(g1, st, 0.008, steps[i].dur, 0.17);
      o1.connect(g1);
      g1.connect(lp);
      o1.start(st);
      o1.stop(e1 + 0.01);

      var o2 = ctx.createOscillator();
      var g2 = ctx.createGain();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(steps[i].f1 * 0.5, st);
      o2.frequency.exponentialRampToValueAtTime(Math.max(40, steps[i].f2 * 0.5), st + steps[i].dur);
      var e2 = scheduleEnvelope(g2, st, 0.008, steps[i].dur, 0.1);
      o2.connect(g2);
      g2.connect(lp);
      o2.start(st);
      o2.stop(e2 + 0.01);
    }
  }

  window.EchoAudio = {
    unlock: unlock,
    setSilent: setSilent,
    isSilent: isSilent,
    setBgmEnabled: setBgmEnabled,
    isBgmEnabled: isBgmEnabled,
    startBgm: startBgm,
    stopBgm: stopBgm,
    setHapticEnabled: setHapticEnabled,
    isHapticEnabled: isHapticEnabled,
    haptic: haptic,
    isSpeaking: isSpeaking,
    canUseTts: canUseTts,
    onSpeakingChange: onSpeakingChange,
    speakWord: speakWord,
    stopSpeech: stopSpeech,
    sfxShoot: sfxShoot,
    sfxKill: sfxKill,
    sfxPickup: sfxPickup,
    sfxBeaconSpawn: sfxBeaconSpawn,
    sfxCorrectShockwave: sfxCorrectShockwave,
    sfxWrongBeacon: sfxWrongBeacon,
    sfxLevelUp: sfxLevelUp,
    sfxGameOver: sfxGameOver,
  };
})();
