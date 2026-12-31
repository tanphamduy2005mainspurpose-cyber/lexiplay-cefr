(function () {
  'use strict';

  var CFG = window.ECHO_CONFIG;
  var FB = CFG.BALANCE.flashBlitz;
  var Storage = window.EchoStorage;
  var AudioSys = window.EchoAudio;
  var Ads = window.AdManager;
  var Vocab = window.VocabCefrLoader;

  var dom = {};
  var callbacks = {};
  var initialized = false;

  var active = false;
  var blitzState = 'IDLE'; // IDLE | PLAYING | PAUSED | OVERTIME_PROMPT | GAME_OVER
  var adBusy = false;
  var rafId = null;
  var advanceTimer = null;
  var lastFrameMs = 0;

  var activeLevelId = 'A1';
  var vocabData = window.VOCAB_CEFR_FALLBACK;
  var run = null;

  function cacheDom() {
    dom.stage = document.getElementById('blitz-stage');
    dom.levelBadge = document.getElementById('blitz-level-badge');
    dom.timerText = document.getElementById('blitz-timer-text');
    dom.timerFill = document.getElementById('blitz-timer-fill');
    dom.scoreVal = document.getElementById('blitz-score-val');
    dom.streakBadge = document.getElementById('blitz-streak-badge');
    dom.goldVal = document.getElementById('blitz-gold-val');
    dom.btnPause = document.getElementById('blitz-btn-pause');

    dom.feverBanner = document.getElementById('blitz-fever-banner');
    dom.feverFill = document.getElementById('blitz-fever-fill');
    dom.btnFreeze = document.getElementById('blitz-btn-freeze');
    dom.deltaFloat = document.getElementById('blitz-delta-float');

    dom.promptCard = document.getElementById('blitz-prompt-card');
    dom.wordText = document.getElementById('blitz-word-text');
    dom.phoneticText = document.getElementById('blitz-phonetic-text');
    dom.clozeExample = document.getElementById('blitz-cloze-example');
    dom.btnReplay = document.getElementById('blitz-btn-replay');
    dom.btnSilent = document.getElementById('blitz-btn-silent');
    dom.btnHard = document.getElementById('blitz-btn-hard');

    dom.choicesWrap = document.getElementById('blitz-choices');
    dom.choiceBtns = [
      document.getElementById('blitz-opt-0'),
      document.getElementById('blitz-opt-1'),
      document.getElementById('blitz-opt-2'),
      document.getElementById('blitz-opt-3'),
    ];

    dom.screens = {
      PAUSED: document.getElementById('blitz-screen-pause'),
      OVERTIME_PROMPT: document.getElementById('blitz-screen-overtime'),
      GAME_OVER: document.getElementById('blitz-screen-gameover'),
    };

    dom.pauseSummary = document.getElementById('blitz-pause-summary');
    dom.btnResume = document.getElementById('blitz-btn-resume');
    dom.btnPauseRestart = document.getElementById('blitz-btn-pause-restart');
    dom.btnPauseHub = document.getElementById('blitz-btn-pause-hub');

    dom.overtimeScore = document.getElementById('blitz-overtime-score');
    dom.btnOvertimeAd = document.getElementById('blitz-btn-overtime-ad');
    dom.btnOvertimeSkip = document.getElementById('blitz-btn-overtime-skip');

    dom.goBadges = document.getElementById('blitz-go-badges');
    dom.goScore = document.getElementById('blitz-go-score');
    dom.goBest = document.getElementById('blitz-go-best');
    dom.goStreak = document.getElementById('blitz-go-streak');
    dom.goCorrect = document.getElementById('blitz-go-correct');
    dom.goAccuracy = document.getElementById('blitz-go-acc');
    dom.goGold = document.getElementById('blitz-go-gold');
    dom.btnDoubleGold = document.getElementById('blitz-btn-double-gold');
    dom.goReviewList = document.getElementById('blitz-go-review');
    dom.btnGoReplay = document.getElementById('blitz-btn-go-replay');
    dom.btnGoEcho = document.getElementById('blitz-btn-go-echo');
    dom.btnGoHub = document.getElementById('blitz-btn-go-hub');
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function toast(msg, ms) {
    if (callbacks.showToast) callbacks.showToast(msg, ms);
  }

  function clearAdvanceTimer() {
    if (advanceTimer !== null) {
      clearTimeout(advanceTimer);
      advanceTimer = null;
    }
  }

  function setScreen(nextState) {
    blitzState = nextState;
    Object.keys(dom.screens).forEach(function (k) {
      var el = dom.screens[k];
      if (!el) return;
      var show = k === nextState;
      el.classList.toggle('hidden', !show);
      el.setAttribute('aria-hidden', show ? 'false' : 'true');
    });
  }

  function syncSettingsUi() {
    if (!initialized) return;
    var st = Storage.getState();
    dom.btnSilent.textContent = st.settings.silent ? 'SILENT' : 'AUDIO';
    dom.btnSilent.classList.toggle('silent-on', st.settings.silent);
    dom.btnHard.textContent = st.settings.hard ? 'HARD' : 'NORM';
    dom.btnHard.classList.toggle('hard-on', st.settings.hard);
    dom.btnHard.disabled = st.settings.silent;
    if (active && run && run.currentWord) {
      renderCurrentPrompt();
    }
  }

  function showDeltaPopup(text, isGood) {
    dom.deltaFloat.textContent = text;
    dom.deltaFloat.className = 'blitz-delta mono ' + (isGood ? 'good' : 'bad');
    // Force reflow to restart animation cleanly
    void dom.deltaFloat.offsetWidth;
    dom.deltaFloat.classList.add('pop');
  }

  function createRunState(levelId) {
    var st = Storage.getState();
    activeLevelId = levelId || st.activeLevel || 'A1';
    var poolInfo = Vocab.buildSmartWordPool(vocabData, activeLevelId, st.poolMode, st);

    return {
      levelId: activeLevelId,
      isCustomDeck: Boolean(poolInfo.isCustomDeck),
      timeLeft: FB.durationSec,
      feverActive: false,
      freezes: 0,
      freezeTimer: 0,
      score: 0,
      streak: 0,
      maxStreak: 0,
      correctCount: 0,
      wrongCount: 0,
      goldEarned: 0,
      goldDoubled: false,
      overtimeUsed: false,
      locked: false,
      pendingAdvanceOnResume: false,

      queue: poolInfo.words.slice(),
      pool: poolInfo.words.slice(),
      currentWord: null,
      currentOptions: [],
      missedWords: [],
    };
  }

  function nextWord() {
    if (!run) return;
    clearAdvanceTimer();
    run.locked = false;
    run.pendingAdvanceOnResume = false;

    if (!run.queue.length) {
      run.queue = shuffle(run.pool);
    }
    var w = run.queue.shift();
    run.currentWord = w;

    var distractors = (w.distractors || []).slice(0, 3);
    var opts = [{ text: w.correct, isCorrect: true }];
    for (var i = 0; i < distractors.length; i++) {
      opts.push({ text: distractors[i], isCorrect: false });
    }
    while (opts.length < 4) {
      opts.push({ text: 'nghĩa khác', isCorrect: false });
    }
    run.currentOptions = shuffle(opts);

    renderCurrentPrompt();
    renderOptions();

    // v9.0 CSS 3D Card Flip-In animation!
    if (dom.promptCard) {
      dom.promptCard.classList.remove('is-flip-in');
      void dom.promptCard.offsetWidth;
      dom.promptCard.classList.add('is-flip-in');
    }

    if (!Storage.getState().settings.silent) {
      AudioSys.speakWord(w.word);
    }
  }

  function renderCurrentPrompt() {
    if (!run || !run.currentWord) return;
    var w = run.currentWord;
    var st = Storage.getState();
    var hard = st.settings.hard;
    var silent = st.settings.silent;
    var ttsOk = AudioSys.canUseTts();

    dom.promptCard.classList.remove('flash-correct', 'flash-wrong');

    if (hard && !silent && ttsOk) {
      dom.wordText.textContent = '◉ LISTEN & PICK';
      dom.wordText.classList.add('hard-prompt');
      dom.phoneticText.textContent = 'Hard Audio-Only · +50% 🪙 · Space: Nghe lại';
    } else {
      dom.wordText.textContent = w.word.toUpperCase();
      dom.wordText.classList.remove('hard-prompt');
      dom.phoneticText.textContent = w.phonetic;
    }

    // Blanked example sentence always shown underneath for context recall!
    dom.clozeExample.textContent = '“' + Vocab.buildBlankedExample(w) + '”';
  }

  function renderOptions() {
    for (var i = 0; i < 4; i++) {
      var btn = dom.choiceBtns[i];
      var opt = run.currentOptions[i];
      if (!btn || !opt) continue;
      btn.disabled = false;
      btn.className = 'blitz-opt-btn opt-slot-' + i + ' btn-tactile';
      btn.innerHTML =
        '<span class="opt-key mono">' + (i + 1) + '</span>' +
        '<span class="opt-label">' + opt.text + '</span>';
    }
  }

  function updateHudDom() {
    if (!run) return;
    dom.levelBadge.textContent = run.isCustomDeck ? '📚 CUSTOM' : ('CEFR ' + run.levelId);
    dom.timerText.textContent = run.freezeTimer > 0
      ? ('❄ ' + run.freezeTimer.toFixed(1) + 's')
      : (run.timeLeft.toFixed(1) + 's');
    var pct = Math.max(0, Math.min(100, (run.timeLeft / FB.maxTimeSec) * 100));
    dom.timerFill.style.width = pct.toFixed(1) + '%';
    dom.timerFill.classList.toggle('warn', run.freezeTimer <= 0 && run.timeLeft <= 30 && run.timeLeft > 15);
    dom.timerFill.classList.toggle('danger', run.freezeTimer <= 0 && run.timeLeft <= 15);
    dom.timerText.classList.toggle('danger', run.freezeTimer <= 0 && run.timeLeft <= 15);

    dom.scoreVal.textContent = String(run.score);
    dom.goldVal.textContent = String(run.goldEarned);

    var isFever = Boolean(run.feverActive);
    var isFrozen = run.freezeTimer > 0;
    if (dom.stage) {
      dom.stage.classList.toggle('is-fever', isFever);
      dom.stage.classList.toggle('is-frozen', isFrozen);
    }
    if (dom.feverFill) {
      var fPct = isFever ? 100 : Math.min(100, (run.streak / 5) * 100);
      dom.feverFill.style.width = fPct.toFixed(0) + '%';
    }
    if (dom.btnFreeze) {
      dom.btnFreeze.textContent = isFrozen
        ? ('❄ Đóng băng ' + run.freezeTimer.toFixed(1) + 's')
        : ('❄ Đóng băng 5s (' + run.freezes + ')');
      dom.btnFreeze.disabled = isFrozen || run.freezes <= 0;
    }

    if (isFever) {
      dom.streakBadge.textContent = '🔥 FEVER ×2 (x' + run.streak + ')';
      dom.streakBadge.className = 'blitz-streak mono fever';
      dom.feverBanner.classList.remove('hidden');
      dom.feverBanner.textContent = '🔥 FEVER ×2 ĐIỂM · STREAK ' + run.streak;
    } else {
      dom.feverBanner.classList.add('hidden');
      if (run.streak >= 2) {
        dom.streakBadge.textContent = '🔥 x' + run.streak;
        dom.streakBadge.className = 'blitz-streak mono hot';
      } else {
        dom.streakBadge.textContent = 'STREAK ' + run.streak;
        dom.streakBadge.className = 'blitz-streak mono';
      }
    }
  }

  function triggerFreeze() {
    if (!active || !run || blitzState !== 'PLAYING') return;
    if (run.freezeTimer > 0 || run.freezes <= 0) return;
    AudioSys.unlock();
    run.freezes -= 1;
    run.freezeTimer = (CFG.V9_SPEC && CFG.V9_SPEC.blitz3d.freezeSec) || 5.0;
    AudioSys.sfxLevelUp();
    if (AudioSys.haptic) AudioSys.haptic('fever');
    showDeltaPopup('❄ ĐÓNG BĂNG ĐỒNG HỒ 5.0s!', true);
    updateHudDom();
  }

  function handleOptionPick(index) {
    if (!active || !run || blitzState !== 'PLAYING' || run.locked) return;
    var opt = run.currentOptions[index];
    if (!opt) return;

    AudioSys.unlock();
    run.locked = true;
    var w = run.currentWord;
    var hard = Storage.getState().settings.hard;

    if (opt.isCorrect) {
      run.correctCount += 1;
      run.streak += 1;
      if (run.streak > run.maxStreak) run.maxStreak = run.streak;

      var hitMilestone = run.streak > 0 && run.streak % FB.feverStreakInterval === 0;
      if (run.streak >= FB.feverStreakInterval) {
        run.feverActive = true;
      }
      var gainedFreeze = false;
      var maxF = (CFG.V9_SPEC && CFG.V9_SPEC.blitz3d.maxFreezes) || 2;
      if (hitMilestone && run.freezes < maxF) {
        run.freezes += 1;
        gainedFreeze = true;
      }

      var feverMult = run.feverActive ? FB.feverScoreMult : 1;
      var pts = Math.round(FB.baseScore * (1 + FB.streakScoreFactor * run.streak) * feverMult);
      var goldGain = hard ? Math.round(FB.goldPerCorrect * FB.hardGoldMult) : FB.goldPerCorrect;

      run.score += pts;
      run.goldEarned += goldGain;
      run.timeLeft = Math.min(FB.maxTimeSec, run.timeLeft + FB.correctBonusSec);

      var outcome = Storage.recordWordOutcome(w.id, true);

      dom.choiceBtns[index].classList.add('correct');
      dom.promptCard.classList.add('flash-correct');

      if (hitMilestone) {
        AudioSys.sfxCorrectShockwave();
        if (AudioSys.haptic) AudioSys.haptic('fever');
        showDeltaPopup('🔥 FEVER ×2!' + (gainedFreeze ? ' +1 ❄ Freeze!' : '') + ' +' + pts, true);
      } else {
        AudioSys.sfxPickup('gold');
        if (AudioSys.haptic) AudioSys.haptic('correct');
        showDeltaPopup((outcome.promotedToMastered ? '★ MASTERED ' : '') + '+' + pts + ' · +' + FB.correctBonusSec + 's', true);
      }

      updateHudDom();
      clearAdvanceTimer();
      advanceTimer = setTimeout(function () {
        advanceTimer = null;
        if (!active || !run) return;
        if (blitzState === 'PLAYING') {
          nextWord();
        } else if (blitzState === 'PAUSED') {
          run.pendingAdvanceOnResume = true;
        }
      }, FB.correctAdvanceMs);
    } else {
      run.wrongCount += 1;
      run.streak = 0;
      run.feverActive = false;
      run.timeLeft = Math.max(0, run.timeLeft - FB.wrongPenaltySec);

      Storage.recordWordOutcome(w.id, false);
      run.missedWords = run.missedWords.filter(function (m) { return m.id !== w.id; });
      run.missedWords.unshift(w);
      if (run.missedWords.length > 3) run.missedWords.length = 3;

      dom.choiceBtns[index].classList.add('wrong');
      for (var i = 0; i < run.currentOptions.length; i++) {
        if (run.currentOptions[i].isCorrect) {
          dom.choiceBtns[i].classList.add('correct');
          break;
        }
      }
      dom.promptCard.classList.add('flash-wrong');
      AudioSys.sfxWrongBeacon();
      showDeltaPopup('✕ -' + FB.wrongPenaltySec.toFixed(1) + 's · ' + w.correct, false);

      updateHudDom();

      if (run.timeLeft <= 0) {
        handleTimeUp();
        return;
      }

      clearAdvanceTimer();
      advanceTimer = setTimeout(function () {
        advanceTimer = null;
        if (!active || !run) return;
        if (blitzState === 'PLAYING') {
          nextWord();
        } else if (blitzState === 'PAUSED') {
          run.pendingAdvanceOnResume = true;
        }
      }, FB.wrongRevealMs);
    }
  }

  function handleTimeUp() {
    if (!run) return;
    clearAdvanceTimer();
    run.timeLeft = 0;
    run.locked = true;
    if (dom.stage) dom.stage.classList.remove('is-fever');
    AudioSys.stopSpeech();
    updateHudDom();

    if (!run.overtimeUsed) {
      dom.overtimeScore.textContent = 'Điểm hiện tại: ' + run.score + ' · Đúng ' + run.correctCount + ' từ';
      dom.btnOvertimeAd.textContent = Ads.isOffline()
        ? '⏱ Bù giờ +15s (Offline — Không khả dụng)'
        : '⏱ Bù giờ +15 giây (Xem Ad · 1 lần/trận)';
      setScreen('OVERTIME_PROMPT');
    } else {
      finalizeGameOver();
    }
  }

  function executeOvertime() {
    if (!run) return;
    run.overtimeUsed = true;
    run.timeLeft = FB.overtimeBonusSec;
    run.locked = false;
    AudioSys.sfxLevelUp();
    setScreen('PLAYING');
    lastFrameMs = performance.now();
    nextWord();
    updateHudDom();
    showDeltaPopup('+' + FB.overtimeBonusSec + 's BÙ GIỜ!', true);
  }

  function finalizeGameOver() {
    if (!run) return;
    clearAdvanceTimer();
    AudioSys.sfxGameOver();
    Ads.markGameFinished();

    Storage.addGold(run.goldEarned);
    var studyBuffBonus = 0;
    var buffRes = Storage.consumeStudyGoldBuff(run.goldEarned);
    if (buffRes.applied) {
      studyBuffBonus = buffRes.bonus;
      run.goldEarned += studyBuffBonus;
    }
    var rec = Storage.recordBlitzRun(run.levelId, run.score, run.maxStreak);

    var totalAns = run.correctCount + run.wrongCount;
    var acc = totalAns > 0 ? Math.round((run.correctCount / totalAns) * 100) : 100;

    dom.goScore.textContent = String(run.score);
    dom.goBest.textContent = String(rec.levelBestScore);
    dom.goStreak.textContent = 'x' + run.maxStreak;
    dom.goCorrect.textContent = String(run.correctCount);
    dom.goAccuracy.textContent = acc + '%';
    dom.goGold.textContent = '+' + run.goldEarned + (studyBuffBonus > 0 ? ' (⚡x1.5)' : Storage.getState().settings.hard ? ' (Hard)' : '');

    dom.goBadges.innerHTML = '';
    var lvTag = document.createElement('span');
    lvTag.className = 'go-badge mono';
    lvTag.textContent = 'CEFR ' + run.levelId;
    dom.goBadges.appendChild(lvTag);
    if (studyBuffBonus > 0) {
      var bTag = document.createElement('span');
      bTag.className = 'go-badge best mono';
      bTag.textContent = '⚡ STUDY BUFF x1.5 (+' + studyBuffBonus + '🪙)';
      dom.goBadges.appendChild(bTag);
    }

    if (rec.newBestScore && run.score > 0) {
      var nb = document.createElement('span');
      nb.className = 'go-badge mono';
      nb.textContent = 'NEW BEST SCORE!';
      dom.goBadges.appendChild(nb);
      if (callbacks.celebrate) callbacks.celebrate('is-cheer', true);
    }

    dom.btnDoubleGold.disabled = run.goldEarned <= 0 || run.goldDoubled;
    dom.btnDoubleGold.textContent = run.goldEarned <= 0
      ? 'Không có Vàng để nhân đôi'
      : '🪙 x2 Vàng trận này (+' + run.goldEarned + ' · Xem Ad)';

    dom.goReviewList.innerHTML = '';
    if (!run.missedWords.length) {
      var empty = document.createElement('div');
      empty.className = 'review-empty';
      empty.textContent = 'Hoàn hảo! Bạn không sai từ nào trong phiên Flash Blitz này.';
      dom.goReviewList.appendChild(empty);
    } else {
      run.missedWords.slice(0, 3).forEach(function (w) {
        var card = document.createElement('div');
        card.className = 'review-card';
        card.innerHTML =
          '<div class="review-info">' +
          '  <div class="review-word-row"><span class="review-word">' + w.word + '</span><span class="review-phonetic mono">' + w.phonetic + '</span></div>' +
          '  <div class="review-meaning">→ ' + w.correct + '</div>' +
          '  <div class="review-example">' + w.example + '</div>' +
          '</div>';
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'review-audio-btn';
        btn.textContent = '🔊';
        btn.addEventListener('click', function () {
          AudioSys.unlock();
          if (AudioSys.isSilent()) { toast('Đang bật SILENT — tắt Silent để nghe phát âm.', 1600); return; }
          AudioSys.speakWord(w.word);
        });
        card.appendChild(btn);
        dom.goReviewList.appendChild(card);
      });
    }

    setScreen('GAME_OVER');
  }

  function openPauseScreen() {
    if (!active || !run || blitzState !== 'PLAYING') return;
    if (dom.stage) dom.stage.classList.remove('is-fever');
    AudioSys.stopSpeech();
    dom.pauseSummary.textContent =
      'CEFR ' + run.levelId + ' · ' + run.timeLeft.toFixed(1) + 's còn lại · ' + run.score + ' điểm';
    setScreen('PAUSED');
  }

  function resumeFromPause() {
    if (!active || !run || blitzState !== 'PAUSED') return;
    lastFrameMs = performance.now();
    setScreen('PLAYING');
    if (run.pendingAdvanceOnResume) {
      nextWord();
    }
  }

  function loop(now) {
    if (!active) {
      rafId = null;
      return;
    }
    var dt = Math.min(Math.max((now - lastFrameMs) / 1000, 0), 0.05);
    lastFrameMs = now;

    if (run && blitzState === 'PLAYING') {
      if (run.freezeTimer > 0) {
        run.freezeTimer = Math.max(0, run.freezeTimer - dt);
      } else {
        run.timeLeft = Math.max(0, run.timeLeft - dt);
      }
      updateHudDom();
      if (run.timeLeft <= 0) {
        handleTimeUp();
      }
    }

    rafId = requestAnimationFrame(loop);
  }

  function handleKeyDown(e) {
    if (!active) return;
    if (blitzState === 'PLAYING') {
      if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        e.preventDefault();
        handleOptionPick(Number(e.key) - 1);
        return;
      }
      if (e.code === 'KeyF') {
        e.preventDefault();
        triggerFreeze();
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        AudioSys.unlock();
        if (run && run.currentWord) {
          if (AudioSys.isSilent()) toast('Đang bật SILENT (Im lặng)', 1400);
          else AudioSys.speakWord(run.currentWord.word);
        }
        return;
      }
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (adBusy) return;
      if (blitzState === 'PLAYING') { e.preventDefault(); openPauseScreen(); }
      else if (blitzState === 'PAUSED') { e.preventDefault(); resumeFromPause(); }
    }
  }

  function handleBlur() {
    if (!active) return;
    if (blitzState === 'PLAYING' && !adBusy) {
      openPauseScreen();
    }
  }

  function start(levelId, data) {
    if (data && Array.isArray(data.words)) vocabData = data;
    stop();
    active = true;
    adBusy = false;
    AudioSys.unlock();
    if (dom.stage) dom.stage.classList.remove('is-fever');
    AudioSys.stopSpeech();
    Ads.resetRunFlags();

    run = createRunState(levelId);
    syncSettingsUi();
    setScreen('PLAYING');
    nextWord();
    updateHudDom();

    lastFrameMs = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function stop() {
    active = false;
    adBusy = false;
    clearAdvanceTimer();
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (dom.stage) dom.stage.classList.remove('is-fever');
    AudioSys.stopSpeech();
    run = null;
    setScreen('IDLE');
  }

  function init(cbs) {
    if (initialized) return;
    initialized = true;
    callbacks = cbs || {};
    cacheDom();

    dom.choiceBtns.forEach(function (btn, idx) {
      if (!btn) return;
      btn.addEventListener('click', function () {
        handleOptionPick(idx);
      });
    });

    AudioSys.onSpeakingChange(function (isSpeaking) {
      if (dom.btnReplay) dom.btnReplay.classList.toggle('speaking', isSpeaking);
    });

    dom.btnReplay.addEventListener('click', function () {
      AudioSys.unlock();
      if (!run || !run.currentWord) return;
      if (AudioSys.isSilent()) { toast('Đang bật SILENT — tắt Silent để nghe phát âm.', 1600); return; }
      AudioSys.speakWord(run.currentWord.word);
    });

    dom.btnSilent.addEventListener('click', function () {
      if (callbacks.toggleSilent) callbacks.toggleSilent();
    });

    dom.btnHard.addEventListener('click', function () {
      if (callbacks.toggleHard) callbacks.toggleHard();
    });

    if (dom.btnFreeze) dom.btnFreeze.addEventListener('click', triggerFreeze);
    dom.btnPause.addEventListener('click', openPauseScreen);
    dom.btnResume.addEventListener('click', resumeFromPause);
    dom.btnPauseRestart.addEventListener('click', function () { start(activeLevelId, vocabData); });
    dom.btnPauseHub.addEventListener('click', function () {
      if (callbacks.returnToHub) callbacks.returnToHub('games');
    });

    dom.btnOvertimeAd.addEventListener('click', function () {
      if (adBusy || !run) return;
      adBusy = true;
      Ads.showRewarded('overtime').then(function (res) {
        adBusy = false;
        if (!active || !run) return;
        if (res.offline) { toast(res.message, 2200); return; }
        if (res.completed) executeOvertime();
      });
    });

    dom.btnOvertimeSkip.addEventListener('click', function () {
      if (!adBusy) finalizeGameOver();
    });

    dom.btnDoubleGold.addEventListener('click', function () {
      if (adBusy || !run || run.goldDoubled || run.goldEarned <= 0) return;
      adBusy = true;
      Ads.showRewarded('double_gold').then(function (res) {
        adBusy = false;
        if (!active || !run) return;
        if (res.offline) { toast(res.message, 2200); return; }
        if (res.completed) {
          var bonus = run.goldEarned;
          run.goldDoubled = true;
          run.goldEarned += bonus;
          Storage.addGold(bonus);
          dom.goGold.textContent = '+' + run.goldEarned + ' (x2!)';
          dom.btnDoubleGold.disabled = true;
          dom.btnDoubleGold.textContent = '✓ Đã nhân đôi Vàng!';
          AudioSys.sfxPickup('gold');
          toast('Đã nhận thêm +' + bonus + ' Vàng!', 1800);
        }
      });
    });

    dom.btnGoReplay.addEventListener('click', function () {
      if (adBusy) return;
      adBusy = true;
      Ads.maybeShowInterstitial().then(function () {
        adBusy = false;
        if (active) start(activeLevelId, vocabData);
      });
    });

    dom.btnGoEcho.addEventListener('click', function () {
      if (adBusy) return;
      adBusy = true;
      Ads.maybeShowInterstitial().then(function () {
        adBusy = false;
        if (callbacks.switchGame) callbacks.switchGame('echo_survivor');
      });
    });

    dom.btnGoHub.addEventListener('click', function () {
      if (adBusy) return;
      adBusy = true;
      Ads.maybeShowInterstitial().then(function () {
        adBusy = false;
        if (callbacks.returnToHub) callbacks.returnToHub('games');
      });
    });
  }

  window.FlashBlitzGame = {
    init: init,
    start: start,
    stop: stop,
    isActive: function () { return active; },
    syncSettingsUi: syncSettingsUi,
    handleKeyDown: handleKeyDown,
    handleBlur: handleBlur,
  };
})();
