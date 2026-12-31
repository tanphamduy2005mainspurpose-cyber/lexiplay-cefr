(function () {
  'use strict';

  var Storage = window.EchoStorage;
  var AudioSys = window.EchoAudio;
  var Vocab = window.VocabCefrLoader;
  var GrammarLoader = window.GrammarCefrLoader;

  var dom = {};
  var initialized = false;
  var callbacks = null;
  var session = null;

  function shuffle(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = copy[i]; copy[i] = copy[j]; copy[j] = t;
    }
    return copy;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function normalizeText(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[^a-z\s'-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    var m = a.length, n = b.length;
    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = [i];
    }
    for (var j = 1; j <= n; j++) dp[0][j] = j;
    for (var r = 1; r <= m; r++) {
      for (var c = 1; c <= n; c++) {
        var cost = a[r - 1] === b[c - 1] ? 0 : 1;
        dp[r][c] = Math.min(dp[r - 1][c] + 1, dp[r][c - 1] + 1, dp[r - 1][c - 1] + cost);
      }
    }
    return dp;
  }

  // ==================== DICTATION CHAR-BY-CHAR DIFF ====================
  function buildDictationDiff(targetRaw, typedRaw) {
    var target = normalizeText(targetRaw);
    var typed = normalizeText(typedRaw);
    var dp = levenshtein(target, typed);
    var dist = dp[target.length][typed.length];
    var maxLen = Math.max(1, target.length, typed.length);
    var accuracyPct = Math.max(0, Math.round((1 - dist / maxLen) * 100));

    var parts = [];
    var i = target.length, j = typed.length;
    while (i > 0 || j > 0) {
      if (i > 0 && j > 0 && target[i - 1] === typed[j - 1]) {
        parts.push('<span class="diff-ok">' + escapeHtml(target[i - 1]) + '</span>');
        i--; j--;
      } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
        parts.push('<span class="diff-bad" title="Đúng: ' + escapeHtml(target[i - 1]) + '">' + escapeHtml(typed[j - 1]) + '</span>');
        i--; j--;
      } else if (i > 0 && dp[i][j] === dp[i - 1][j] + 1) {
        parts.push('<span class="diff-miss" title="Thiếu chữ">' + escapeHtml(target[i - 1]) + '</span>');
        i--;
      } else {
        parts.push('<span class="diff-bad" title="Thừa chữ">' + escapeHtml(typed[j - 1]) + '</span>');
        j--;
      }
    }
    parts.reverse();
    return {
      exact: target === typed && target.length > 0,
      accuracyPct: accuracyPct,
      html: parts.join(''),
      target: target,
      typed: typed,
    };
  }

  // ==================== BUILD EXAM QUESTIONS (v8.0: 5 ABCD + 5 DICTATION + 5 GRAMMAR) ====================
  function pickGrammarItems(levelId, count) {
    if (GrammarLoader && typeof GrammarLoader.pickRandomGrammar === 'function') {
      return GrammarLoader.pickRandomGrammar(levelId, count);
    }
    var bank = window.GRAMMAR_CEFR_BANK;
    var all = (bank && Array.isArray(bank.questions)) ? bank.questions : [];
    var lv = String(levelId || 'A1').toUpperCase();
    var filtered = all.filter(function (q) { return q && q.level === lv; });
    var source = filtered.length ? filtered : all;
    return shuffle(source).slice(0, Math.min(count, source.length));
  }

  function buildGrammarQuestion(gq, idx) {
    var rawOpts = Array.isArray(gq.options) ? gq.options : ['is', 'are', 'am', 'be'];
    var ansIdx = typeof gq.answerIndex === 'number' ? gq.answerIndex : 0;
    var correctText = String(rawOpts[ansIdx] !== undefined ? rawOpts[ansIdx] : rawOpts[0] || '');
    var opts = shuffle(rawOpts.map(function (txt, optIdx) {
      return { label: String(txt), correct: optIdx === ansIdx };
    }));
    return {
      index: idx,
      stage: 'grammar',
      answered: false,
      correct: false,
      correctText: correctText,
      grammar: {
        id: gq.id,
        level: gq.level,
        topic: gq.topic || 'Grammar',
        question: String(gq.question || '___'),
        explanationVi: String(gq.explanationVi || ''),
      },
      options: opts,
    };
  }

  function buildQuestions(modeId, levelId, vocabData) {
    var lv = String(levelId || 'A1').toUpperCase();
    var mode = (modeId === 'abcd' || modeId === 'dictation' || modeId === 'grammar') ? modeId : 'full';

    var st = Storage ? Storage.getState() : { poolMode: 'smart' };
    var unlockedTier = Storage ? Storage.getUnlockedTier(lv) : 1;
    var vd = vocabData || window.VOCAB_CEFR_FALLBACK;
    var unlocked = Vocab.getLevelWords(vd, lv, unlockedTier);
    var poolInfo = Vocab.buildSmartWordPool(vd, lv, st.poolMode, st);
    var primary = shuffle(poolInfo.words.length ? poolInfo.words : unlocked);
    var fallback = shuffle(unlocked);

    var unique = [];
    var seen = {};
    primary.concat(fallback).forEach(function (w) {
      if (w && w.id && !seen[w.id]) {
        seen[w.id] = true;
        unique.push(w);
      }
    });

    function takeVocabWords(n) {
      var out = unique.slice(0, Math.min(n, unique.length));
      while (out.length < n && unlocked.length > 0) {
        out.push(unlocked[out.length % unlocked.length]);
      }
      return out;
    }

    function buildAbcdItem(w, idx) {
      var isCloze = (idx % 5) >= 3 && Boolean(w.example);
      var dists = shuffle(unlocked.filter(function (x) {
        return x.id !== w.id && (x.meaningVi || x.correct) !== (w.meaningVi || w.correct);
      })).slice(0, 3);
      var meaning = w.meaningVi || w.correct || '';
      var q = { index: idx, stage: 'abcd', word: w, answered: false, correct: false };
      if (isCloze) {
        q.subType = 'cloze';
        q.prompt = Vocab.buildBlankedExample(w);
        q.subHint = 'Nghĩa: ' + meaning;
        q.options = shuffle([
          { label: w.word, correct: true },
          { label: dists[0] ? dists[0].word : 'make', correct: false },
          { label: dists[1] ? dists[1].word : 'take', correct: false },
          { label: dists[2] ? dists[2].word : 'give', correct: false },
        ]);
      } else {
        q.subType = 'meaning';
        q.prompt = String(w.word || '').toUpperCase();
        q.subHint = w.phonetic || '';
        q.options = shuffle([
          { label: meaning, correct: true },
          { label: dists[0] ? (dists[0].meaningVi || dists[0].correct) : 'chạy nhanh', correct: false },
          { label: dists[1] ? (dists[1].meaningVi || dists[1].correct) : 'mở cửa', correct: false },
          { label: dists[2] ? (dists[2].meaningVi || dists[2].correct) : 'nghỉ ngơi', correct: false },
        ]);
      }
      return q;
    }

    var questions = [];
    if (mode === 'full') {
      var vocab10 = takeVocabWords(10);
      for (var i = 0; i < 5; i++) {
        questions.push(buildAbcdItem(vocab10[i], i));
      }
      for (var j = 5; j < 10; j++) {
        questions.push({ index: j, stage: 'dictation', word: vocab10[j], answered: false, correct: false });
      }
      var gram5 = pickGrammarItems(lv, 5);
      for (var k = 0; k < gram5.length; k++) {
        questions.push(buildGrammarQuestion(gram5[k], 10 + k));
      }
    } else if (mode === 'abcd') {
      var abcd5 = takeVocabWords(5);
      for (var a = 0; a < abcd5.length; a++) {
        questions.push(buildAbcdItem(abcd5[a], a));
      }
    } else if (mode === 'dictation') {
      var dict5 = takeVocabWords(5);
      for (var d = 0; d < dict5.length; d++) {
        questions.push({ index: d, stage: 'dictation', word: dict5[d], answered: false, correct: false });
      }
    } else if (mode === 'grammar') {
      var g5 = pickGrammarItems(lv, 5);
      for (var g = 0; g < g5.length; g++) {
        questions.push(buildGrammarQuestion(g5[g], g));
      }
    }

    return questions;
  }

  // ==================== DOM CACHE & UI ====================
  function cacheDom() {
    dom.titleBadge = document.getElementById('exam-stage-badge');
    dom.progressText = document.getElementById('exam-progress-text');
    dom.progressFill = document.getElementById('exam-progress-fill');
    dom.scorePill = document.getElementById('exam-score-pill');
    dom.btnQuit = document.getElementById('exam-btn-quit');

    dom.bodyCard = document.getElementById('exam-body-card');
    dom.stageAbcd = document.getElementById('exam-stage-abcd');
    dom.abcdPrompt = document.getElementById('exam-abcd-prompt');
    dom.abcdSub = document.getElementById('exam-abcd-sub');
    dom.abcdSpeak = document.getElementById('exam-abcd-speak');
    dom.abcdChoices = document.getElementById('exam-abcd-choices');

    dom.stageDict = document.getElementById('exam-stage-dict');
    dom.dictMeaning = document.getElementById('exam-dict-meaning');
    dom.dictHint = document.getElementById('exam-dict-hint');
    dom.dictSpeak = document.getElementById('exam-dict-speak');
    dom.dictSpeakSlow = document.getElementById('exam-dict-speak-slow');
    dom.dictInput = document.getElementById('exam-dict-input');
    dom.dictSubmit = document.getElementById('exam-dict-submit');
    dom.dictDiffBox = document.getElementById('exam-dict-diff');

    dom.stageGrammar = document.getElementById('exam-stage-grammar');
    dom.grammarBadge = document.getElementById('exam-grammar-badge');
    dom.grammarPrompt = document.getElementById('exam-grammar-prompt');
    dom.grammarChoices = document.getElementById('exam-grammar-choices');
    dom.grammarExplain = document.getElementById('exam-grammar-explain');

    dom.feedbackBanner = document.getElementById('exam-feedback-banner');
    dom.btnNext = document.getElementById('exam-btn-next');

    dom.summaryModal = document.getElementById('exam-screen-summary');
    dom.sumBadge = document.getElementById('exam-sum-badge');
    dom.sumTitle = document.getElementById('exam-sum-title');
    dom.sumSub = document.getElementById('exam-sum-sub');
    dom.sumScore = document.getElementById('exam-sum-score');
    dom.sumAbcd = document.getElementById('exam-sum-abcd');
    dom.sumDict = document.getElementById('exam-sum-dict');
    dom.sumGrammar = document.getElementById('exam-sum-grammar');
    dom.sumRank = document.getElementById('exam-sum-rank');
    dom.sumGold = document.getElementById('exam-sum-gold');
    dom.sumMissed = document.getElementById('exam-sum-missed');
    dom.btnSumGarage = document.getElementById('exam-btn-sum-garage');
    dom.btnSumRider = document.getElementById('exam-btn-sum-rider');
    dom.btnSumRetry = document.getElementById('exam-btn-sum-retry');
    dom.btnSumHub = document.getElementById('exam-btn-sum-hub');
  }

  function currentQuestion() {
    if (!session || session.idx >= session.questions.length) return null;
    return session.questions[session.idx];
  }

  function renderCurrentQuestion() {
    var q = currentQuestion();
    if (!q) {
      finishExam();
      return;
    }

    var total = session.questions.length;
    if (dom.progressText) dom.progressText.textContent = 'Câu ' + (session.idx + 1) + ' / ' + total;
    if (dom.progressFill) dom.progressFill.style.width = ((session.idx / total) * 100).toFixed(1) + '%';
    if (dom.scorePill) dom.scorePill.textContent = 'Đúng ' + session.score + '/' + total;

    var stageLabel = q.stage === 'abcd'
      ? 'CHẶNG 1 · TỪ VỰNG ABCD'
      : q.stage === 'dictation'
        ? 'CHẶNG 2 · NGHE & ĐIỀN TỪ'
        : 'CHẶNG 3 · NGỮ PHÁP CEFR';
    if (dom.titleBadge) dom.titleBadge.textContent = session.levelId + ' · ' + stageLabel;

    dom.stageAbcd.classList.toggle('hidden', q.stage !== 'abcd');
    dom.stageDict.classList.toggle('hidden', q.stage !== 'dictation');
    dom.stageGrammar.classList.toggle('hidden', q.stage !== 'grammar');
    dom.feedbackBanner.classList.add('hidden');
    dom.btnNext.classList.add('hidden');

    if (q.stage === 'abcd') renderAbcdQuestion(q);
    else if (q.stage === 'dictation') renderDictationQuestion(q);
    else renderGrammarQuestion(q);
  }

  function renderAbcdQuestion(q) {
    dom.abcdPrompt.textContent = q.prompt;
    dom.abcdSub.textContent = q.subHint;
    dom.abcdChoices.innerHTML = '';
    var letters = ['A', 'B', 'C', 'D'];
    var meaning = q.word.meaningVi || q.word.correct || '';

    q.options.forEach(function (opt, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'blitz-opt-btn opt-slot-' + idx + ' btn-tactile';
      btn.innerHTML = '<span class="opt-key mono">' + letters[idx] + '</span><span class="opt-text">' + escapeHtml(opt.label) + '</span>';
      btn.addEventListener('click', function () {
        if (q.answered) return;
        AudioSys.unlock();
        q.answered = true;
        q.correct = opt.correct;
        recordQuestionOutcome(q);

        var allBtns = dom.abcdChoices.querySelectorAll('button');
        for (var i = 0; i < allBtns.length; i++) {
          allBtns[i].disabled = true;
          if (q.options[i].correct) allBtns[i].classList.add('is-correct');
          else if (i === idx && !opt.correct) allBtns[i].classList.add('is-wrong');
        }
        showQuestionFeedback(
          opt.correct
            ? '✓ Chính xác! ' + q.word.word.toUpperCase() + ' = ' + meaning
            : '✕ Chưa đúng! Đáp án: ' + q.word.word.toUpperCase() + ' = ' + meaning,
          opt.correct
        );
      });
      dom.abcdChoices.appendChild(btn);
    });

    AudioSys.speakWord(q.word.word);
  }

  function renderDictationQuestion(q) {
    var meaning = q.word.meaningVi || q.word.correct || '';
    dom.dictMeaning.textContent = 'Nghĩa: ' + meaning;
    var hintMask = String(q.word.word || '').split('').map(function (ch, idx) {
      if (ch === ' ' || ch === '-') return ch;
      return idx === 0 ? ch.toUpperCase() : '_';
    }).join(' ');
    dom.dictHint.textContent = 'Gợi ý (' + String(q.word.word || '').length + ' ký tự): ' + hintMask;
    dom.dictInput.value = '';
    dom.dictInput.disabled = false;
    dom.dictSubmit.disabled = false;
    dom.dictDiffBox.classList.add('hidden');
    dom.dictDiffBox.innerHTML = '';
    AudioSys.speakWord(q.word.word, 0.95);
    setTimeout(function () { try { dom.dictInput.focus(); } catch (_e) {} }, 60);
  }

  function submitDictation() {
    var q = currentQuestion();
    if (!q || q.stage !== 'dictation' || q.answered) return;
    AudioSys.unlock();
    var typed = dom.dictInput.value || '';
    var diff = buildDictationDiff(q.word.word, typed);
    q.answered = true;
    q.correct = diff.exact;
    dom.dictInput.disabled = true;
    dom.dictSubmit.disabled = true;

    dom.dictDiffBox.innerHTML =
      '<div class="diff-row-label mono">SO SÁNH TỪNG KÝ TỰ (' + diff.accuracyPct + '%)</div>' +
      '<div class="diff-chars mono">' + diff.html + '</div>' +
      '<div class="diff-legend mono"><span><b class="diff-ok">Xanh</b> đúng</span> · <span><b class="diff-bad">Đỏ</b> sai/thừa</span> · <span><b class="diff-miss">Cam</b> thiếu</span></div>' +
      '<div class="diff-answer mono">Đáp án chuẩn: <strong>' + escapeHtml(q.word.word) + '</strong> ' + escapeHtml(q.word.phonetic || '') + '</div>';
    dom.dictDiffBox.classList.remove('hidden');

    recordQuestionOutcome(q);
    showQuestionFeedback(
      diff.exact ? '✓ Chính tả chuẩn xác 100%!' : '✕ Có lỗi chính tả — xem phân tích màu phía trên!',
      diff.exact
    );
  }

  function formatGrammarPromptHtml(rawQuestion) {
    var escaped = escapeHtml(rawQuestion);
    if (/_{2,}/.test(escaped)) {
      return escaped.replace(/_{2,}/, '<span id="exam-grammar-blank" class="exam-grammar-blank">_____</span>');
    }
    return escaped + ' <span id="exam-grammar-blank" class="exam-grammar-blank">_____</span>';
  }

  function renderGrammarQuestion(q) {
    AudioSys.stopSpeech();
    var g = q.grammar;
    if (dom.grammarBadge) {
      dom.grammarBadge.innerHTML =
        '<span class="egb-tag mono">GRAMMAR</span>' +
        '<span class="egb-cefr mono">' + escapeHtml(g.level || session.levelId) + '</span>' +
        '<span class="egb-topic">' + escapeHtml(g.topic) + '</span>';
    }
    if (dom.grammarPrompt) {
      dom.grammarPrompt.innerHTML = formatGrammarPromptHtml(g.question);
    }
    if (dom.grammarExplain) {
      dom.grammarExplain.classList.add('hidden');
      dom.grammarExplain.innerHTML = '';
    }

    dom.grammarChoices.innerHTML = '';
    var letters = ['A', 'B', 'C', 'D'];
    q.options.forEach(function (opt, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'blitz-opt-btn opt-slot-' + idx + ' btn-tactile';
      btn.innerHTML = '<span class="opt-key mono">' + letters[idx] + '</span><span class="opt-text">' + escapeHtml(opt.label) + '</span>';
      btn.addEventListener('click', function () {
        if (q.answered) return;
        AudioSys.unlock();
        q.answered = true;
        q.correct = opt.correct;
        recordQuestionOutcome(q);

        var allBtns = dom.grammarChoices.querySelectorAll('button');
        for (var i = 0; i < allBtns.length; i++) {
          allBtns[i].disabled = true;
          if (q.options[i].correct) allBtns[i].classList.add('is-correct');
          else if (i === idx && !opt.correct) allBtns[i].classList.add('is-wrong');
        }

        // Fill interactive blank chip
        var blankEl = document.getElementById('exam-grammar-blank');
        if (blankEl) {
          blankEl.textContent = q.correctText;
          blankEl.classList.add(opt.correct ? 'is-filled-ok' : 'is-filled-bad');
        }

        // Show Vietnamese Grammar Explanation Box
        if (dom.grammarExplain) {
          dom.grammarExplain.innerHTML =
            '<div class="ege-head mono">📘 GIẢI THÍCH NGỮ PHÁP</div>' +
            '<div class="ege-formula mono">' + escapeHtml(g.topic) + '</div>' +
            '<p class="ege-text">' + escapeHtml(g.explanationVi) + '</p>';
          dom.grammarExplain.classList.remove('hidden');
        }

        showQuestionFeedback(
          opt.correct
            ? '✓ Chính xác! Đáp án chuẩn: "' + q.correctText + '"'
            : '✕ Chưa đúng! Đáp án chuẩn là: "' + q.correctText + '"',
          opt.correct
        );
      });
      dom.grammarChoices.appendChild(btn);
    });
  }

  function recordQuestionOutcome(q) {
    if (q.word && q.word.id) {
      Storage.recordWordOutcome(q.word.id, q.correct);
    }
    if (q.correct) {
      session.score += 1;
      session.stageScore[q.stage] = (session.stageScore[q.stage] || 0) + 1;
      AudioSys.sfxPickup('gold');
    } else {
      if (q.stage === 'grammar' && q.grammar) {
        session.missed.push({ kind: 'grammar', grammar: q.grammar, correctText: q.correctText });
      } else if (q.word) {
        var dup = session.missed.some(function (m) { return m.kind === 'vocab' && m.word && m.word.id === q.word.id; });
        if (!dup) session.missed.push({ kind: 'vocab', word: q.word });
      }
      AudioSys.sfxWrongBeacon();
    }
    if (dom.scorePill) dom.scorePill.textContent = 'Đúng ' + session.score + '/' + session.questions.length;
  }

  function showQuestionFeedback(text, isGood) {
    dom.feedbackBanner.textContent = text;
    dom.feedbackBanner.classList.remove('hidden', 'good', 'bad');
    dom.feedbackBanner.classList.add(isGood ? 'good' : 'bad');
    dom.btnNext.textContent = (session.idx + 1 >= session.questions.length) ? 'Xem Kết Quả Kỳ Thi →' : 'Câu Tiếp Theo →';
    dom.btnNext.classList.remove('hidden');
  }

  function finishExam() {
    AudioSys.stopSpeech();
    var total = session.questions.length;
    var isFull = session.modeId === 'full';
    var res = Storage.recordExamResult(session.score, total, isFull, session.levelId, session.modeId);

    if (dom.progressFill) dom.progressFill.style.width = '100%';
    if (dom.sumBadge) dom.sumBadge.textContent = res.passed ? '★ ĐẬU KỲ THI TIẾNG ANH!' : 'CHƯA ĐẠT MỐC ĐẬU';
    if (dom.sumTitle) {
      dom.sumTitle.textContent = res.promotedRank
        ? 'THĂNG HẠNG BẰNG LÁI ' + res.promotedRank + '!'
        : res.passed
          ? 'HOÀN THÀNH XUẤT SẮC!'
          : 'CẦN ÔN THÊM & THI LẠI';
    }
    if (dom.sumSub) {
      dom.sumSub.textContent = res.promotedRank
        ? 'Mở khóa xe mới & nâng trần Garage Lv.4–5 để chinh phục Map khó!'
        : isFull
          ? 'Cần đạt tối thiểu 11/15 câu để thăng hạng Bằng Lái & nhận Rương Vàng lớn.'
          : 'Cần đạt tối thiểu 4/5 câu ở chế độ luyện nhanh (+35🪙).';
    }

    if (dom.sumScore) dom.sumScore.textContent = session.score + '/' + total;
    if (dom.sumAbcd) dom.sumAbcd.textContent = session.stageScore.abcd + '/' + (isFull || session.modeId === 'abcd' ? 5 : 0);
    if (dom.sumDict) dom.sumDict.textContent = session.stageScore.dictation + '/' + (isFull || session.modeId === 'dictation' ? 5 : 0);
    if (dom.sumGrammar) dom.sumGrammar.textContent = session.stageScore.grammar + '/' + (isFull || session.modeId === 'grammar' ? 5 : 0);
    if (dom.sumRank) dom.sumRank.textContent = 'HẠNG ' + res.newRank;
    if (dom.sumGold) dom.sumGold.textContent = '+' + res.goldReward + '🪙';

    if (dom.sumMissed) {
      if (!session.missed.length) {
        dom.sumMissed.innerHTML = '<div class="review-empty">Hoàn hảo! Không có câu sai nào trong kỳ thi này.</div>';
      } else {
        dom.sumMissed.innerHTML = session.missed.slice(0, 6).map(function (item) {
          if (item.kind === 'grammar' && item.grammar) {
            var filled = escapeHtml(item.grammar.question).replace(/_{2,}/, '<strong>' + escapeHtml(item.correctText) + '</strong>');
            return '<div class="review-item"><div><span class="mono">[' + escapeHtml(item.grammar.topic) + ']</span> ' + filled + '</div><div class="review-vi">' + escapeHtml(item.grammar.explanationVi) + '</div></div>';
          }
          var w = item.word;
          return '<div class="review-item"><div><strong>' + escapeHtml(w.word) + '</strong> <span class="mono">' + escapeHtml(w.phonetic || '') + '</span></div><div class="review-vi">' + escapeHtml(w.meaningVi || w.correct || '') + '</div></div>';
        }).join('');
      }
    }

    dom.summaryModal.classList.remove('hidden');
    dom.summaryModal.setAttribute('aria-hidden', 'false');

    if (res.passed) {
      AudioSys.sfxLevelUp();
      if (callbacks && callbacks.celebrate) callbacks.celebrate('is-cheer', true);
    }
    if (callbacks && callbacks.onProgressChange) callbacks.onProgressChange();
  }

  function bindEvents() {
    if (dom.btnQuit) dom.btnQuit.addEventListener('click', function () {
      stop();
      if (callbacks && callbacks.returnToHub) callbacks.returnToHub('games');
    });
    if (dom.abcdSpeak) dom.abcdSpeak.addEventListener('click', function () {
      var q = currentQuestion(); if (q && q.word) AudioSys.speakWord(q.word.word, 0.95);
    });
    if (dom.dictSpeak) dom.dictSpeak.addEventListener('click', function () {
      var q = currentQuestion(); if (q && q.word) AudioSys.speakWord(q.word.word, 0.95);
    });
    if (dom.dictSpeakSlow) dom.dictSpeakSlow.addEventListener('click', function () {
      var q = currentQuestion(); if (q && q.word) AudioSys.speakWord(q.word.word, 0.70);
    });
    if (dom.dictSubmit) dom.dictSubmit.addEventListener('click', submitDictation);
    if (dom.dictInput) {
      dom.dictInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); submitDictation(); }
      });
    }
    if (dom.btnNext) dom.btnNext.addEventListener('click', function () {
      if (!session) return;
      session.idx += 1;
      renderCurrentQuestion();
    });

    if (dom.btnSumGarage) dom.btnSumGarage.addEventListener('click', function () {
      stop();
      if (callbacks && callbacks.openGarage) callbacks.openGarage();
    });
    if (dom.btnSumRider) dom.btnSumRider.addEventListener('click', function () {
      stop();
      if (callbacks && callbacks.switchGame) callbacks.switchGame('nitro_lexicon');
    });
    if (dom.btnSumRetry) dom.btnSumRetry.addEventListener('click', function () {
      if (session) start(session.modeId, session.levelId, session.vocabData);
    });
    if (dom.btnSumHub) dom.btnSumHub.addEventListener('click', function () {
      stop();
      if (callbacks && callbacks.returnToHub) callbacks.returnToHub('games');
    });
  }

  function init(cbs) {
    if (initialized) return;
    callbacks = cbs || {};
    cacheDom();
    bindEvents();
    initialized = true;
  }

  function start(modeId, levelId, data) {
    if (!initialized) init(callbacks);
    stop();
    var lv = levelId || Storage.getState().activeLevel || 'A1';
    var vd = data || window.VOCAB_CEFR_FALLBACK;
    var m = (modeId === 'abcd' || modeId === 'dictation' || modeId === 'grammar') ? modeId : 'full';

    session = {
      modeId: m,
      levelId: lv,
      vocabData: vd,
      questions: buildQuestions(m, lv, vd),
      idx: 0,
      score: 0,
      stageScore: { abcd: 0, dictation: 0, grammar: 0 },
      missed: [],
    };

    if (dom.summaryModal) {
      dom.summaryModal.classList.add('hidden');
      dom.summaryModal.setAttribute('aria-hidden', 'true');
    }
    renderCurrentQuestion();
  }

  function stop() {
    if (AudioSys && AudioSys.stopSpeech) AudioSys.stopSpeech();
    if (dom.summaryModal) {
      dom.summaryModal.classList.add('hidden');
      dom.summaryModal.setAttribute('aria-hidden', 'true');
    }
  }

  window.LexiExam = {
    init: init,
    start: start,
    stop: stop,
    buildDictationDiff: buildDictationDiff,
    buildQuestions: buildQuestions,
  };
})();
