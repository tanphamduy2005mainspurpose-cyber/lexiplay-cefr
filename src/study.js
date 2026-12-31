(function () {
  'use strict';

  var Storage = window.EchoStorage;
  var AudioSys = window.EchoAudio;
  var Vocab = window.VocabCefrLoader;
  var CFG = window.ECHO_CONFIG;

  var dom = {};
  var callbacks = {};
  var vocabData = window.VOCAB_CEFR_FALLBACK;

  var selectedTier = 1;
  var selectedSetIndex = 0; // 0-based within selectedTier
  var deck = [];
  var currentIndex = 0;
  var revealed = false;
  var blankMode = false;
  var filterMode = 'all'; // 'all' | 'unstudied' | 'weak'
  var lastRenderedLevel = '';

  function cacheDom() {
    dom.levelTitle = document.getElementById('study-level-title');
    dom.levelDesc = document.getElementById('study-level-desc');
    dom.progressFill = document.getElementById('study-progress-fill');
    dom.progressStats = document.getElementById('study-progress-stats');
    dom.batchHint = document.getElementById('study-batch-hint');

    dom.tierTabs = document.getElementById('study-tier-tabs');
    dom.setTabs = document.getElementById('study-set-tabs');
    dom.unlockBanner = document.getElementById('study-unlock-banner');
    dom.unlockBannerText = document.getElementById('study-unlock-text');
    dom.unlockBannerBtn = document.getElementById('study-unlock-btn');

    dom.btnFilterAll = document.getElementById('study-filter-all');
    dom.btnFilterUnstudied = document.getElementById('study-filter-unstudied');
    dom.btnFilterWeak = document.getElementById('study-filter-weak');
    dom.btnQuickWeak10 = document.getElementById('study-btn-quick-weak');
    dom.btnBlankToggle = document.getElementById('study-blank-toggle');

    dom.card = document.getElementById('flashcard-box');
    dom.cardInner = document.getElementById('flashcard-inner');
    dom.cardStatus = document.getElementById('fc-status-badge');
    dom.cardIndex = document.getElementById('fc-index-label');
    dom.cardBackWord = document.getElementById('fc-back-word');
    dom.wordText = document.getElementById('fc-word');
    dom.phoneticText = document.getElementById('fc-phonetic');
    dom.btnSpeak = document.getElementById('fc-btn-speak');
    dom.btnFlip = document.getElementById('fc-btn-flip');
    dom.answerBox = document.getElementById('fc-answer-box');
    dom.meaningText = document.getElementById('fc-meaning');
    dom.exampleText = document.getElementById('fc-example');
    dom.clozeBox = document.getElementById('fc-cloze-box');

    dom.btnPrev = document.getElementById('fc-btn-prev');
    dom.btnNext = document.getElementById('fc-btn-next');
    dom.btnMarkWeak = document.getElementById('fc-btn-weak');
    dom.btnMarkStudied = document.getElementById('fc-btn-studied');
    dom.btnPlayNow = document.getElementById('study-btn-play-now');

    // Tier Preview / Unlock Modal
    dom.tierModal = document.getElementById('tier-unlock-modal');
    dom.tierModalBadge = document.getElementById('tier-modal-badge');
    dom.tierModalTitle = document.getElementById('tier-modal-title');
    dom.tierModalDesc = document.getElementById('tier-modal-desc');
    dom.tierModalSamples = document.getElementById('tier-modal-samples');
    dom.tierModalBuyBtn = document.getElementById('tier-modal-buy-btn');
    dom.tierModalCloseBtn = document.getElementById('tier-modal-close-btn');
  }

  function getLevelMeta(levelId) {
    var list = (vocabData && vocabData.levels) || Vocab.LEVELS || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === levelId || list[i].code === levelId) return list[i];
    }
    return { id: levelId, title: 'Cambridge CEFR ' + levelId, description: '' };
  }

  function getWordsInTier(levelId, tierNum) {
    return Vocab.getAllLevelWords(vocabData, levelId).filter(function (w) {
      return (w.tier || 1) === tierNum;
    });
  }

  function getSetsForTier(levelId, tierNum) {
    var list = getWordsInTier(levelId, tierNum);
    var setSize = CFG.BALANCE.study.setSize || 20;
    var sets = [];
    for (var i = 0; i < list.length; i += setSize) {
      sets.push(list.slice(i, i + setSize));
    }
    return sets;
  }

  function rebuildDeck(resetIndex) {
    var st = Storage.getState();
    var levelId = st.activeLevel;
    var unlockedTier = Storage.getUnlockedTier(levelId);
    var cDeck = st.customDeck && st.customDeck.enabled && st.customDeck.words && st.customDeck.words.length >= 4 ? st.customDeck : null;

    if (lastRenderedLevel !== (cDeck ? 'CUSTOM' : levelId)) {
      selectedTier = 1;
      selectedSetIndex = 0;
      currentIndex = 0;
      revealed = false;
      filterMode = 'all';
      lastRenderedLevel = cDeck ? 'CUSTOM' : levelId;
    }

    if (selectedTier > unlockedTier) {
      selectedTier = unlockedTier;
      selectedSetIndex = 0;
    }

    var baseSet;
    if (cDeck) {
      baseSet = cDeck.words.slice();
    } else {
      var sets = getSetsForTier(levelId, selectedTier);
      if (selectedSetIndex >= sets.length) selectedSetIndex = 0;
      baseSet = sets[selectedSetIndex] || [];
    }

    var filtered = baseSet;
    if (filterMode === 'quick10') {
      var topWeak = Vocab.getTopWeakWords(vocabData, levelId, st, 10);
      if (topWeak.length) {
        filtered = topWeak;
      } else {
        filterMode = 'all';
        filtered = baseSet;
      }
    } else if (filterMode === 'weak') {
      var allUnlocked = Vocab.getLevelWords(vocabData, levelId, unlockedTier);
      var weakAll = allUnlocked.filter(function (w) { return st.weakIds.indexOf(w.id) !== -1; });
      if (weakAll.length) {
        filtered = weakAll;
      } else {
        filterMode = 'all';
        filtered = baseSet;
      }
    } else if (filterMode === 'unstudied') {
      var unst = baseSet.filter(function (w) { return st.studiedIds.indexOf(w.id) === -1; });
      if (unst.length) {
        filtered = unst;
      } else {
        filterMode = 'all';
        filtered = baseSet;
      }
    }

    deck = filtered;
    if (resetIndex || currentIndex >= deck.length) {
      currentIndex = 0;
      revealed = false;
    }
  }

  function getCurrentWord() {
    if (!deck.length) return null;
    return deck[currentIndex] || deck[0];
  }

  function getWordBadge(wordId) {
    var st = Storage.getState();
    if (st.weakIds.indexOf(wordId) !== -1) return { label: 'CẦN ÔN', cls: 'weak' };
    if (st.masteredIds.indexOf(wordId) !== -1) return { label: 'ĐÃ THUỘC ★', cls: 'mastered' };
    if (st.studiedIds.indexOf(wordId) !== -1) return { label: 'ĐÃ HỌC ✓', cls: 'studied' };
    return { label: 'TỪ MỚI', cls: 'new' };
  }

  function openTierModal(targetTier) {
    var st = Storage.getState();
    var lv = st.activeLevel;
    var unlocked = Storage.getUnlockedTier(lv);
    var def = CFG.getTierDef(targetTier);
    var tierWords = getWordsInTier(lv, targetTier);

    dom.tierModalBadge.textContent = 'CEFR ' + lv + ' · TIER ' + targetTier + ' (' + tierWords.length + ' TỪ)';
    dom.tierModalTitle.textContent = def.name + ' — ' + def.cost + ' 🪙';

    var canBuyNow = targetTier === unlocked + 1;
    if (!canBuyNow) {
      dom.tierModalDesc.textContent = 'Cần mở khóa Tier ' + (targetTier - 1) + ' trước khi mở Tier ' + targetTier + '.';
    } else if (st.gold < def.cost) {
      dom.tierModalDesc.textContent = 'Bạn đang có ' + st.gold + ' 🪙 (cần thêm ' + (def.cost - st.gold) + ' 🪙). Chơi các mini-game để gom Vàng nhanh!';
    } else {
      dom.tierModalDesc.textContent = 'Mở khóa ngay +' + tierWords.length + ' từ mới cho Tab Học và toàn bộ 4 game ôn tập!';
    }

    dom.tierModalSamples.innerHTML = '';
    tierWords.slice(0, 5).forEach(function (w) {
      var row = document.createElement('div');
      row.className = 'sample-word-row';
      row.innerHTML = '<strong>' + w.word + '</strong> <span class="mono">' + w.phonetic + '</span> <span>→ ' + w.correct + '</span>';
      dom.tierModalSamples.appendChild(row);
    });

    dom.tierModalBuyBtn.disabled = !canBuyNow || st.gold < def.cost;
    dom.tierModalBuyBtn.textContent = !canBuyNow
      ? '🔒 Mở Tier ' + (targetTier - 1) + ' trước'
      : '🔓 Mở khóa Tier ' + targetTier + ' (' + def.cost + ' 🪙)';

    dom.tierModalBuyBtn.onclick = function () {
      AudioSys.unlock();
      var res = Storage.unlockNextTier(lv);
      if (res.ok) {
        AudioSys.sfxLevelUp();
        selectedTier = res.tier;
        selectedSetIndex = 0;
        closeTierModal();
        if (callbacks.celebrate) callbacks.celebrate('is-cheer', true);
        if (callbacks.onProgressChange) callbacks.onProgressChange();
        if (callbacks.showToast) {
          callbacks.showToast('★ Đã mở khóa ' + lv + ' Tier ' + res.tier + ' (+' + tierWords.length + ' từ mới)!', 2400);
        }
      }
    };

    dom.tierModal.classList.remove('hidden');
    dom.tierModal.setAttribute('aria-hidden', 'false');
  }

  function closeTierModal() {
    if (!dom.tierModal) return;
    dom.tierModal.classList.add('hidden');
    dom.tierModal.setAttribute('aria-hidden', 'true');
  }

  function renderTierAndSetTabs(levelId, unlockedTier) {
    var st = Storage.getState();
    dom.tierTabs.innerHTML = '';

    CFG.TIER_DEFS.forEach(function (tDef) {
      var words = getWordsInTier(levelId, tDef.tier);
      var isUnlocked = tDef.tier <= unlockedTier;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tier-tab-btn mono' +
        (isUnlocked && selectedTier === tDef.tier ? ' active' : '') +
        (!isUnlocked ? ' locked' : '');

      btn.innerHTML = isUnlocked
        ? '<span>T' + tDef.tier + '</span><small>' + words.length + ' từ</small>'
        : '<span>🔒 T' + tDef.tier + '</span><small>' + tDef.cost + '🪙</small>';

      btn.addEventListener('click', function () {
        AudioSys.unlock();
        if (isUnlocked) {
          selectedTier = tDef.tier;
          selectedSetIndex = 0;
          filterMode = 'all';
          render(true);
        } else {
          openTierModal(tDef.tier);
        }
      });
      dom.tierTabs.appendChild(btn);
    });

    // Next-tier unlock CTA bar (or future 1600+/2200+ roadmap banner when Tier 4 unlocked)
    var nextTier = Storage.getNextTierInfo(levelId);
    if (nextTier) {
      var nextWords = getWordsInTier(levelId, nextTier.tier);
      dom.unlockBanner.classList.remove('hidden');
      dom.unlockBannerText.textContent =
        'Tier ' + nextTier.tier + ' (+' + nextWords.length + ' từ ' + levelId + ') · ' + nextTier.cost + ' 🪙';
      dom.unlockBannerBtn.textContent = st.gold >= nextTier.cost ? '🔓 Mở ngay' : 'Xem mẫu';
      dom.unlockBannerBtn.classList.toggle('ready', st.gold >= nextTier.cost);
      dom.unlockBannerBtn.onclick = function () { openTierModal(nextTier.tier); };
    } else {
      dom.unlockBanner.classList.remove('hidden');
      dom.unlockBannerText.textContent = '★ Full Tier 4 (' + levelId + ') · Lộ trình Tier 5–6 (1.600+ / 2.200+ 🪙) sắp ra mắt';
      dom.unlockBannerBtn.textContent = 'FULL ★';
      dom.unlockBannerBtn.classList.remove('ready');
      dom.unlockBannerBtn.onclick = function () {
        if (callbacks.showToast) callbacks.showToast('Bạn đã mở toàn bộ 4 Tier của ' + levelId + '! Gói 1.600+ / 2.200+ đang mở rộng.', 2200);
      };
    }

    // Study Sets (20 words per Set) inside selectedTier
    var sets = getSetsForTier(levelId, selectedTier);
    dom.setTabs.innerHTML = '';
    sets.forEach(function (setWords, idx) {
      var stat = Storage.getLevelStats(setWords);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'set-pill mono' + (selectedSetIndex === idx && filterMode !== 'weak' ? ' active' : '');
      btn.textContent = 'Set ' + (idx + 1) + ' (' + stat.studied + '/' + stat.total + ')';
      btn.addEventListener('click', function () {
        selectedSetIndex = idx;
        if (filterMode === 'weak') filterMode = 'all';
        render(true);
      });
      dom.setTabs.appendChild(btn);
    });
  }

  function render(resetIndex) {
    var st = Storage.getState();
    var levelId = st.activeLevel;
    var unlockedTier = Storage.getUnlockedTier(levelId);
    var levelMeta = getLevelMeta(levelId);
    var unlockedWords = Vocab.getLevelWords(vocabData, levelId, unlockedTier);
    var allLevelWords = Vocab.getAllLevelWords(vocabData, levelId);
    var stats = Storage.getLevelStats(unlockedWords);

    rebuildDeck(Boolean(resetIndex));
    renderTierAndSetTabs(levelId, unlockedTier);

    var cDeck = st.customDeck && st.customDeck.enabled && st.customDeck.words && st.customDeck.words.length >= 4 ? st.customDeck : null;
    if (cDeck) {
      dom.levelTitle.textContent = '📚 CUSTOM · ' + cDeck.name;
      dom.levelDesc.textContent = 'Đang học bằng Bộ từ riêng (' + cDeck.words.length + ' từ) · Bấm "📚 Bộ từ riêng" để sửa hoặc tắt.';
    } else {
      dom.levelTitle.textContent = levelMeta.title || ('Cambridge CEFR ' + levelId);
      dom.levelDesc.textContent = 'Đã mở ' + unlockedWords.length + '/' + allLevelWords.length + ' từ · ' + (levelMeta.description || '');
    }
    dom.progressFill.style.width = stats.pct + '%';
    dom.progressStats.textContent =
      'Đã học ' + stats.studied + '/' + stats.total + ' · Thuộc ' + stats.mastered + ' · Cần ôn ' + stats.weak;

    var batchCfg = CFG.BALANCE.study;
    dom.batchHint.textContent =
      'Lô ' + st.studyBatchCount + '/' + batchCfg.batchSize + ' (+' + batchCfg.batchGoldReward + '🪙)';

    // Filter pills & v8.1 SRS Quick-10 Weak Words CTA
    dom.btnFilterAll.classList.toggle('active', filterMode === 'all');
    dom.btnFilterUnstudied.classList.toggle('active', filterMode === 'unstudied');
    dom.btnFilterWeak.classList.toggle('active', filterMode === 'weak');
    dom.btnFilterWeak.textContent = 'Cần ôn (' + stats.weak + ')';
    dom.btnFilterWeak.disabled = stats.weak === 0;
    if (dom.btnQuickWeak10) {
      var totalWeakAll = st.weakIds ? st.weakIds.length : 0;
      dom.btnQuickWeak10.classList.toggle('active', filterMode === 'quick10');
      dom.btnQuickWeak10.textContent = filterMode === 'quick10'
        ? '🔥 Đang ôn ' + deck.length + ' từ hay quên (Bấm lại để thoát)'
        : '🔥 Ôn nhanh 10 từ hay quên (' + Math.min(10, totalWeakAll) + '/' + totalWeakAll + ')';
    }
    dom.btnBlankToggle.classList.toggle('active', blankMode);
    dom.btnBlankToggle.textContent = blankMode ? 'Điền khuyết: BẬT' : 'Điền khuyết';

    var w = getCurrentWord();
    if (!w) return;

    var badge = getWordBadge(w.id);
    dom.cardStatus.textContent = badge.label + ' · T' + (w.tier || 1);
    dom.cardStatus.className = 'fc-badge mono ' + badge.cls;
    dom.cardIndex.textContent = (currentIndex + 1) + ' / ' + deck.length;

    if (blankMode && !revealed) {
      dom.wordText.textContent = '_____';
      dom.wordText.classList.add('cloze-hidden');
      dom.phoneticText.textContent = w.phonetic + ' · Nghe hoặc đoán qua câu ví dụ';
      dom.clozeBox.classList.remove('hidden');
      dom.clozeBox.textContent = '“' + Vocab.buildBlankedExample(w) + '”';
    } else {
      dom.wordText.textContent = w.word;
      dom.wordText.classList.remove('cloze-hidden');
      dom.phoneticText.textContent = w.phonetic;
      if (blankMode) {
        dom.clozeBox.classList.remove('hidden');
        dom.clozeBox.textContent = '“' + Vocab.buildBlankedExample(w) + '”';
      } else {
        dom.clozeBox.classList.add('hidden');
      }
    }

    // Back face always populated for crisp 3D rotateY(180deg) flip!
    if (dom.cardBackWord) {
      dom.cardBackWord.textContent = w.word + '  ' + w.phonetic;
    }
    dom.meaningText.textContent = w.correct;
    dom.exampleText.innerHTML = highlightExampleWord(w.example, w.word);

    if (dom.cardInner) {
      dom.cardInner.classList.toggle('is-flipped', revealed);
    }
    dom.card.classList.toggle('revealed', revealed);
    dom.answerBox.classList.remove('hidden');
    dom.btnFlip.textContent = revealed ? '↺ Lật lại mặt trước' : 'Chạm thẻ để lật nghĩa ↻';
  }

  function highlightExampleWord(example, word) {
    if (!example) return '';
    var safeEx = example.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    if (!word) return safeEx;
    var esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var re = new RegExp('(\\b' + esc + '[a-z]*\\b)', 'i');
    return safeEx.replace(re, '<mark>$1</mark>');
  }

  function speakCurrentWord() {
    var w = getCurrentWord();
    if (!w) return;
    AudioSys.unlock();
    if (AudioSys.isSilent()) {
      if (callbacks.showToast) callbacks.showToast('Đang bật SILENT — tắt Silent để nghe phát âm.', 1600);
      return;
    }
    AudioSys.speakWord(w.word);
  }

  function stepCard(delta) {
    if (!deck.length) return;
    currentIndex = (currentIndex + delta + deck.length) % deck.length;
    revealed = false;
    if (dom.card) {
      dom.card.classList.remove('is-next-enter');
      void dom.card.offsetWidth;
      dom.card.classList.add('is-next-enter');
    }
    render(false);
  }

  function handleMarkStudied() {
    var w = getCurrentWord();
    if (!w) return;
    AudioSys.unlock();
    var res = Storage.markWordStudied(w.id);
    AudioSys.sfxPickup(res.batchRewarded ? 'gold' : 'xp');
    if (res.batchRewarded) {
      if (callbacks.celebrate) callbacks.celebrate('is-cheer', true);
      if (callbacks.showToast) {
        callbacks.showToast('★ Hoàn thành lô 5 thẻ! +' + res.rewardGold + '🪙 & Bật ⚡ BUFF x1.5 VÀNG cho ván game tới!', 2600);
      }
    } else if (callbacks.celebrate) {
      callbacks.celebrate('is-happy', false);
    }
    if (callbacks.onProgressChange) callbacks.onProgressChange();
    stepCard(1);
  }

  function handleMarkWeak() {
    var w = getCurrentWord();
    if (!w) return;
    AudioSys.unlock();
    Storage.markWordWeak(w.id);
    AudioSys.sfxBeaconSpawn();
    if (callbacks.celebrate) callbacks.celebrate('is-thinking', false);
    if (callbacks.showToast) {
      callbacks.showToast('Đã đưa "' + w.word + '" vào danh sách Cần ôn (ưu tiên xuất hiện trong Game).', 1800);
    }
    if (callbacks.onProgressChange) callbacks.onProgressChange();
    stepCard(1);
  }

  function handleKeyDown(e) {
    if (dom.tierModal && !dom.tierModal.classList.contains('hidden')) {
      if (e.code === 'Escape') closeTierModal();
      return;
    }
    if (e.code === 'Space') { e.preventDefault(); speakCurrentWord(); }
    else if (e.code === 'ArrowRight') { e.preventDefault(); stepCard(1); }
    else if (e.code === 'ArrowLeft') { e.preventDefault(); stepCard(-1); }
    else if (e.code === 'Enter') { e.preventDefault(); revealed = !revealed; render(false); }
  }

  function setVocabData(data) {
    if (data && Array.isArray(data.words)) {
      vocabData = data;
      render(false);
    }
  }

  function init(cbs) {
    callbacks = cbs || {};
    cacheDom();

    dom.btnSpeak.addEventListener('click', function (e) { e.stopPropagation(); speakCurrentWord(); });
    dom.btnFlip.addEventListener('click', function () { AudioSys.unlock(); revealed = !revealed; render(false); });
    dom.card.addEventListener('click', function (e) {
      if (e.target.closest('button')) return;
      AudioSys.unlock();
      revealed = !revealed;
      render(false);
    });

    dom.btnPrev.addEventListener('click', function () { stepCard(-1); });
    dom.btnNext.addEventListener('click', function () { stepCard(1); });
    dom.btnMarkStudied.addEventListener('click', handleMarkStudied);
    dom.btnMarkWeak.addEventListener('click', handleMarkWeak);

    dom.btnFilterAll.addEventListener('click', function () { filterMode = 'all'; render(true); });
    dom.btnFilterUnstudied.addEventListener('click', function () { filterMode = 'unstudied'; render(true); });
    dom.btnFilterWeak.addEventListener('click', function () { filterMode = 'weak'; render(true); });
    if (dom.btnQuickWeak10) {
      dom.btnQuickWeak10.addEventListener('click', function () {
        AudioSys.unlock();
        if (filterMode === 'quick10') {
          filterMode = 'all';
          render(true);
          return;
        }
        var st = Storage.getState();
        var topWeak = Vocab.getTopWeakWords(vocabData, st.activeLevel, st, 10);
        if (!topWeak.length) {
          if (callbacks.showToast) {
            callbacks.showToast('✨ Bạn chưa có từ hay quên nào! Làm sai trong Game hoặc bấm "Cần ôn" để thêm vào SRS.', 2200);
          }
          return;
        }
        filterMode = 'quick10';
        render(true);
        if (callbacks.showToast) {
          callbacks.showToast('🔥 Đã lọc ' + topWeak.length + ' từ hay quên nhất (SRS) để ôn nhanh!', 1800);
        }
      });
    }
    dom.btnBlankToggle.addEventListener('click', function () { blankMode = !blankMode; revealed = false; render(false); });

    dom.btnPlayNow.addEventListener('click', function () {
      AudioSys.unlock();
      if (callbacks.goToGamesTab) callbacks.goToGamesTab();
    });

    dom.tierModalCloseBtn.addEventListener('click', closeTierModal);

    AudioSys.onSpeakingChange(function (isSpeaking) {
      if (dom.btnSpeak) dom.btnSpeak.classList.toggle('speaking', isSpeaking);
    });
  }

  window.LexiStudy = {
    init: init,
    render: render,
    setVocabData: setVocabData,
    openTierModal: openTierModal,
    closeTierModal: closeTierModal,
    handleKeyDown: handleKeyDown,
  };
})();
