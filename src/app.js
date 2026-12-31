(function () {
  'use strict';

  var CFG = window.ECHO_CONFIG;
  var Storage = window.EchoStorage;
  var AudioSys = window.EchoAudio;
  var Ads = window.AdManager;
  var Vocab = window.VocabCefrLoader;
  var Study = window.LexiStudy;

  var vocabData = window.VOCAB_CEFR_FALLBACK;
  var activeView = 'HUB'; // 'HUB' | 'ECHO_SURVIVOR' | 'FLASH_BLITZ' | 'NITRO_LEXICON' | 'WORD_GRID'
  var activeTab = 'study'; // 'study' | 'games' | 'profile'
  var toastTimer = null;

  var dom = {};

  function cacheDom() {
    dom.shell = document.getElementById('game-shell');
    dom.toast = document.getElementById('toast-banner');
    dom.confettiLayer = document.getElementById('confetti-layer');
    dom.mascot = document.getElementById('lexi-mascot');
    dom.btnBgmToggle = document.getElementById('btn-bgm-toggle');
    dom.btnThemeToggle = document.getElementById('btn-theme-toggle');

    // v9.0 Hub Action Strip & Modals
    dom.btnOpenStreak = document.getElementById('btn-open-streak');
    dom.streakDot = document.getElementById('streak-dot');
    dom.btnOpenAchievements = document.getElementById('btn-open-achievements');
    dom.achReadyDot = document.getElementById('ach-ready-dot');
    dom.btnOpenCustomDeck = document.getElementById('btn-open-custom-deck');

    dom.modalCustomDeck = document.getElementById('modal-custom-deck');
    dom.cdNameInput = document.getElementById('cd-name-input');
    dom.cdTextInput = document.getElementById('cd-text-input');
    dom.cdEnableChk = document.getElementById('cd-enable-chk');
    dom.cdStatus = document.getElementById('cd-status');
    dom.cdBtnSave = document.getElementById('cd-btn-save');
    dom.cdBtnClear = document.getElementById('cd-btn-clear');
    dom.cdBtnClose = document.getElementById('cd-btn-close');

    dom.modalStreak = document.getElementById('modal-streak');
    dom.streakDayBadge = document.getElementById('streak-day-badge');
    dom.streakDaysGrid = document.getElementById('streak-days-grid');
    dom.streakBtnClaim = document.getElementById('streak-btn-claim');
    dom.streakBtnClose = document.getElementById('streak-btn-close');

    dom.modalAch = document.getElementById('modal-achievements');
    dom.achSummaryBadge = document.getElementById('ach-summary-badge');
    dom.achList = document.getElementById('ach-list');
    dom.achBtnClose = document.getElementById('ach-btn-close');

    // View containers
    dom.viewHub = document.getElementById('view-hub');
    dom.viewEcho = document.getElementById('view-echo');
    dom.viewBlitz = document.getElementById('view-blitz');
    dom.viewNitro = document.getElementById('view-nitro');
    dom.viewGrid = document.getElementById('view-grid');
    dom.viewExam = document.getElementById('view-exam');

    // Hub header & CEFR bar
    dom.hubGold = document.getElementById('hub-gold-val');
    dom.cefrBar = document.getElementById('cefr-level-bar');
    dom.dqList = document.getElementById('daily-quests-list');
    dom.dqSummaryPill = document.getElementById('dq-summary-pill');
    dom.studyBuffBanner = document.getElementById('study-buff-banner');

    // Hub tab contents & nav buttons
    dom.tabStudy = document.getElementById('tab-study');
    dom.tabGames = document.getElementById('tab-games');
    dom.tabProfile = document.getElementById('tab-profile');
    dom.navBtns = document.querySelectorAll('.hub-nav-btn');

    // Games tab
    dom.poolBtnSmart = document.getElementById('pool-mode-smart');
    dom.poolBtnAll = document.getElementById('pool-mode-all');
    dom.poolSummary = document.getElementById('pool-summary-text');

    dom.echoCefrMeta = document.getElementById('card-echo-cefr');
    dom.echoBestMeta = document.getElementById('card-echo-best');
    dom.btnPlayEcho = document.getElementById('btn-play-echo');
    dom.btnOpenHangar = document.getElementById('btn-open-hangar');

    dom.blitzCefrMeta = document.getElementById('card-blitz-cefr');
    dom.blitzBestMeta = document.getElementById('card-blitz-best');
    dom.btnPlayBlitz = document.getElementById('btn-play-blitz');

    dom.cardHillMaps = document.getElementById('card-hill-maps');
    dom.nitroCefrMeta = document.getElementById('card-nitro-cefr');
    dom.nitroBestMeta = document.getElementById('card-nitro-best');
    dom.btnPlayNitro = document.getElementById('btn-play-nitro');
    dom.btnOpenGarage = document.getElementById('btn-open-garage');
    dom.btnOpenExamFull = document.getElementById('btn-open-exam-full');
    dom.btnOpenExamAbcd = document.getElementById('btn-open-exam-abcd');
    dom.btnOpenExamDict = document.getElementById('btn-open-exam-dict');
    dom.btnOpenExamGrammar = document.getElementById('btn-open-exam-grammar');

    dom.gridCefrMeta = document.getElementById('card-grid-cefr');
    dom.gridBestMeta = document.getElementById('card-grid-best');
    dom.btnPlayGridLadder = document.getElementById('btn-play-grid-ladder');
    dom.btnPlayGridDaily = document.getElementById('btn-play-grid-daily');
    dom.btnPlayGrid3 = document.getElementById('btn-play-grid-3');
    dom.btnPlayGrid4 = document.getElementById('btn-play-grid-4');
    dom.btnPlayGrid9 = document.getElementById('btn-play-grid-9');

    // Profile / Upgrades tab
    dom.profileGold = document.getElementById('profile-gold-val');
    dom.profileMastered = document.getElementById('profile-mastered-val');
    dom.profileEchoBest = document.getElementById('profile-echo-best');
    dom.profileBlitzBest = document.getElementById('profile-blitz-best');
    dom.profileNitroBest = document.getElementById('profile-nitro-best');
    dom.profileGridBest = document.getElementById('profile-grid-best');
    dom.profileCefrGrid = document.getElementById('profile-cefr-grid');
    dom.tierShopList = document.getElementById('hub-tier-shop-list');
    dom.upgradesList = document.getElementById('hub-upgrades-list');
    dom.btnToggleHard = document.getElementById('hub-toggle-hard');
    dom.lblHard = document.getElementById('hub-hard-label');
    dom.btnToggleSilent = document.getElementById('hub-toggle-silent');
    dom.lblSilent = document.getElementById('hub-silent-label');
    dom.btnToggleBgm = document.getElementById('hub-toggle-bgm');
    dom.lblBgm = document.getElementById('hub-bgm-label');
    dom.btnToggleHaptic = document.getElementById('hub-toggle-haptic');
    dom.lblHaptic = document.getElementById('hub-haptic-label');
    dom.chkSimOffline = document.getElementById('chk-sim-offline');

    // v5 Profile Quick Dock & Save Code Backup
    dom.profileBtnHangar = document.getElementById('profile-btn-hangar');
    dom.profileBtnGarage = document.getElementById('profile-btn-garage');
    dom.profileBtnExam = document.getElementById('profile-btn-exam');
    dom.profileLicenseRank = document.getElementById('profile-license-rank');
    dom.btnBackupGen = document.getElementById('btn-backup-generate');
    dom.btnBackupCopy = document.getElementById('btn-backup-copy');
    dom.btnBackupDownload = document.getElementById('btn-backup-download');
    dom.backupOutput = document.getElementById('backup-code-output');
    dom.backupInput = document.getElementById('backup-code-input');
    dom.btnBackupImport = document.getElementById('btn-backup-import');
    dom.backupFileInput = document.getElementById('backup-file-input');
    dom.backupStatus = document.getElementById('backup-status-msg');

    // v5 Hangar & Garage Modals
    dom.modalHangar = document.getElementById('modal-hangar');
    dom.hangarGold = document.getElementById('hangar-gold-val');
    dom.hangarPlanesList = document.getElementById('hangar-planes-list');
    dom.hangarStatsBox = document.getElementById('hangar-stats-box');
    dom.hangarBtnPlay = document.getElementById('hangar-btn-play');
    dom.hangarBtnClose = document.getElementById('hangar-btn-close');

    dom.modalGarage = document.getElementById('modal-garage');
    dom.garageLicenseBadge = document.getElementById('garage-license-badge');
    dom.garageGold = document.getElementById('garage-gold-val');
    dom.garageMapsList = document.getElementById('garage-maps-list');
    dom.garageBikesList = document.getElementById('garage-bikes-list');
    dom.garageStatsBox = document.getElementById('garage-stats-box');
    dom.garageBtnExam = document.getElementById('garage-btn-exam');
    dom.garageBtnPlay = document.getElementById('garage-btn-play');
    dom.garageBtnClose = document.getElementById('garage-btn-close');
  }

  function showToast(msg, durationMs) {
    if (!dom.toast) return;
    dom.toast.textContent = msg;
    dom.toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      dom.toast.classList.add('hidden');
      toastTimer = null;
    }, durationMs || 2200);
  }

  var mascotTimer = null;

  function applyThemeAndCefr() {
    var st = Storage.getState();
    var theme = st.settings.theme === 'dusk' ? 'dusk' : 'day';
    var lv = st.activeLevel || 'A1';
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.setAttribute('data-cefr', lv);
    if (dom.shell) {
      dom.shell.setAttribute('data-theme', theme);
      dom.shell.setAttribute('data-cefr', lv);
    }
    if (dom.btnThemeToggle) {
      dom.btnThemeToggle.setAttribute('aria-label', theme === 'dusk' ? 'Chuyển sang giao diện Sáng ban ngày' : 'Chuyển sang giao diện Tối dịu mắt');
      dom.btnThemeToggle.title = theme === 'dusk' ? 'Đang: Tối dịu mắt (Warm Dusk) — Bấm chuyển Sáng' : 'Đang: Sáng giấy ấm (Daylight) — Bấm chuyển Tối';
      dom.btnThemeToggle.innerHTML = theme === 'dusk'
        ? '<svg viewBox="0 0 24 24" width="18" height="18" fill="#FBBF24" stroke="#FBBF24" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>'
        : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#5B556E" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    }
  }

  function toggleThemeSetting() {
    AudioSys.unlock();
    var cur = Storage.getState().settings.theme === 'dusk' ? 'dusk' : 'day';
    var next = cur === 'dusk' ? 'day' : 'dusk';
    Storage.updateSetting('theme', next);
    applyThemeAndCefr();
    showToast(next === 'dusk' ? '🌙 Đã chuyển: Warm Dusk (Tối dịu mắt)' : '☀️ Đã chuyển: Daylight Paper-Craft (Sáng ấm)', 1500);
  }

  function triggerMascot(mood, withConfetti) {
    if (dom.mascot) {
      dom.mascot.classList.remove('is-idle', 'is-happy', 'is-cheer', 'is-thinking');
      void dom.mascot.offsetWidth;
      dom.mascot.classList.add(mood || 'is-happy');
      if (mascotTimer) clearTimeout(mascotTimer);
      mascotTimer = setTimeout(function () {
        if (dom.mascot) {
          dom.mascot.classList.remove('is-happy', 'is-cheer', 'is-thinking');
          dom.mascot.classList.add('is-idle');
        }
        mascotTimer = null;
      }, 1250);
    }
    if (withConfetti) spawnConfetti();
  }

  function spawnConfetti() {
    if (!dom.confettiLayer) return;
    var palette = (CFG.V4_THEME && CFG.V4_THEME.confettiColors) || ['#16A34A', '#F59E0B', '#F25C3B', '#38BDF8', '#C084FC', '#FDE047'];
    for (var i = 0; i < 24; i++) {
      var piece = document.createElement('span');
      piece.className = 'confetti-piece';
      var angle = (-Math.PI * 0.85) + (i / 23) * (Math.PI * 0.7) + (Math.random() - 0.5) * 0.25;
      var dist = 70 + Math.random() * 145;
      var tx = Math.cos(angle) * dist;
      var ty = Math.sin(angle) * dist + 40;
      var rot = (Math.random() * 540 - 270).toFixed(0) + 'deg';
      piece.style.background = palette[i % palette.length];
      piece.style.setProperty('--tx', tx.toFixed(1) + 'px');
      piece.style.setProperty('--ty', ty.toFixed(1) + 'px');
      piece.style.setProperty('--rot', rot);
      dom.confettiLayer.appendChild(piece);
      (function (el) {
        setTimeout(function () {
          if (el.parentNode) el.parentNode.removeChild(el);
        }, 1150);
      })(piece);
    }
  }

  function syncSettingsEverywhere() {
    var st = Storage.getState();
    applyThemeAndCefr();
    AudioSys.setSilent(st.settings.silent);
    if (AudioSys.setBgmEnabled) AudioSys.setBgmEnabled(st.settings.bgm !== false);
    if (AudioSys.setHapticEnabled) AudioSys.setHapticEnabled(st.settings.haptic !== false);
    Ads.setSimulatedOffline(st.settings.simOffline);
    if (dom.chkSimOffline) dom.chkSimOffline.checked = Boolean(st.settings.simOffline);

    if (dom.btnBgmToggle) {
      var bgmOn = st.settings.bgm !== false && !st.settings.silent;
      dom.btnBgmToggle.textContent = bgmOn ? '🎵' : '🔇';
      dom.btnBgmToggle.title = bgmOn ? 'Nhạc nền BGM: BẬT (Bấm tắt)' : 'Nhạc nền BGM: TẮT (Bấm bật)';
    }
    if (dom.lblBgm && dom.btnToggleBgm) {
      var bOn = st.settings.bgm !== false;
      dom.lblBgm.textContent = bOn ? 'Bật' : 'Tắt';
      dom.btnToggleBgm.classList.toggle('active-silent', !bOn);
    }
    if (dom.lblHaptic && dom.btnToggleHaptic) {
      var hOn = st.settings.haptic !== false;
      dom.lblHaptic.textContent = hOn ? 'Bật' : 'Tắt';
      dom.btnToggleHaptic.classList.toggle('active-silent', !hOn);
    }

    if (dom.lblHard && dom.btnToggleHard) {
      dom.lblHard.textContent = st.settings.silent
        ? 'Khóa (Silent bật)'
        : st.settings.hard
          ? 'Hard (+50% 🪙)'
          : 'Normal';
      dom.btnToggleHard.classList.toggle('active-hard', st.settings.hard);
      dom.btnToggleHard.disabled = st.settings.silent;
    }

    if (dom.lblSilent && dom.btnToggleSilent) {
      dom.lblSilent.textContent = st.settings.silent ? 'Im lặng' : 'Bật';
      dom.btnToggleSilent.classList.toggle('active-silent', st.settings.silent);
    }

    if (window.EchoSurvivorGame && window.EchoSurvivorGame.syncSettingsUi) window.EchoSurvivorGame.syncSettingsUi();
    if (window.FlashBlitzGame && window.FlashBlitzGame.syncSettingsUi) window.FlashBlitzGame.syncSettingsUi();
    if (window.NitroLexiconGame && window.NitroLexiconGame.syncSettingsUi) window.NitroLexiconGame.syncSettingsUi();
    if (window.WordGridGame && window.WordGridGame.syncSettingsUi) window.WordGridGame.syncSettingsUi();
  }

  function toggleSilentSetting() {
    AudioSys.unlock();
    var next = !Storage.getState().settings.silent;
    Storage.updateSetting('silent', next);
    syncSettingsEverywhere();
    showToast(
      next ? 'Đã bật SILENT (Im lặng hoàn toàn · tự khóa chế độ Hard)' : 'Đã bật âm thanh & giọng đọc en-US',
      1700
    );
  }

  function toggleHardSetting() {
    AudioSys.unlock();
    var st = Storage.getState();
    if (st.settings.silent) {
      showToast('Hãy tắt SILENT trước khi bật Hard Audio-Only.', 1800);
      return;
    }
    var next = !st.settings.hard;
    Storage.updateSetting('hard', next);
    syncSettingsEverywhere();
    showToast(
      next ? 'HARD MODE: Ẩn chữ ở cả 4 game · Thưởng +50% Vàng!' : 'NORMAL MODE: Hiện đầy đủ từ vựng & nghĩa',
      1700
    );
  }

  function renderCefrBar() {
    var st = Storage.getState();
    dom.cefrBar.innerHTML = '';

    CFG.CEFR_ORDER.forEach(function (lv) {
      var unlockedTier = Storage.getUnlockedTier(lv);
      var unlockedWords = Vocab.getLevelWords(vocabData, lv, unlockedTier);
      var stat = Storage.getLevelStats(unlockedWords);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cefr-pill mono' + (st.activeLevel === lv ? ' active' : '');
      btn.setAttribute('data-level', lv);
      btn.innerHTML =
        '<span class="cefr-code">' + lv + '</span>' +
        '<span class="cefr-mini">' + stat.studied + '/' + stat.total + '</span>' +
        '<span class="cefr-tier-tag">T' + unlockedTier + '</span>' +
        (stat.weak > 0 ? '<span class="cefr-weak-dot" title="' + stat.weak + ' từ cần ôn"></span>' : '');

      btn.addEventListener('click', function () {
        AudioSys.unlock();
        if (st.activeLevel === lv) return;
        Storage.setActiveLevel(lv);
        refreshHub(true);
        showToast('Đã chuyển cấp độ: ' + CFG.getCefrSpec(lv).cambridgeLabel, 1400);
      });

      dom.cefrBar.appendChild(btn);
    });
  }

  function formatDifficultyStars(n) {
    var s = Math.max(1, Math.min(5, Math.floor(n || 1)));
    var out = '';
    for (var i = 0; i < 5; i++) out += i < s ? '★' : '☆';
    return out;
  }

  function renderDailyQuestsAndBuff() {
    if (dom.studyBuffBanner) {
      dom.studyBuffBanner.classList.toggle('hidden', !Storage.hasStudyGoldBuff());
    }
    if (!dom.dqList) return;
    var quests = Storage.getDailyQuests();
    var doneCount = quests.filter(function (q) { return q.claimed || q.ready; }).length;
    if (dom.dqSummaryPill) {
      dom.dqSummaryPill.textContent = doneCount + '/' + quests.length + ' XONG';
    }
    dom.dqList.innerHTML = '';
    quests.forEach(function (q) {
      var row = document.createElement('div');
      row.className = 'dq-row' + (q.claimed ? ' is-claimed' : q.ready ? ' is-ready' : '');
      var pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
      row.innerHTML =
        '<div class="dq-info">' +
        '  <div class="dq-name">' + q.title + ' <span class="dq-prog mono">(' + q.progress + '/' + q.target + q.unit + ')</span></div>' +
        '  <div class="dq-bar"><div style="width:' + pct + '%"></div></div>' +
        '</div>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dq-claim-btn mono' + (q.ready ? ' is-ready' : '');
      if (q.claimed) {
        btn.textContent = 'ĐÃ NHẬN ✓';
        btn.disabled = true;
      } else if (q.ready) {
        btn.textContent = 'NHẬN +' + q.reward + '🪙';
        btn.addEventListener('click', function () {
          AudioSys.unlock();
          var res = Storage.claimDailyQuest(q.id);
          if (res.ok) {
            AudioSys.sfxLevelUp();
            triggerMascot('is-cheer', true);
            refreshHub(false);
            showToast('🎯 Hoàn thành nhiệm vụ ngày! Nhận +' + res.reward + '🪙!', 2000);
          }
        });
      } else {
        btn.textContent = '+' + q.reward + '🪙';
        btn.disabled = true;
      }
      row.appendChild(btn);
      dom.dqList.appendChild(row);
    });
  }

  function renderGamesTab() {
    renderDailyQuestsAndBuff();
    var st = Storage.getState();
    var lv = st.activeLevel;
    var spec = CFG.getCefrSpec(lv);
    var unlockedTier = Storage.getUnlockedTier(lv);
    var poolInfo = Vocab.buildSmartWordPool(vocabData, lv, st.poolMode, st);

    dom.poolBtnSmart.classList.toggle('active', st.poolMode === 'smart');
    dom.poolBtnAll.classList.toggle('active', st.poolMode === 'all');
    dom.poolBtnAll.textContent = 'Toàn bộ ' + poolInfo.unlockedCount + ' từ ' + lv;

    if (st.poolMode === 'smart') {
      if (poolInfo.modeUsed === 'fallback_all') {
        dom.poolSummary.textContent =
          'Smart Pool ' + lv + ' (Tier ' + unlockedTier + ' · ' + poolInfo.unlockedCount + ' từ đã mở): Chưa đủ 5 từ đã học → tự nạp toàn bộ từ đã mở để chơi ngay.';
      } else {
        dom.poolSummary.textContent =
          'Smart Pool ' + lv + ' (Tier ' + unlockedTier + '): Đang ôn ' + poolInfo.words.length + ' từ (Ưu tiên ' + poolInfo.weakCount + ' từ yếu → đã học).';
      }
    } else {
      dom.poolSummary.textContent =
        'Toàn bộ ' + poolInfo.unlockedCount + ' từ đã mở của ' + lv + ' (Tier ' + unlockedTier + ' · vẫn ưu tiên từ yếu).';
    }

    // Game #1: Echo Survivor · Boss Turns (360° Joystick + Auto-Aim + Turn Bosses)
    var esLvl = st.stats.echoSurvivor.byLevel[lv] || { bestWave: 0, bestScore: 0 };
    var actPlane = CFG.getPlaneById(st.planes ? st.planes.activePlaneId : 'viper');
    dom.echoCefrMeta.textContent =
      lv + ' · ' + actPlane.name + ' · 360° Joystick + Boss theo Turn';
    dom.echoBestMeta.textContent =
      'Kỷ lục ' + lv + ': Turn ' + esLvl.bestWave + ' · ' + esLvl.bestScore + ' điểm · Hạ ' + (st.stats.echoSurvivor.bossesDefeated || 0) + ' Boss';

    // Game #2: Flash Blitz
    var fbLvl = st.stats.flashBlitz.byLevel[lv] || { bestScore: 0, bestStreak: 0 };
    dom.blitzCefrMeta.textContent = lv + ' · 60 giây · 4 đáp án · Fever x2 (Streak 5)';
    dom.blitzBestMeta.textContent = 'Kỷ lục ' + lv + ': ' + fbLvl.bestScore + ' điểm · Max Streak x' + fbLvl.bestStreak;

    // Game #3: Hill Climb Lexicon 2D (5 Maps with Clear Difficulty Stars + 4 Vehicles)
    var hc = st.hillClimb || { activeMapId: 'countryside', activeVehicleId: 'jeep', bestDistByMap: {} };
    var actMap = CFG.getHillMapById(hc.activeMapId);
    var actVeh = CFG.getHillVehicleById(hc.activeVehicleId);
    var nlLvl = st.stats.nitroLexicon.byLevel[lv] || { bestDist: 0, bestScore: 0 };
    var mapBest = (hc.bestDistByMap && hc.bestDistByMap[actMap.id]) || 0;
    dom.nitroCefrMeta.textContent =
      formatDifficultyStars(actMap.difficultyStars) + ' ' + actMap.difficultyLabel +
      ' · Dốc ' + actMap.slopeScale.toFixed(2) + '× · ⛽ ' + actMap.fuelSpacingM + 'm · Bám ' + Math.round(actMap.grip * 100) + '% · Vàng ×' + actMap.goldMult;
    dom.nitroBestMeta.textContent =
      actVeh.name + ' · ' + actMap.name + ': ' + mapBest + 'm · Best ' + lv + ': ' + nlLvl.bestDist + 'm';

    if (dom.cardHillMaps) {
      dom.cardHillMaps.innerHTML = '';
      CFG.HILL_MAPS.forEach(function (mp) {
        var unl = Storage.isMapUnlocked(mp.id);
        var active = hc.activeMapId === mp.id;
        var pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'map-pill mono' + (active ? ' active' : '') + (!unl ? ' locked' : '');
        pill.textContent = (unl ? '' : '🔒 ') + mp.name.split(' ')[0] + ' ' + mp.difficultyStars + '★';
        pill.title = mp.name + ' (' + formatDifficultyStars(mp.difficultyStars) + ' ' + mp.difficultyLabel + ') — Dốc ' + mp.slopeScale + '× · ⛽ ' + mp.fuelSpacingM + 'm · Bám ' + Math.round(mp.grip * 100) + '%';
        pill.addEventListener('click', function () {
          AudioSys.unlock();
          if (unl) {
            Storage.buyOrSelectMap(mp.id);
            renderGamesTab();
            showToast('🗺 ' + mp.name + ' (' + mp.difficultyLabel + ' · ⛽ ' + mp.fuelSpacingM + 'm)', 1400);
          } else {
            openGarage();
          }
        });
        dom.cardHillMaps.appendChild(pill);
      });
    }

    // Game #4: Word Grid + Daily Challenge button status
    var wgLvl = st.stats.wordGrid.byLevel[lv] || { bestScore: 0, bestBoards: 0 };
    dom.gridCefrMeta.textContent = lv + ' · 3×3 → 4×4 → 9×9 · Nối 8 hướng ngang/dọc/chéo';
    dom.gridBestMeta.textContent = 'Kỷ lục ' + lv + ': ' + wgLvl.bestScore + ' điểm · ' + wgLvl.bestBoards + ' bảng';
    if (dom.btnPlayGridDaily) {
      var doneToday = Storage.isDailyGridDoneToday();
      var todayStr = Storage.getLocalDateKey().slice(5).split('-').reverse().join('/');
      dom.btnPlayGridDaily.textContent = doneToday
        ? ('📅 Thử thách ' + todayStr + ' · ✓ Đã xong hôm nay')
        : ('📅 Thử thách hôm nay (' + todayStr + ' · 9×9 · +80🪙)');
      dom.btnPlayGridDaily.classList.toggle('is-done', doneToday);
    }
  }

  function renderProfileTab() {
    var st = Storage.getState();
    var totalWords = (vocabData && vocabData.words) ? vocabData.words.length : 1578;

    dom.profileGold.textContent = String(st.gold);
    dom.profileMastered.textContent = st.masteredIds.length + '/' + totalWords;
    dom.profileEchoBest.textContent = 'W' + st.stats.echoSurvivor.bestWave;
    dom.profileBlitzBest.textContent = String(st.stats.flashBlitz.bestScore);
    dom.profileNitroBest.textContent = st.stats.nitroLexicon.bestDist + 'm';
    dom.profileGridBest.textContent = String(st.stats.wordGrid.bestScore);
    if (dom.profileLicenseRank) dom.profileLicenseRank.textContent = 'Bằng ' + (st.licenseRank || 'D');

    // 6-level CEFR breakdown with unlocked count & total count
    dom.profileCefrGrid.innerHTML = '';
    CFG.CEFR_ORDER.forEach(function (lv) {
      var uTier = Storage.getUnlockedTier(lv);
      var unlocked = Vocab.getLevelWords(vocabData, lv, uTier);
      var allLv = Vocab.getAllLevelWords(vocabData, lv);
      var stat = Storage.getLevelStats(unlocked);
      var card = document.createElement('div');
      card.className = 'cefr-stat-cell';
      card.innerHTML =
        '<div class="cefr-stat-head mono"><strong>' + lv + ' · T' + uTier + '</strong><span>' + unlocked.length + '/' + allLv.length + '</span></div>' +
        '<div class="cefr-mini-bar"><div style="width:' + stat.pct + '%;background:' + CFG.getCefrSpec(lv).color + '"></div></div>' +
        '<div class="cefr-stat-sub">Học ' + stat.studied + ' · ★' + stat.mastered + ' · ⚠' + stat.weak + '</div>';
      dom.profileCefrGrid.appendChild(card);
    });

    // Tier Expansion Shop for Active Level (500 / 900 / 1200 + Roadmap 1600+ / 2200+)
    var activeLv = st.activeLevel;
    var curTier = Storage.getUnlockedTier(activeLv);
    var allActive = Vocab.getAllLevelWords(vocabData, activeLv);
    dom.tierShopList.innerHTML = '';

    CFG.TIER_DEFS.forEach(function (tDef) {
      if (tDef.tier === 1) return;
      var tierCount = allActive.filter(function (w) { return (w.tier || 1) === tDef.tier; }).length;
      var unlocked = curTier >= tDef.tier;
      var isNext = tDef.tier === curTier + 1;

      var row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML =
        '<div class="upgrade-info">' +
        '  <div class="upgrade-name">' + activeLv + ' · Tier ' + tDef.tier + ' (' + tDef.name + ')</div>' +
        '  <div class="upgrade-sub">+' + tierCount + ' từ mới · Áp dụng Tab Học &amp; cả 4 game</div>' +
        '</div>';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-buy-btn mono';
      if (unlocked) {
        btn.textContent = 'ĐÃ MỞ ✓';
        btn.disabled = true;
      } else if (!isNext) {
        btn.textContent = '🔒 ' + tDef.cost + '🪙';
        btn.disabled = true;
      } else {
        btn.textContent = '🪙 ' + tDef.cost;
        btn.disabled = st.gold < tDef.cost;
        btn.addEventListener('click', function () {
          AudioSys.unlock();
          var res = Storage.unlockNextTier(activeLv);
          if (res.ok) {
            AudioSys.sfxLevelUp();
            triggerMascot('is-cheer', true);
            refreshHub(false);
            showToast('★ Đã mở khóa ' + activeLv + ' Tier ' + res.tier + ' (+' + tierCount + ' từ mới)!', 2200);
          }
        });
      }
      row.appendChild(btn);
      dom.tierShopList.appendChild(row);
    });

    // Future expansion roadmap row (1.600+ / 2.200+ Gold)
    var futureRow = document.createElement('div');
    futureRow.className = 'upgrade-row roadmap-row';
    futureRow.innerHTML =
      '<div class="upgrade-info">' +
      '  <div class="upgrade-name">Gói Mở Rộng Tương Lai (Tier 5–6)</div>' +
      '  <div class="upgrade-sub">Mốc 1.600+ 🪙 → 2.200+ 🪙 · +100 từ chuyên ngành / Tier</div>' +
      '</div>' +
      '<span class="status-pill soon mono">ROADMAP</span>';
    dom.tierShopList.appendChild(futureRow);

    // 4 Shared Meta Upgrades
    dom.upgradesList.innerHTML = '';
    CFG.BALANCE.metaUpgrades.forEach(function (upg) {
      var curLv = st.upgrades[upg.id] || 0;
      var isMax = curLv >= upg.maxLevel;
      var cost = CFG.metaUpgradeCost(upg.baseCost, curLv);

      var row = document.createElement('div');
      row.className = 'upgrade-row';

      var info = document.createElement('div');
      info.className = 'upgrade-info';
      var pipsHtml = '';
      for (var i = 0; i < upg.maxLevel; i++) {
        pipsHtml += '<span class="pip' + (i < curLv ? ' filled' : '') + '"></span>';
      }
      info.innerHTML =
        '<div class="upgrade-name">' + upg.name + ' · Lv.' + curLv + '/' + upg.maxLevel + '</div>' +
        '<div class="upgrade-sub">' + upg.subtitle + '</div>' +
        '<div class="level-pips">' + pipsHtml + '</div>';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-buy-btn mono';
      if (isMax) {
        btn.textContent = 'MAX';
        btn.disabled = true;
      } else {
        btn.textContent = '🪙 ' + cost;
        btn.disabled = st.gold < cost;
        btn.addEventListener('click', function () {
          AudioSys.unlock();
          var res = Storage.buyUpgrade(upg.id, cost, upg.maxLevel);
          if (res.ok) {
            AudioSys.sfxPickup('gold');
            refreshHub(false);
            showToast('Đã nâng ' + upg.name + ' lên Lv.' + res.level + '!', 1500);
          }
        });
      }

      row.appendChild(info);
      row.appendChild(btn);
      dom.upgradesList.appendChild(row);
    });
  }

  function setHubTab(tabId) {
    activeTab = tabId;
    dom.tabStudy.classList.toggle('hidden', tabId !== 'study');
    dom.tabGames.classList.toggle('hidden', tabId !== 'games');
    dom.tabProfile.classList.toggle('hidden', tabId !== 'profile');

    for (var i = 0; i < dom.navBtns.length; i++) {
      dom.navBtns[i].classList.toggle('active', dom.navBtns[i].getAttribute('data-tab') === tabId);
    }

    if (tabId === 'study') Study.render(false);
    else if (tabId === 'games') renderGamesTab();
    else if (tabId === 'profile') renderProfileTab();
  }

  function renderV9HubBadges() {
    var sInfo = Storage.getStreakInfo();
    if (dom.streakDot) dom.streakDot.classList.toggle('hidden', !sInfo.canClaimToday);

    var achs = Storage.getAchievements();
    var readyAch = achs.filter(function (a) { return a.ready; }).length;
    if (dom.achReadyDot) dom.achReadyDot.classList.toggle('hidden', readyAch === 0);

    var deck = Storage.getCustomDeck();
    if (dom.btnOpenCustomDeck) {
      dom.btnOpenCustomDeck.classList.toggle('is-custom-on', Boolean(deck && deck.enabled));
      dom.btnOpenCustomDeck.textContent = (deck && deck.enabled)
        ? ('📚 CUSTOM (' + deck.words.length + ')')
        : '📚 Bộ từ riêng';
    }
  }

  function refreshHub(resetStudyIndex) {
    var st = Storage.getState();
    dom.hubGold.textContent = String(st.gold);
    renderCefrBar();
    renderV9HubBadges();
    renderDailyQuestsAndBuff();
    Study.render(Boolean(resetStudyIndex));
    renderGamesTab();
    renderProfileTab();
    syncSettingsEverywhere();
  }

  function stopAllGames() {
    AudioSys.stopSpeech();
    if (window.EchoSurvivorGame && window.EchoSurvivorGame.stop) window.EchoSurvivorGame.stop();
    if (window.FlashBlitzGame && window.FlashBlitzGame.stop) window.FlashBlitzGame.stop();
    if (window.NitroLexiconGame && window.NitroLexiconGame.stop) window.NitroLexiconGame.stop();
    if (window.WordGridGame && window.WordGridGame.stop) window.WordGridGame.stop();
    if (window.LexiExam && window.LexiExam.stop) window.LexiExam.stop();
  }

  function showView(viewName) {
    activeView = viewName;
    dom.viewHub.classList.toggle('hidden', viewName !== 'HUB');
    dom.viewEcho.classList.toggle('hidden', viewName !== 'ECHO_SURVIVOR');
    dom.viewBlitz.classList.toggle('hidden', viewName !== 'FLASH_BLITZ');
    dom.viewNitro.classList.toggle('hidden', viewName !== 'NITRO_LEXICON');
    dom.viewGrid.classList.toggle('hidden', viewName !== 'WORD_GRID');
    if (dom.viewExam) dom.viewExam.classList.toggle('hidden', viewName !== 'EXAM');
  }

  // ==================== HANGAR (4 PLANES) & GARAGE (4 BIKES) ====================
  function closeVehicleModals() {
    if (dom.modalHangar) { dom.modalHangar.classList.add('hidden'); dom.modalHangar.setAttribute('aria-hidden', 'true'); }
    if (dom.modalGarage) { dom.modalGarage.classList.add('hidden'); dom.modalGarage.setAttribute('aria-hidden', 'true'); }
    if (dom.modalCustomDeck) { dom.modalCustomDeck.classList.add('hidden'); dom.modalCustomDeck.setAttribute('aria-hidden', 'true'); }
    if (dom.modalStreak) { dom.modalStreak.classList.add('hidden'); dom.modalStreak.setAttribute('aria-hidden', 'true'); }
    if (dom.modalAch) { dom.modalAch.classList.add('hidden'); dom.modalAch.setAttribute('aria-hidden', 'true'); }
  }

  // ==================== v9.0 MODALS: CUSTOM DECK · STREAK 7D · 8 ACHIEVEMENTS ====================
  function openCustomDeckModal() {
    closeVehicleModals();
    var deck = Storage.getCustomDeck();
    if (dom.cdNameInput) dom.cdNameInput.value = deck.name || 'Bộ từ lớp học';
    if (dom.cdTextInput) {
      dom.cdTextInput.value = (deck.words || []).map(function (w) {
        return w.word + ' - ' + w.meaningVi + (w.example ? ' - ' + w.example : '');
      }).join('\n');
    }
    if (dom.cdEnableChk) dom.cdEnableChk.checked = Boolean(deck.enabled);
    if (dom.cdStatus) dom.cdStatus.classList.add('hidden');
    if (dom.modalCustomDeck) {
      dom.modalCustomDeck.classList.remove('hidden');
      dom.modalCustomDeck.setAttribute('aria-hidden', 'false');
    }
  }

  function renderStreakModal() {
    var info = Storage.getStreakInfo();
    if (dom.streakDayBadge) dom.streakDayBadge.textContent = '🎁 CHUỖI ĐIỂM DANH · NGÀY ' + info.day + '/7';
    if (dom.streakDaysGrid) {
      dom.streakDaysGrid.innerHTML = '';
      info.rewards.forEach(function (amt, idx) {
        var d = idx + 1;
        var cell = document.createElement('div');
        var isToday = d === info.day;
        var isPast = d < info.day || (isToday && !info.canClaimToday);
        cell.className = 'streak-cell' + (isToday ? ' is-today' : '') + (isPast ? ' is-done' : '') + (d === 7 ? ' is-day7' : '');
        cell.innerHTML = '<span>Ngày ' + d + '</span><strong>+' + amt + '🪙</strong>' + (d === 7 ? '<small>+x1.5⚡</small>' : '');
        dom.streakDaysGrid.appendChild(cell);
      });
    }
    if (dom.streakBtnClaim) {
      dom.streakBtnClaim.disabled = !info.canClaimToday;
      dom.streakBtnClaim.textContent = info.canClaimToday
        ? ('🎁 Nhận +' + info.todayReward + '🪙 (Ngày ' + info.day + ')')
        : '✓ Đã điểm danh hôm nay';
    }
  }

  function openStreakModal() {
    closeVehicleModals();
    Storage.syncDailyStreak();
    renderStreakModal();
    if (dom.modalStreak) {
      dom.modalStreak.classList.remove('hidden');
      dom.modalStreak.setAttribute('aria-hidden', 'false');
    }
  }

  function renderAchievementsModal() {
    var list = Storage.getAchievements();
    var unlockedCnt = list.filter(function (a) { return a.unlocked; }).length;
    if (dom.achSummaryBadge) dom.achSummaryBadge.textContent = '🏆 THÀNH TỰU · ' + unlockedCnt + '/' + list.length;
    if (!dom.achList) return;
    dom.achList.innerHTML = '';
    list.forEach(function (a) {
      var row = document.createElement('div');
      row.className = 'upgrade-row' + (a.ready ? ' ach-ready' : '');
      row.innerHTML =
        '<div class="upgrade-info">' +
        '  <div class="upgrade-name">' + (a.unlocked ? '★ ' : '🔒 ') + a.name + '</div>' +
        '  <div class="upgrade-sub">' + a.desc + '</div>' +
        '</div>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-buy-btn mono';
      if (a.claimed) {
        btn.textContent = 'ĐÃ NHẬN ✓';
        btn.disabled = true;
      } else if (a.ready) {
        btn.textContent = 'NHẬN +' + a.reward + '🪙';
        btn.addEventListener('click', function () {
          AudioSys.unlock();
          var res = Storage.claimAchievement(a.id);
          if (res.ok) {
            AudioSys.sfxLevelUp();
            triggerMascot('is-cheer', true);
            refreshHub(false);
            renderAchievementsModal();
            showToast('🏆 Thành tựu "' + res.name + '"! Nhận +' + res.reward + '🪙!', 2000);
          }
        });
      } else {
        btn.textContent = '🔒 +' + a.reward + '🪙';
        btn.disabled = true;
      }
      row.appendChild(btn);
      dom.achList.appendChild(row);
    });
  }

  function openAchievementsModal() {
    closeVehicleModals();
    renderAchievementsModal();
    if (dom.modalAch) {
      dom.modalAch.classList.remove('hidden');
      dom.modalAch.setAttribute('aria-hidden', 'false');
    }
  }

  function renderHangarModal() {
    var st = Storage.getState();
    var activeId = st.planes.activePlaneId;
    if (dom.hangarGold) dom.hangarGold.textContent = String(st.gold);

    dom.hangarPlanesList.innerHTML = '';
    CFG.PLANES.forEach(function (pl) {
      var owned = st.planes.owned.indexOf(pl.id) !== -1;
      var selected = activeId === pl.id;
      var card = document.createElement('div');
      card.className = 'vehicle-card' + (selected ? ' is-selected' : '');
      card.innerHTML =
        '<div class="vehicle-top">' +
        '  <span class="vehicle-swatch" style="background:' + pl.wingColor + ';border-color:' + pl.accentColor + '"></span>' +
        '  <strong>' + pl.name + '</strong>' +
        '</div>' +
        '<div class="vehicle-specs mono">HP ' + pl.hp + ' · DMG ' + pl.dmg + ' · Gun Lv.' + pl.startGunLv + '</div>' +
        '<div class="vehicle-passive">' + pl.passive + '</div>';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-buy-btn mono full-w';
      if (selected) {
        btn.textContent = 'ĐANG CHỌN ✓';
        btn.disabled = true;
      } else if (owned) {
        btn.textContent = 'CHỌN MÁY BAY';
      } else {
        btn.textContent = 'MUA 🪙 ' + pl.cost;
        btn.disabled = st.gold < pl.cost;
      }
      btn.addEventListener('click', function () {
        AudioSys.unlock();
        var res = Storage.buyOrSelectPlane(pl.id);
        if (res.ok) {
          if (res.action === 'bought') {
            AudioSys.sfxLevelUp();
            triggerMascot('is-cheer', true);
            showToast('✈ Đã sở hữu ' + pl.name + '!', 1800);
          } else {
            AudioSys.sfxPickup('xp');
            showToast('✈ Đã chọn ' + pl.name, 1200);
          }
          refreshHub(false);
          renderHangarModal();
        }
      });
      card.appendChild(btn);
      dom.hangarPlanesList.appendChild(card);
    });

    // 3 Stat Upgrades (Lv.1-5) for active plane
    var upg = st.planes.upgrades[activeId] || { firepower: 1, fireRate: 1, armor: 1 };
    var statDefs = [
      { key: 'firepower', name: 'Hỏa Lực (Firepower)', sub: '+18% sát thương đạn mỗi cấp' },
      { key: 'fireRate', name: 'Tốc Độ Bắn (Fire Rate)', sub: '+11% tốc độ xả đạn mỗi cấp' },
      { key: 'armor', name: 'Giáp Thân (Armor)', sub: '+14% HP tối đa mỗi cấp' },
    ];
    dom.hangarStatsBox.innerHTML = '';
    statDefs.forEach(function (sd) {
      var lv = upg[sd.key] || 1;
      var isMax = lv >= 5;
      var cost = CFG.planeUpgradeCost(lv);
      var row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML =
        '<div class="upgrade-info">' +
        '  <div class="upgrade-name">' + sd.name + ' · Lv.' + lv + '/5</div>' +
        '  <div class="upgrade-sub">' + sd.sub + '</div>' +
        '</div>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-buy-btn mono';
      btn.textContent = isMax ? 'MAX' : '🪙 ' + cost;
      btn.disabled = isMax || st.gold < cost;
      btn.addEventListener('click', function () {
        AudioSys.unlock();
        var res = Storage.upgradePlaneStat(activeId, sd.key);
        if (res.ok) {
          AudioSys.sfxPickup('gold');
          refreshHub(false);
          renderHangarModal();
          showToast('Đã nâng ' + sd.name + ' lên Lv.' + res.level + '!', 1400);
        }
      });
      row.appendChild(btn);
      dom.hangarStatsBox.appendChild(row);
    });
  }

  function openHangar() {
    closeVehicleModals();
    renderHangarModal();
    if (dom.modalHangar) {
      dom.modalHangar.classList.remove('hidden');
      dom.modalHangar.setAttribute('aria-hidden', 'false');
    }
  }

  function renderGarageModal() {
    var st = Storage.getState();
    var hc = st.hillClimb || { activeMapId: 'countryside', activeVehicleId: 'jeep', ownedVehicles: ['jeep'], upgrades: {} };
    var activeMapId = hc.activeMapId;
    var activeVehId = hc.activeVehicleId;
    var cap = Storage.getMaxBikeUpgradeLv();
    if (dom.garageGold) dom.garageGold.textContent = String(st.gold);
    if (dom.garageLicenseBadge) dom.garageLicenseBadge.textContent = 'BẰNG LÁI HẠNG ' + st.licenseRank + ' · TRẦN NÂNG CẤP LV.' + cap;

    // 1. Render 5 Hill Climb Maps
    if (dom.garageMapsList) {
      dom.garageMapsList.innerHTML = '';
      CFG.HILL_MAPS.forEach(function (mp) {
        var unlocked = Storage.isMapUnlocked(mp.id);
        var selected = activeMapId === mp.id;
        var card = document.createElement('div');
        card.className = 'vehicle-card' + (selected ? ' is-selected' : '');
        card.innerHTML =
          '<div class="vehicle-top">' +
          '  <span class="vehicle-swatch" style="background:' + mp.groundTop + ';border-color:' + mp.skyStops[0] + '"></span>' +
          '  <strong>' + mp.name + '</strong>' +
          '</div>' +
          '<div class="diff-stars mono diff-lv-' + mp.difficultyStars + '">' + formatDifficultyStars(mp.difficultyStars) + ' ' + mp.difficultyLabel + '</div>' +
          '<div class="vehicle-specs mono">Dốc ' + mp.slopeScale.toFixed(2) + '× · ⛽ cách ' + mp.fuelSpacingM + 'm · Bám ' + Math.round(mp.grip * 100) + '% · Vàng ×' + mp.goldMult + '</div>' +
          '<div class="vehicle-passive">' + mp.subtitle + '</div>';

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'upgrade-buy-btn mono full-w';
        if (selected) {
          btn.textContent = 'ĐANG CHỌN ✓';
          btn.disabled = true;
        } else if (unlocked) {
          btn.textContent = 'CHỌN MAP';
        } else {
          btn.textContent = 'MỞ 🪙 ' + mp.cost + (mp.unlockByGoldOrLicense ? ' / Bằng ' + mp.reqLicense : '');
          btn.disabled = st.gold < mp.cost;
        }
        btn.addEventListener('click', function () {
          AudioSys.unlock();
          var res = Storage.buyOrSelectMap(mp.id);
          if (res.ok) {
            if (res.action === 'bought') {
              AudioSys.sfxLevelUp();
              triggerMascot('is-cheer', true);
              showToast('🗺 Đã mở khóa Map ' + mp.name + '!', 1800);
            } else {
              AudioSys.sfxPickup('xp');
              showToast('🗺 Đã chọn Map ' + mp.name, 1200);
            }
            refreshHub(false);
            renderGarageModal();
          }
        });
        card.appendChild(btn);
        dom.garageMapsList.appendChild(card);
      });
    }

    // 2. Render 4 Hill Climb Vehicles
    dom.garageBikesList.innerHTML = '';
    CFG.HILL_VEHICLES.forEach(function (vh) {
      var owned = hc.ownedVehicles.indexOf(vh.id) !== -1;
      var selected = activeVehId === vh.id;
      var licOk = Storage.hasLicenseFor(vh.reqLicense);
      var card = document.createElement('div');
      card.className = 'vehicle-card' + (selected ? ' is-selected' : '');
      card.innerHTML =
        '<div class="vehicle-top">' +
        '  <span class="vehicle-swatch" style="background:' + vh.bodyColor + ';border-color:' + vh.accentColor + '"></span>' +
        '  <strong>' + vh.name + '</strong>' +
        '</div>' +
        '<div class="vehicle-specs mono">Lực ' + vh.enginePower + ' · Xăng ' + vh.fuelSec + 's · Bằng ' + vh.reqLicense + '</div>' +
        '<div class="vehicle-passive">' + vh.passive + '</div>';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-buy-btn mono full-w';
      if (selected) {
        btn.textContent = 'ĐANG CHỌN ✓';
        btn.disabled = true;
      } else if (owned) {
        btn.textContent = 'CHỌN XE';
      } else if (!licOk) {
        btn.textContent = '🔒 CẦN BẰNG ' + vh.reqLicense;
        btn.disabled = true;
      } else {
        btn.textContent = 'MUA 🪙 ' + vh.cost;
        btn.disabled = st.gold < vh.cost;
      }
      btn.addEventListener('click', function () {
        AudioSys.unlock();
        var res = Storage.buyOrSelectVehicle(vh.id);
        if (res.ok) {
          if (res.action === 'bought') {
            AudioSys.sfxLevelUp();
            triggerMascot('is-cheer', true);
            showToast('🚙 Đã tậu xe ' + vh.name + '!', 1800);
          } else {
            AudioSys.sfxPickup('xp');
            showToast('🚙 Đã chọn xe ' + vh.name, 1200);
          }
          refreshHub(false);
          renderGarageModal();
        }
      });
      card.appendChild(btn);
      dom.garageBikesList.appendChild(card);
    });

    // 3. Render 4 Upgradeable Parts (Engine / Suspension / Tires / Fuel) Lv.1-5
    var upg = (hc.upgrades && hc.upgrades[activeVehId]) || { engine: 1, suspension: 1, tires: 1, fuel: 1 };
    var partDefs = [
      { key: 'engine', name: 'Động Cơ (Engine)', sub: '+16% lực leo dốc & +10% tốc tối đa' },
      { key: 'suspension', name: 'Giảm Xóc (Suspension)', sub: '+15% độ ổn định & chống lật tiếp đất' },
      { key: 'tires', name: 'Lốp Xe (Tires)', sub: '+15% độ bám trên Sa Mạc & Đường Băng' },
      { key: 'fuel', name: 'Bình Xăng (Fuel)', sub: '+16% dung tích bình xăng chạy xa hơn' },
    ];
    dom.garageStatsBox.innerHTML = '';
    partDefs.forEach(function (pd) {
      var lv = upg[pd.key] || 1;
      var isMax = lv >= 5;
      var capped = !isMax && lv >= cap;
      var cost = CFG.vehiclePartUpgradeCost(lv);
      var row = document.createElement('div');
      row.className = 'upgrade-row';
      row.innerHTML =
        '<div class="upgrade-info">' +
        '  <div class="upgrade-name">' + pd.name + ' · Lv.' + lv + '/5</div>' +
        '  <div class="upgrade-sub">' + (capped ? 'Thi lên Bằng cao hơn để mở khóa Lv.4–5!' : pd.sub) + '</div>' +
        '</div>';
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-buy-btn mono';
      btn.textContent = isMax ? 'MAX' : capped ? '🔒 THI BẰNG' : '🪙 ' + cost;
      btn.disabled = isMax || capped || st.gold < cost;
      btn.addEventListener('click', function () {
        AudioSys.unlock();
        var res = Storage.upgradeVehiclePart(activeVehId, pd.key);
        if (res.ok) {
          AudioSys.sfxPickup('gold');
          refreshHub(false);
          renderGarageModal();
          showToast('Đã nâng ' + pd.name + ' lên Lv.' + res.level + '!', 1400);
        }
      });
      row.appendChild(btn);
      dom.garageStatsBox.appendChild(row);
    });
  }

  function openGarage() {
    closeVehicleModals();
    renderGarageModal();
    if (dom.modalGarage) {
      dom.modalGarage.classList.remove('hidden');
      dom.modalGarage.setAttribute('aria-hidden', 'false');
    }
  }

  function openExam(examMode) {
    AudioSys.unlock();
    closeVehicleModals();
    stopAllGames();
    showView('EXAM');
    var st = Storage.getState();
    if (window.LexiExam) window.LexiExam.start(examMode || 'full', st.activeLevel, vocabData);
  }

  // ==================== SAVE CODE BACKUP / RESTORE ====================
  function setBackupMsg(text, isOk) {
    if (!dom.backupStatus) return;
    dom.backupStatus.textContent = text;
    dom.backupStatus.classList.remove('hidden', 'ok', 'err');
    dom.backupStatus.classList.add(isOk ? 'ok' : 'err');
  }

  function bindBackupEvents() {
    if (dom.btnBackupGen) {
      dom.btnBackupGen.addEventListener('click', function () {
        var code = Storage.exportSaveCode();
        if (dom.backupOutput) dom.backupOutput.value = code;
        setBackupMsg('✓ Đã tạo mã lưu LEXI5 (' + code.length + ' ký tự). Hãy bấm Copy hoặc tải .json!', true);
      });
    }
    if (dom.btnBackupCopy) {
      dom.btnBackupCopy.addEventListener('click', function () {
        var code = (dom.backupOutput && dom.backupOutput.value) || Storage.exportSaveCode();
        if (dom.backupOutput) dom.backupOutput.value = code;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(function () {
            setBackupMsg('✓ Đã sao chép mã LEXI5 vào bộ nhớ tạm!', true);
            showToast('📋 Đã copy Save Code LEXI5!', 1500);
          }).catch(function () {
            if (dom.backupOutput) { dom.backupOutput.select(); try { document.execCommand('copy'); } catch (_e) {} }
            setBackupMsg('✓ Đã bôi đen mã — bấm Ctrl+C để copy.', true);
          });
        } else {
          if (dom.backupOutput) { dom.backupOutput.select(); try { document.execCommand('copy'); } catch (_e) {} }
          setBackupMsg('✓ Đã chọn mã LEXI5 — hãy copy lưu lại!', true);
        }
      });
    }
    if (dom.btnBackupDownload) {
      dom.btnBackupDownload.addEventListener('click', function () {
        var jsonStr = Storage.exportSaveJson();
        try {
          var blob = new Blob([jsonStr], { type: 'application/json' });
          var url = URL.createObjectURL(blob);
          var a = document.createElement('a');
          a.href = url;
          a.download = 'lexiplay_backup_v5.json';
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          setBackupMsg('✓ Đã tải xuống file lexiplay_backup_v5.json!', true);
        } catch (_e) {
          setBackupMsg('Không thể tải file trên trình duyệt này — hãy dùng Copy Mã LEXI5.', false);
        }
      });
    }
    if (dom.btnBackupImport) {
      dom.btnBackupImport.addEventListener('click', function () {
        var raw = dom.backupInput ? dom.backupInput.value : '';
        var res = Storage.importSaveCode(raw);
        if (res.ok) {
          refreshHub(true);
          AudioSys.sfxLevelUp();
          triggerMascot('is-cheer', true);
          setBackupMsg('✓ Khôi phục thành công! Vàng: ' + res.state.gold + ' · Bằng ' + res.state.licenseRank, true);
          showToast('✓ Đã khôi phục toàn bộ tiến trình!', 1800);
        } else {
          AudioSys.sfxWrongBeacon();
          setBackupMsg('✕ ' + res.error, false);
        }
      });
    }
    if (dom.backupFileInput) {
      dom.backupFileInput.addEventListener('change', function () {
        var file = dom.backupFileInput.files && dom.backupFileInput.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          var res = Storage.importSaveJsonString(String(reader.result || ''));
          if (res.ok) {
            refreshHub(true);
            AudioSys.sfxLevelUp();
            triggerMascot('is-cheer', true);
            setBackupMsg('✓ Đã nhập file JSON thành công! Vàng: ' + res.state.gold + ' · Bằng ' + res.state.licenseRank, true);
            showToast('✓ Khôi phục từ file .json thành công!', 1800);
          } else {
            setBackupMsg('✕ ' + res.error, false);
          }
          dom.backupFileInput.value = '';
        };
        reader.readAsText(file);
      });
    }
  }

  function launchGame(gameId, options) {
    AudioSys.unlock();
    closeVehicleModals();
    stopAllGames();
    var st = Storage.getState();

    if (gameId === 'echo_survivor') {
      if (AudioSys.startBgm) AudioSys.startBgm('action');
      showView('ECHO_SURVIVOR');
      window.EchoSurvivorGame.start(st.activeLevel, vocabData);
    } else if (gameId === 'flash_blitz') {
      if (AudioSys.startBgm) AudioSys.startBgm('hub');
      showView('FLASH_BLITZ');
      window.FlashBlitzGame.start(st.activeLevel, vocabData);
    } else if (gameId === 'nitro_lexicon') {
      if (AudioSys.startBgm) AudioSys.startBgm('action');
      showView('NITRO_LEXICON');
      window.NitroLexiconGame.start(st.activeLevel, vocabData);
    } else if (gameId === 'word_grid') {
      if (AudioSys.startBgm) AudioSys.startBgm('hub');
      showView('WORD_GRID');
      var mode = (options && options.mode) || 'ladder';
      window.WordGridGame.start(st.activeLevel, vocabData, mode);
    }
  }

  function returnToHub(targetTab) {
    closeVehicleModals();
    stopAllGames();
    showView('HUB');
    refreshHub(false);
    setHubTab(targetTab || 'games');
  }

  // ==================== CENTRALIZED KEYBOARD / BLUR ROUTING ====================
  window.addEventListener('keydown', function (e) {
    if (activeView === 'ECHO_SURVIVOR' && window.EchoSurvivorGame) window.EchoSurvivorGame.handleKeyDown(e);
    else if (activeView === 'FLASH_BLITZ' && window.FlashBlitzGame) window.FlashBlitzGame.handleKeyDown(e);
    else if (activeView === 'NITRO_LEXICON' && window.NitroLexiconGame) window.NitroLexiconGame.handleKeyDown(e);
    else if (activeView === 'WORD_GRID' && window.WordGridGame) window.WordGridGame.handleKeyDown(e);
    else if (activeView === 'HUB' && activeTab === 'study') Study.handleKeyDown(e);
  });

  window.addEventListener('keyup', function (e) {
    if (activeView === 'ECHO_SURVIVOR' && window.EchoSurvivorGame) window.EchoSurvivorGame.handleKeyUp(e);
    else if (activeView === 'NITRO_LEXICON' && window.NitroLexiconGame) window.NitroLexiconGame.handleKeyUp(e);
  });

  function handleFocusLoss() {
    if (activeView === 'ECHO_SURVIVOR' && window.EchoSurvivorGame) window.EchoSurvivorGame.handleBlur();
    else if (activeView === 'FLASH_BLITZ' && window.FlashBlitzGame) window.FlashBlitzGame.handleBlur();
    else if (activeView === 'NITRO_LEXICON' && window.NitroLexiconGame) window.NitroLexiconGame.handleBlur();
    else if (activeView === 'WORD_GRID' && window.WordGridGame) window.WordGridGame.handleBlur();
  }

  window.addEventListener('blur', handleFocusLoss);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) handleFocusLoss();
  });

  function bindHubEvents() {
    for (var i = 0; i < dom.navBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          AudioSys.unlock();
          setHubTab(btn.getAttribute('data-tab'));
        });
      })(dom.navBtns[i]);
    }

    dom.poolBtnSmart.addEventListener('click', function () { Storage.setPoolMode('smart'); renderGamesTab(); });
    dom.poolBtnAll.addEventListener('click', function () { Storage.setPoolMode('all'); renderGamesTab(); });

    dom.btnPlayEcho.addEventListener('click', function () { launchGame('echo_survivor'); });
    if (dom.btnOpenHangar) dom.btnOpenHangar.addEventListener('click', openHangar);
    dom.btnPlayBlitz.addEventListener('click', function () { launchGame('flash_blitz'); });
    dom.btnPlayNitro.addEventListener('click', function () { launchGame('nitro_lexicon'); });
    if (dom.btnOpenGarage) dom.btnOpenGarage.addEventListener('click', openGarage);
    if (dom.btnOpenExamFull) dom.btnOpenExamFull.addEventListener('click', function () { openExam('full'); });
    if (dom.btnOpenExamAbcd) dom.btnOpenExamAbcd.addEventListener('click', function () { openExam('abcd'); });
    if (dom.btnOpenExamDict) dom.btnOpenExamDict.addEventListener('click', function () { openExam('dictation'); });
    if (dom.btnOpenExamGrammar) dom.btnOpenExamGrammar.addEventListener('click', function () { openExam('grammar'); });

    if (dom.profileBtnHangar) dom.profileBtnHangar.addEventListener('click', openHangar);
    if (dom.profileBtnGarage) dom.profileBtnGarage.addEventListener('click', openGarage);
    if (dom.profileBtnExam) dom.profileBtnExam.addEventListener('click', function () { openExam('full'); });

    if (dom.hangarBtnPlay) dom.hangarBtnPlay.addEventListener('click', function () { launchGame('echo_survivor'); });
    if (dom.hangarBtnClose) dom.hangarBtnClose.addEventListener('click', closeVehicleModals);
    if (dom.garageBtnExam) dom.garageBtnExam.addEventListener('click', function () { openExam('full'); });
    if (dom.garageBtnPlay) dom.garageBtnPlay.addEventListener('click', function () { launchGame('nitro_lexicon'); });
    if (dom.garageBtnClose) dom.garageBtnClose.addEventListener('click', closeVehicleModals);

    bindBackupEvents();

    dom.btnPlayGridLadder.addEventListener('click', function () { launchGame('word_grid', { mode: 'ladder' }); });
    if (dom.btnPlayGridDaily) dom.btnPlayGridDaily.addEventListener('click', function () { launchGame('word_grid', { mode: 'daily' }); });
    dom.btnPlayGrid3.addEventListener('click', function () { launchGame('word_grid', { mode: 3 }); });
    dom.btnPlayGrid4.addEventListener('click', function () { launchGame('word_grid', { mode: 4 }); });
    dom.btnPlayGrid9.addEventListener('click', function () { launchGame('word_grid', { mode: 9 }); });

    dom.btnToggleHard.addEventListener('click', toggleHardSetting);
    dom.btnToggleSilent.addEventListener('click', toggleSilentSetting);
    function toggleBgmSetting() {
      AudioSys.unlock();
      var next = !(Storage.getState().settings.bgm !== false);
      Storage.updateSetting('bgm', next);
      syncSettingsEverywhere();
      if (next) AudioSys.startBgm(activeView === 'ECHO_SURVIVOR' || activeView === 'NITRO_LEXICON' ? 'action' : 'hub');
      showToast(next ? '🎵 Đã bật nhạc nền BGM (120 BPM)' : '🔇 Đã tắt nhạc nền BGM', 1400);
    }
    if (dom.btnBgmToggle) dom.btnBgmToggle.addEventListener('click', toggleBgmSetting);
    if (dom.btnToggleBgm) dom.btnToggleBgm.addEventListener('click', toggleBgmSetting);
    if (dom.btnToggleHaptic) {
      dom.btnToggleHaptic.addEventListener('click', function () {
        var next = !(Storage.getState().settings.haptic !== false);
        Storage.updateSetting('haptic', next);
        syncSettingsEverywhere();
        if (next && AudioSys.haptic) AudioSys.haptic('correct');
        showToast(next ? '📳 Đã bật rung phản hồi (Haptic)' : 'Đã tắt rung phản hồi', 1400);
      });
    }
    if (dom.btnThemeToggle) dom.btnThemeToggle.addEventListener('click', toggleThemeSetting);

    // v9.0 Modal Bindings (Custom Deck · Streak · Achievements)
    if (dom.btnOpenStreak) dom.btnOpenStreak.addEventListener('click', openStreakModal);
    if (dom.btnOpenAchievements) dom.btnOpenAchievements.addEventListener('click', openAchievementsModal);
    if (dom.btnOpenCustomDeck) dom.btnOpenCustomDeck.addEventListener('click', openCustomDeckModal);

    if (dom.cdBtnClose) dom.cdBtnClose.addEventListener('click', closeVehicleModals);
    if (dom.cdBtnSave) {
      dom.cdBtnSave.addEventListener('click', function () {
        AudioSys.unlock();
        var res = Storage.saveCustomDeck(
          dom.cdNameInput ? dom.cdNameInput.value : 'Bộ từ lớp học',
          dom.cdTextInput ? dom.cdTextInput.value : '',
          true
        );
        if (res.ok) {
          if (dom.cdEnableChk) dom.cdEnableChk.checked = true;
          AudioSys.sfxLevelUp();
          triggerMascot('is-cheer', true);
          refreshHub(true);
          closeVehicleModals();
          showToast('📚 Đã lưu & bật Bộ từ riêng (' + res.count + ' từ) cho Flashcard & 4 Game!', 2200);
        } else if (dom.cdStatus) {
          dom.cdStatus.textContent = '✕ ' + res.error;
          dom.cdStatus.className = 'backup-status mono err';
        }
      });
    }
    if (dom.cdEnableChk) {
      dom.cdEnableChk.addEventListener('change', function () {
        var res = Storage.setCustomDeckEnabled(dom.cdEnableChk.checked);
        if (!res.ok) {
          dom.cdEnableChk.checked = false;
          if (dom.cdStatus) { dom.cdStatus.textContent = '✕ ' + res.error; dom.cdStatus.className = 'backup-status mono err'; }
        } else {
          refreshHub(true);
        }
      });
    }
    if (dom.cdBtnClear) {
      dom.cdBtnClear.addEventListener('click', function () {
        Storage.clearCustomDeck();
        if (dom.cdTextInput) dom.cdTextInput.value = '';
        if (dom.cdEnableChk) dom.cdEnableChk.checked = false;
        refreshHub(true);
        closeVehicleModals();
        showToast('Đã tắt Bộ từ riêng — quay lại kho Cambridge CEFR.', 1600);
      });
    }

    if (dom.streakBtnClose) dom.streakBtnClose.addEventListener('click', closeVehicleModals);
    if (dom.streakBtnClaim) {
      dom.streakBtnClaim.addEventListener('click', function () {
        AudioSys.unlock();
        var res = Storage.claimDailyStreak();
        if (res.ok) {
          AudioSys.sfxLevelUp();
          triggerMascot('is-cheer', true);
          renderStreakModal();
          refreshHub(false);
          showToast('🎁 Điểm danh Ngày ' + res.day + '! Nhận +' + res.reward + '🪙' + (res.buffGranted ? ' + ⚡ Buff x1.5 Vàng!' : '!'), 2200);
        }
      });
    }
    if (dom.achBtnClose) dom.achBtnClose.addEventListener('click', closeVehicleModals);

    dom.chkSimOffline.addEventListener('change', function () {
      Storage.updateSetting('simOffline', dom.chkSimOffline.checked);
      Ads.setSimulatedOffline(dom.chkSimOffline.checked);
      showToast(dom.chkSimOffline.checked ? 'QA Mode: Đang giả lập Offline' : 'QA Mode: Đã tắt giả lập Offline', 1600);
    });
  }

  function init() {
    cacheDom();
    bindHubEvents();

    var sharedCallbacks = {
      showToast: showToast,
      celebrate: triggerMascot,
      toggleSilent: toggleSilentSetting,
      toggleHard: toggleHardSetting,
      returnToHub: returnToHub,
      switchGame: launchGame,
      openHangar: openHangar,
      openGarage: openGarage,
      openExam: openExam,
      onProgressChange: function () { refreshHub(false); },
      goToGamesTab: function () { refreshHub(false); setHubTab('games'); },
    };

    Study.init(sharedCallbacks);
    if (window.LexiExam) window.LexiExam.init(sharedCallbacks);
    if (window.EchoSurvivorGame) window.EchoSurvivorGame.init(sharedCallbacks);
    if (window.FlashBlitzGame) window.FlashBlitzGame.init(sharedCallbacks);
    if (window.NitroLexiconGame) window.NitroLexiconGame.init(sharedCallbacks);
    if (window.WordGridGame) window.WordGridGame.init(sharedCallbacks);

    Storage.syncDailyStreak();
    showView('HUB');
    refreshHub(true);
    setHubTab('study');

    Vocab.loadVocabPack().then(function (result) {
      if (result && result.data && Array.isArray(result.data.words)) {
        vocabData = result.data;
        Study.setVocabData(vocabData);
        refreshHub(false);
      }
    });
  }

  window.LexiApp = {
    launchGame: launchGame,
    openHangar: openHangar,
    openGarage: openGarage,
    openExam: openExam,
    returnToHub: returnToHub,
    showToast: showToast,
    refreshHub: refreshHub,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
