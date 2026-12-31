(function () {
  'use strict';

  var cfg = window.ECHO_CONFIG ? window.ECHO_CONFIG.BALANCE.ads : {
    rewardedCountdownSec: 2,
    interstitialGraceSec: 120,
    interstitialMinGapSec: 300,
    interstitialEveryGames: 2,
  };

  var appStartTimeMs = Date.now();
  var lastInterstitialMs = 0;
  var gamesSinceInterstitial = 0;
  var rewardedWatchedAtEndOfRun = false;
  var simulatedOffline = false;
  var activeModalPromise = null;

  function isOffline() {
    if (simulatedOffline) return true;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    return false;
  }

  function setSimulatedOffline(flag) {
    simulatedOffline = Boolean(flag);
  }

  function isSimulatedOffline() {
    return simulatedOffline;
  }

  function resetRunFlags() {
    rewardedWatchedAtEndOfRun = false;
  }

  function markGameFinished() {
    gamesSinceInterstitial += 1;
  }

  function getDebugStatus() {
    var now = Date.now();
    var elapsedSec = Math.floor((now - appStartTimeMs) / 1000);
    var sinceLastIntSec = lastInterstitialMs ? Math.floor((now - lastInterstitialMs) / 1000) : null;
    return {
      offline: isOffline(),
      simulatedOffline: simulatedOffline,
      elapsedSec: elapsedSec,
      graceRemainingSec: Math.max(0, cfg.interstitialGraceSec - elapsedSec),
      gamesSinceInterstitial: gamesSinceInterstitial,
      sinceLastIntSec: sinceLastIntSec,
      rewardedWatchedAtEndOfRun: rewardedWatchedAtEndOfRun,
    };
  }

  function showMockAdOverlay(options) {
    var modal = document.getElementById('ad-modal');
    var titleEl = document.getElementById('ad-modal-title');
    var descEl = document.getElementById('ad-modal-desc');
    var badgeEl = document.getElementById('ad-modal-badge');
    var countdownEl = document.getElementById('ad-modal-countdown');
    var barEl = document.getElementById('ad-modal-bar');
    var closeBtn = document.getElementById('ad-modal-close');

    if (!modal || !titleEl || !countdownEl || !closeBtn) {
      return Promise.resolve({ completed: true, skipped: false });
    }

    if (activeModalPromise) {
      return Promise.resolve({ completed: false, reason: 'busy' });
    }

    var totalMs = (options.durationSec || cfg.rewardedCountdownSec) * 1000;
    badgeEl.textContent = options.kind === 'interstitial' ? 'MOCK INTERSTITIAL AD' : 'MOCK REWARDED AD';
    titleEl.textContent = options.title || 'Quảng cáo giả lập (AdMob Mock)';
    descEl.textContent = options.desc || 'Sẽ thay bằng Capacitor AdMob SDK khi đóng gói Android .aab.';
    closeBtn.disabled = true;
    closeBtn.textContent = 'Đang tải phần thưởng...';
    barEl.style.width = '0%';
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');

    activeModalPromise = new Promise(function (resolve) {
      var start = performance.now();
      var rafId = null;
      var done = false;

      function finish(completed) {
        if (done) return;
        done = true;
        if (rafId) cancelAnimationFrame(rafId);
        closeBtn.onclick = null;
        modal.classList.add('hidden');
        modal.setAttribute('aria-hidden', 'true');
        activeModalPromise = null;
        resolve({ completed: completed, skipped: !completed });
      }

      function tick(now) {
        var elapsed = now - start;
        var ratio = Math.min(1, elapsed / totalMs);
        var remainSec = Math.max(0, (totalMs - elapsed) / 1000);
        barEl.style.width = (ratio * 100).toFixed(1) + '%';

        if (ratio < 1) {
          countdownEl.textContent = remainSec.toFixed(1) + 's';
          rafId = requestAnimationFrame(tick);
        } else {
          countdownEl.textContent = '0.0s';
          closeBtn.disabled = false;
          closeBtn.textContent = options.kind === 'interstitial' ? 'Đóng quảng cáo' : 'Nhận thưởng & Tiếp tục';
          closeBtn.onclick = function () {
            finish(true);
          };
        }
      }

      rafId = requestAnimationFrame(tick);
    });

    return activeModalPromise;
  }

  /**
   * Rewarded Ad Hook: 'revive' | 'double_gold' | 'reroll' | 'overtime' | 'refuel' | 'grid_overtime'
   */
  function showRewarded(placement) {
    if (isOffline()) {
      return Promise.resolve({
        completed: false,
        offline: true,
        message: 'Đang Offline — quảng cáo chưa khả dụng, tiếp tục chơi bình thường.',
      });
    }

    var meta = {
      revive: {
        title: 'Hồi sinh chiến đấu (+80% HP)',
        desc: 'Đếm ngược 2s giả lập Rewarded Ad · Xóa sạch đạn địch & bất tử 2.5s.',
      },
      rider_revive: {
        title: 'Tiếp tục chặng Turbo Rider',
        desc: 'Đếm ngược 2s giả lập Rewarded Ad · Dọn sạch xe trong 120m & bất tử 2.5s.',
      },
      overtime: {
        title: 'Bù giờ Flash Blitz (+15 giây)',
        desc: 'Đếm ngược 2s giả lập Rewarded Ad · Thêm +15s tiếp tục ghi điểm (1 lần/trận).',
      },
      refuel: {
        title: 'Bơm xăng khẩn cấp (+65% Xăng + Nitro)',
        desc: 'Đếm ngược 2s giả lập Rewarded Ad · Nạp 65% Xăng & bật Siêu Nitro 1.5s (1 lần/trận).',
      },
      grid_overtime: {
        title: 'Bù giờ Word Grid (+20 giây)',
        desc: 'Đếm ngược 2s giả lập Rewarded Ad · Thêm +20s tìm nốt từ trong lưới (1 lần/trận).',
      },
      double_gold: {
        title: 'Nhân đôi Vàng cuối trận (x2)',
        desc: 'Đếm ngược 2s giả lập Rewarded Ad · Gấp đôi lượng Vàng vừa kiếm được.',
      },
      reroll: {
        title: 'Đổi mới 3 kỹ năng Roguelite',
        desc: 'Đếm ngược 2s giả lập Rewarded Ad · Tối đa 1 lần mỗi lượt lên cấp.',
      },
    };
    var info = meta[placement] || {
      title: 'Rewarded Ad',
      desc: 'Quảng cáo thưởng giả lập 2s.',
    };

    return showMockAdOverlay({
      kind: 'rewarded',
      durationSec: cfg.rewardedCountdownSec,
      title: info.title,
      desc: info.desc,
    }).then(function (res) {
      if (res.completed && placement === 'double_gold') {
        rewardedWatchedAtEndOfRun = true;
      }
      return res;
    });
  }

  function canShowInterstitial() {
    if (isOffline()) return { allowed: false, reason: 'offline' };
    var now = Date.now();
    var sinceStartSec = (now - appStartTimeMs) / 1000;
    if (sinceStartSec < cfg.interstitialGraceSec) {
      return { allowed: false, reason: 'grace_period' };
    }
    if (rewardedWatchedAtEndOfRun) {
      return { allowed: false, reason: 'watched_rewarded' };
    }
    if (gamesSinceInterstitial < cfg.interstitialEveryGames) {
      return { allowed: false, reason: 'game_count_cap' };
    }
    if (lastInterstitialMs > 0) {
      var sinceLastSec = (now - lastInterstitialMs) / 1000;
      if (sinceLastSec < cfg.interstitialMinGapSec) {
        return { allowed: false, reason: 'time_cap' };
      }
    }
    return { allowed: true, reason: 'ok' };
  }

  function maybeShowInterstitial() {
    var check = canShowInterstitial();
    if (!check.allowed) {
      return Promise.resolve({ shown: false, reason: check.reason });
    }
    lastInterstitialMs = Date.now();
    gamesSinceInterstitial = 0;
    return showMockAdOverlay({
      kind: 'interstitial',
      durationSec: cfg.rewardedCountdownSec,
      title: 'Quảng cáo chuyển trận (Interstitial)',
      desc: 'Tuân thủ Grace Period 2 phút · Tối đa 1 lần / 2 trận & cách nhau >= 5 phút.',
    }).then(function () {
      return { shown: true, reason: 'ok' };
    });
  }

  window.AdManager = {
    isOffline: isOffline,
    setSimulatedOffline: setSimulatedOffline,
    isSimulatedOffline: isSimulatedOffline,
    resetRunFlags: resetRunFlags,
    markGameFinished: markGameFinished,
    canShowInterstitial: canShowInterstitial,
    showRewarded: showRewarded,
    maybeShowInterstitial: maybeShowInterstitial,
    getDebugStatus: getDebugStatus,
  };
})();
