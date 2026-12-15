(function () {
  "use strict";

  const config = window.GAME_CONFIG;

  if (!config || !Array.isArray(config.questions) || config.questions.length === 0) {
    alert("ไม่พบข้อมูลคำถามในไฟล์ config.js กรุณาตรวจสอบการตั้งค่า");
    return;
  }

  // ==================== ข้อมูล Power-Ups ทั้ง 7 แบบ ====================
  const POWER_UPS = {
    slow_time: {
      id: "slow_time",
      name: "ช้าๆ ได้พร้าเล่มงาม",
      shortDesc: "เวลาช้าลง 2 เท่า",
      icon: "🐢"
    },
    extra_time: {
      id: "extra_time",
      name: "ทดเวลาบาดเจ็บ",
      shortDesc: "เพิ่มเวลา +10 วิ",
      icon: "⏱️"
    },
    cut_3: {
      id: "cut_3",
      name: "โครงการ 60/40",
      shortDesc: "ตัดช้อยส์ผิด 3 ข้อ",
      icon: "✂️"
    },
    cut_1: {
      id: "cut_1",
      name: "กำจัดจุดอ่อน",
      shortDesc: "ตัดช้อยส์ผิด 1 ข้อ",
      icon: "🎯"
    },
    double_score: {
      id: "double_score",
      name: "เบิ้ลๆๆ",
      shortDesc: "คะแนนข้อนี้ ×2",
      icon: "⚡"
    },
    plus_1000: {
      id: "plus_1000",
      name: "1,000",
      shortDesc: "บวกฟรี +1,000",
      icon: "💰"
    },
    mystery: {
      id: "mystery",
      name: "อะไร?",
      shortDesc: "สุ่มสกิล 1 จาก 6",
      icon: "🎲"
    }
  };

  const ALL_POWER_UP_IDS = Object.keys(POWER_UPS);
  const BASE_SIX_POWER_UP_IDS = [
    "slow_time",
    "extra_time",
    "cut_3",
    "cut_1",
    "double_score",
    "plus_1000"
  ];

  const POWER_UP_UNLOCK_AFTER = 5;   // ปลดล็อกเมื่อเล่นไปแล้ว 5 ข้อ
  const POWER_UP_MAX_SLOTS = 3;      // สูงสุด 3 ชิ้น
  const POWER_UP_REFILL_STREAK = 5;  // เติม 1 ชิ้นทุก 5 ข้อติดต่อกันหากมีไม่ครบ 3 ชิ้น

  // กติกาปรับเวลารายข้อเมื่อวนมาเจอซ้ำ
  const TIME_DECREASE_ON_CORRECT_SEC = 3; // ตอบถูก ลดเวลาลงครั้งละ 3 วินาที
  const TIME_MIN_FLOOR_SEC = 6;           // เพดานเวลาน้อยที่สุด 6 วินาที
  const TIME_INCREASE_ON_WRONG_SEC = 1;   // ตอบผิด/หมดเวลา เพิ่มเวลาครั้งละ 1 วินาที (ไม่จำกัดเพดาน)

  const CORRECT_MESSAGES = [
    "🎉 ถูกต้อง! เก่งมาก",
    "🔥 เป๊ะมาก! แม่นสุดๆ",
    "✨ สุดยอด! ตอบถูกแล้ว",
    "🎯 โดนเต็มๆ! เยี่ยมเลย"
  ];

  // ==================== เสียงเอฟเฟกต์แบบเบาๆ (Web Audio API) ====================
  const soundFX = {
    enabled: true,
    ctx: null,
    getCtx() {
      if (!this.enabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    playTone(freq, duration, type = "sine", startOffset = 0, volume = 0.08) {
      const ctx = this.getCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime + startOffset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_) {
        // ข้ามหากเบราว์เซอร์บล็อกเสียง
      }
    },
    correct() {
      this.playTone(523.25, 0.14, "triangle", 0, 0.09);
      this.playTone(659.25, 0.14, "triangle", 0.08, 0.09);
      this.playTone(783.99, 0.24, "triangle", 0.16, 0.1);
    },
    wrong() {
      this.playTone(300, 0.15, "sawtooth", 0, 0.05);
      this.playTone(220, 0.24, "sawtooth", 0.12, 0.05);
    },
    powerup() {
      this.playTone(587.33, 0.1, "sine", 0, 0.08);
      this.playTone(880, 0.16, "sine", 0.07, 0.09);
    },
    victory() {
      this.playTone(523.25, 0.14, "triangle", 0, 0.09);
      this.playTone(659.25, 0.14, "triangle", 0.1, 0.09);
      this.playTone(783.99, 0.14, "triangle", 0.2, 0.09);
      this.playTone(1046.5, 0.35, "triangle", 0.3, 0.11);
    }
  };

  // ==================== อ้างอิง DOM ====================
  const screens = {
    start: document.getElementById("start-screen"),
    quiz: document.getElementById("quiz-screen"),
    result: document.getElementById("result-screen")
  };

  const confettiLayerEl = document.getElementById("confetti-layer");
  const toastContainerEl = document.getElementById("toast-container");

  // หน้าเริ่มต้น
  const gameTitleEl = document.getElementById("game-title");
  const startTargetCountEl = document.getElementById("start-target-count");
  const startForm = document.getElementById("start-form");
  const playerNameInput = document.getElementById("player-name-input");
  const nameErrorEl = document.getElementById("name-error");

  // หน้าเล่นเกม
  const hudPlayerNameEl = document.getElementById("hud-player-name");
  const hudScoreEl = document.getElementById("hud-score");
  const hudScoreDeltaEl = document.getElementById("hud-score-delta");
  const hudCorrectCountEl = document.getElementById("hud-correct-count");
  const hudTargetCountEl = document.getElementById("hud-target-count");
  const hudAnsweredCountEl = document.getElementById("hud-answered-count");
  const goalProgressBarEl = document.getElementById("goal-progress-bar");
  const timerBoxEl = document.getElementById("timer-box");
  const hudTimerEl = document.getElementById("hud-timer");
  const timerBarFillEl = document.getElementById("timer-bar-fill");
  const soundToggleBtn = document.getElementById("sound-toggle-btn");

  const questionBadgeEl = document.getElementById("question-badge");
  const activeEffectsBarEl = document.getElementById("active-effects-bar");
  const questionImageEl = document.getElementById("question-image");
  const questionImageFallbackEl = document.getElementById("question-image-fallback");
  const questionImagePathEl = document.getElementById("question-image-path");
  const zoomQuestionBtn = document.getElementById("zoom-question-btn");
  const questionPromptEl = document.getElementById("question-prompt");

  const powerupsStatusEl = document.getElementById("powerups-status");
  const powerupsSlotsEl = document.getElementById("powerups-slots");

  const feedbackBannerEl = document.getElementById("feedback-banner");
  const feedbackMainEl = document.getElementById("feedback-main");
  const feedbackDetailEl = document.getElementById("feedback-detail");
  const choicesContainerEl = document.getElementById("choices-container");

  const explanationPanelEl = document.getElementById("explanation-panel");
  const explanationImageEl = document.getElementById("explanation-image");
  const explanationImageFallbackEl = document.getElementById("explanation-image-fallback");
  const explanationImagePathEl = document.getElementById("explanation-image-path");
  const zoomExplanationBtn = document.getElementById("zoom-explanation-btn");
  const nextQuestionBtn = document.getElementById("next-question-btn");

  // หน้าสรุปผล
  const resultIconEl = document.getElementById("result-icon");
  const resultRankBadgeEl = document.getElementById("result-rank-badge");
  const resultPlayerNameEl = document.getElementById("result-player-name");
  const resultFinalScoreEl = document.getElementById("result-final-score");
  const resultBaseScoreEl = document.getElementById("result-base-score");
  const resultAccuracyBonusEl = document.getElementById("result-accuracy-bonus");
  const resultAccuracyBonusFormulaEl = document.getElementById("result-accuracy-bonus-formula");
  const resultSpeedBonusEl = document.getElementById("result-speed-bonus");
  const resultSpeedBonusFormulaEl = document.getElementById("result-speed-bonus-formula");
  const resultFinalScoreRowEl = document.getElementById("result-final-score-row");
  const resultCorrectEl = document.getElementById("result-correct");
  const resultAnsweredEl = document.getElementById("result-answered");
  const resultAccuracyEl = document.getElementById("result-accuracy");
  const resultAvgTimeEl = document.getElementById("result-avg-time");
  const resultExtraSummaryEl = document.getElementById("result-extra-summary");
  const historyCountBadgeEl = document.getElementById("history-count-badge");
  const resultHistoryListEl = document.getElementById("result-history-list");
  const resultRankCardEl = document.getElementById("result-rank-card");
  const resultRankMedalEl = document.getElementById("result-rank-medal");
  const resultRankValueEl = document.getElementById("result-rank-value");
  const resultRankTotalEl = document.getElementById("result-rank-total");
  const leaderboardSectionEl = document.getElementById("leaderboard-section");
  const leaderboardBodyEl = document.getElementById("leaderboard-body");
  const leaderboardRefreshBtn = document.getElementById("leaderboard-refresh-btn");
  const sheetsSyncBoxEl = document.getElementById("sheets-sync-box");
  const sheetsSyncIconEl = document.getElementById("sheets-sync-icon");
  const sheetsSyncTextEl = document.getElementById("sheets-sync-text");
  const sheetsRetryBtn = document.getElementById("sheets-retry-btn");
  const playAgainBtn = document.getElementById("play-again-btn");

  // Modal ขยายรูป
  const imageModalEl = document.getElementById("image-modal");
  const modalImageEl = document.getElementById("modal-image");
  const modalBackdropEl = document.getElementById("modal-backdrop");
  const closeModalBtn = document.getElementById("close-modal-btn");

  const CHOICE_LABELS = ["ก", "ข", "ค", "ง", "จ"];

  // อ่านเวลาจำกัดต่อข้อจากไฟล์ config.js ที่ผู้สร้างกำหนดไว้เท่านั้น
  const configuredTimeLimit = Math.max(
    1,
    Math.floor(Number(config.timeLimit ?? config.defaultTimeLimit) || 30)
  );

  // ==================== สถานะเกม ====================
  const state = {
    playerName: "",
    timeLimit: configuredTimeLimit,
    targetCorrect: Math.max(1, Number(config.targetCorrectCount) || 10),
    totalScore: 0,
    correctTotal: 0,
    answeredTotal: 0,
    wrongTotal: 0,
    timeoutTotal: 0,
    questionNumber: 0,
    currentQuestion: null,
    currentShuffledChoices: [],
    lastQuestionIdx: null,
    isAnswered: false,

    // สถานะระบบจับเวลาแบบเรียล์ไทม์ (รองรับสกิลช้าลง 2 เท่า และเพิ่มเวลา +10 วิ)
    timerInterval: null,
    lastTickTime: 0,
    baseTimeMs: configuredTimeLimit * 1000,
    timerDisplayMaxMs: configuredTimeLimit * 1000,
    timeRemainingMs: configuredTimeLimit * 1000,
    questionElapsedMs: 0,
    timeSpeedMultiplier: 1,

    // สถานะ Power-Ups
    powerUpsUnlocked: false,
    powerUps: [],
    underMaxPowerUpStreak: 0,
    activeEffects: {
      slowStacks: 0,
      extraSecondsAdded: 0,
      scoreMultiplier: 1,
      bonusPoints: 0
    },

    // สถิติรายข้อสำหรับสุ่มแบบถ่วงน้ำหนัก และคิดคะแนนกรณีเจอข้อซ้ำ
    questionStats: [],

    // ประวัติการทำโจทย์ทุกข้อสำหรับหน้าสรุปผลและโบนัสความไว
    questionHistory: [],

    // ข้อมูลเวลาที่เริ่มกดเล่นและสถานะการส่งออก Google Sheets
    gameStartedAt: null,
    lastExportPayload: null,
    lastSavedRow: 0,
    isSendingSheets: false,
    isLoadingLeaderboard: false
  };

  // ==================== ฟังก์ชันช่วยเหลือ ====================
  function formatNumber(num) {
    return Math.round(num).toLocaleString("th-TH");
  }

  function formatSeconds(sec) {
    return Number(sec).toFixed(1);
  }

  function formatPercent(ratio) {
    const pct = ratio * 100;
    return Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function formatDateTime(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const yyyy = d.getFullYear();
    const mm = pad2(d.getMonth() + 1);
    const dd = pad2(d.getDate());
    const hh = pad2(d.getHours());
    const mi = pad2(d.getMinutes());
    const ss = pad2(d.getSeconds());
    return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
  }

  function generateSubmissionId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function showToast(message, variant = "powerup") {
    const el = document.createElement("div");
    el.className = `toast toast-${variant}`;
    el.textContent = message;
    toastContainerEl.appendChild(el);
    setTimeout(() => {
      if (el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }, 3300);
  }

  function launchConfetti(count = 28) {
    const colors = ["#6366f1", "#ec4899", "#f59e0b", "#10b981", "#0ea5e9", "#a855f7"];
    for (let i = 0; i < count; i++) {
      const piece = document.createElement("span");
      piece.className = "confetti-piece";
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty("--dur", `${1.2 + Math.random() * 1.1}s`);
      piece.style.setProperty("--drift", `${(Math.random() - 0.5) * 160}px`);
      piece.style.setProperty("--rot", `${360 + Math.random() * 540}deg`);
      piece.style.animationDelay = `${Math.random() * 0.25}s`;
      confettiLayerEl.appendChild(piece);
      setTimeout(() => {
        if (piece.parentNode) piece.parentNode.removeChild(piece);
      }, 2600);
    }
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // ==================== ฟังก์ชันเริ่มต้น ====================
  function initApp() {
    gameTitleEl.textContent = config.gameTitle || "เกมตอบคำถาม";
    questionPromptEl.textContent =
      config.questionPrompt || "รูปสามเหลี่ยมสองรูปดังกล่าวเท่ากันทุกประการด้วยความสัมพันธ์แบบใด";
    startTargetCountEl.textContent = `${state.targetCorrect} ข้อ`;

    bindEvents();
  }

  function bindEvents() {
    playerNameInput.addEventListener("input", () => {
      nameErrorEl.hidden = true;
    });

    startForm.addEventListener("submit", handleStartGame);
    nextQuestionBtn.addEventListener("click", handleNextStep);
    playAgainBtn.addEventListener("click", resetToStartScreen);
    sheetsRetryBtn.addEventListener("click", () => {
      if (state.lastExportPayload && !state.isSendingSheets) {
        sendResultToGoogleSheets(state.lastExportPayload);
      }
    });

    leaderboardRefreshBtn.addEventListener("click", () => {
      if (!state.isLoadingLeaderboard) {
        fetchLeaderboardFromGoogleSheets(state.lastExportPayload, state.lastSavedRow);
      }
    });

    soundToggleBtn.addEventListener("click", () => {
      soundFX.enabled = !soundFX.enabled;
      soundToggleBtn.textContent = soundFX.enabled ? "🔊" : "🔇";
      soundToggleBtn.classList.toggle("muted", !soundFX.enabled);
      soundToggleBtn.setAttribute("aria-pressed", String(soundFX.enabled));
    });

    // จัดการกรณีโหลดรูปไม่เจอ
    questionImageEl.addEventListener("error", () => {
      questionImageEl.hidden = true;
      zoomQuestionBtn.hidden = true;
      questionImageFallbackEl.hidden = false;
      questionImagePathEl.textContent = state.currentQuestion ? state.currentQuestion.questionImage : "";
    });

    questionImageEl.addEventListener("load", () => {
      questionImageEl.hidden = false;
      zoomQuestionBtn.hidden = false;
      questionImageFallbackEl.hidden = true;
    });

    explanationImageEl.addEventListener("error", () => {
      explanationImageEl.hidden = true;
      zoomExplanationBtn.hidden = true;
      explanationImageFallbackEl.hidden = false;
      explanationImagePathEl.textContent = state.currentQuestion ? state.currentQuestion.explanationImage : "";
    });

    explanationImageEl.addEventListener("load", () => {
      explanationImageEl.hidden = false;
      zoomExplanationBtn.hidden = false;
      explanationImageFallbackEl.hidden = true;
    });

    // ขยายรูปภาพ
    const openQuestionZoom = () => {
      if (!questionImageEl.hidden && questionImageEl.src) {
        openImageModal(questionImageEl.src);
      }
    };
    const openExplanationZoom = () => {
      if (!explanationImageEl.hidden && explanationImageEl.src) {
        openImageModal(explanationImageEl.src);
      }
    };

    zoomQuestionBtn.addEventListener("click", openQuestionZoom);
    questionImageEl.addEventListener("click", openQuestionZoom);
    zoomExplanationBtn.addEventListener("click", openExplanationZoom);
    explanationImageEl.addEventListener("click", openExplanationZoom);

    closeModalBtn.addEventListener("click", closeImageModal);
    modalBackdropEl.addEventListener("click", closeImageModal);

    // คีย์ลัดสำหรับเล่นบนคอมพิวเตอร์
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !imageModalEl.hidden) {
        closeImageModal();
        return;
      }
      if (!screens.quiz.classList.contains("active") || !imageModalEl.hidden) {
        return;
      }
      if (!state.isAnswered && ["1", "2", "3", "4", "5"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < state.currentShuffledChoices.length) {
          handleSelectChoice(idx);
        }
      } else if (state.isAnswered && e.key === "Enter") {
        handleNextStep();
      }
    });
  }

  function showScreen(screenKey) {
    Object.keys(screens).forEach((key) => {
      screens[key].classList.toggle("active", key === screenKey);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ==================== เริ่มเกม ====================
  function handleStartGame(e) {
    e.preventDefault();

    const name = playerNameInput.value.trim();

    if (!name) {
      nameErrorEl.hidden = false;
      playerNameInput.focus();
      return;
    }

    // รีเซ็ตสถานะเกมใหม่ทั้งหมด
    state.playerName = name;
    state.timeLimit = configuredTimeLimit;
    state.baseTimeMs = configuredTimeLimit * 1000;
    state.totalScore = 0;
    state.correctTotal = 0;
    state.answeredTotal = 0;
    state.wrongTotal = 0;
    state.timeoutTotal = 0;
    state.questionNumber = 0;
    state.lastQuestionIdx = null;
    state.questionHistory = [];
    state.gameStartedAt = new Date();
    state.lastExportPayload = null;
    state.lastSavedRow = 0;
    state.isSendingSheets = false;
    state.isLoadingLeaderboard = false;

    state.powerUpsUnlocked = false;
    state.powerUps = [];
    state.underMaxPowerUpStreak = 0;
    resetActiveEffects();

    state.questionStats = config.questions.map(() => ({
      wrongStreak: 0,
      correctCount: 0,
      attemptCount: 0,
      timeLimitSec: configuredTimeLimit
    }));

    hudPlayerNameEl.textContent = state.playerName;
    hudTargetCountEl.textContent = state.targetCorrect;
    hudScoreEl.textContent = "0";
    hudScoreDeltaEl.hidden = true;
    updateProgressHUD();

    showScreen("quiz");
    loadNextQuestion();
  }

  function resetActiveEffects() {
    state.timeSpeedMultiplier = 1;
    state.activeEffects = {
      slowStacks: 0,
      extraSecondsAdded: 0,
      scoreMultiplier: 1,
      bonusPoints: 0
    };
  }

  // ==================== ระบบสุ่มคำถามแบบถ่วงน้ำหนัก ====================
  function getQuestionWeight(stat) {
    if (stat.wrongStreak > 0) {
      return 10 + stat.wrongStreak * 6;
    }
    if (stat.correctCount > 0) {
      return 5;
    }
    return 10;
  }

  function pickWeightedRandomQuestionIndex() {
    const total = config.questions.length;

    const candidateIndices = [];
    for (let i = 0; i < total; i++) {
      if (total > 1 && i === state.lastQuestionIdx) continue;
      candidateIndices.push(i);
    }

    const weights = candidateIndices.map((idx) =>
      getQuestionWeight(state.questionStats[idx])
    );

    const totalWeight = weights.reduce((sum, w) => sum + w, 0);
    let randomPoint = Math.random() * totalWeight;

    for (let i = 0; i < candidateIndices.length; i++) {
      randomPoint -= weights[i];
      if (randomPoint <= 0) {
        return candidateIndices[i];
      }
    }

    return candidateIndices[candidateIndices.length - 1];
  }

  // ==================== ระบบ Power-Ups ====================
  function grantRandomUniquePowerUps(count) {
    const available = ALL_POWER_UP_IDS.filter((id) => !state.powerUps.includes(id));
    const shuffled = shuffleArray(available);
    const granted = shuffled.slice(0, Math.min(count, POWER_UP_MAX_SLOTS - state.powerUps.length));
    state.powerUps.push(...granted);
    return granted;
  }

  function evaluatePowerUpProgression() {
    if (!state.powerUpsUnlocked && state.answeredTotal >= POWER_UP_UNLOCK_AFTER) {
      state.powerUpsUnlocked = true;
      state.underMaxPowerUpStreak = 0;
      grantRandomUniquePowerUps(POWER_UP_MAX_SLOTS);
      soundFX.powerup();
      showToast("🎉 ปลดล็อกสกิลตัวช่วยแล้ว! รับสุ่มไปเลย 3 ชิ้น", "unlock");
      return;
    }

    if (state.powerUpsUnlocked) {
      if (state.powerUps.length < POWER_UP_MAX_SLOTS) {
        state.underMaxPowerUpStreak += 1;
        if (state.underMaxPowerUpStreak >= POWER_UP_REFILL_STREAK) {
          const added = grantRandomUniquePowerUps(1);
          state.underMaxPowerUpStreak = 0;
          if (added.length > 0) {
            const pu = POWER_UPS[added[0]];
            soundFX.powerup();
            showToast(`🎁 เติมสกิลฟรี! ได้รับ “${pu.name}”`, "unlock");
          }
        }
      } else {
        state.underMaxPowerUpStreak = 0;
      }
    }
  }

  function getRemainingWrongChoiceIndices() {
    const indices = [];
    state.currentShuffledChoices.forEach((choice, idx) => {
      if (!choice.isCorrect && !choice.eliminated) {
        indices.push(idx);
      }
    });
    return indices;
  }

  function renderActiveEffects() {
    activeEffectsBarEl.innerHTML = "";
    const pills = [];

    if (state.activeEffects.slowStacks > 0) {
      const slowFactor = Math.pow(2, state.activeEffects.slowStacks);
      pills.push({ text: `🐢 ช้าลง ${slowFactor} เท่า`, cls: "effect-slow" });
    }
    if (state.activeEffects.extraSecondsAdded > 0) {
      pills.push({ text: `⏱️ +${state.activeEffects.extraSecondsAdded} วิ`, cls: "effect-slow" });
    }
    if (state.activeEffects.scoreMultiplier > 1) {
      pills.push({ text: `⚡ คะแนน ×${state.activeEffects.scoreMultiplier}`, cls: "effect-double" });
    }
    if (state.activeEffects.bonusPoints > 0) {
      pills.push({ text: `💰 +${formatNumber(state.activeEffects.bonusPoints)}`, cls: "effect-plus" });
    }

    pills.forEach((p) => {
      const span = document.createElement("span");
      span.className = `effect-pill ${p.cls}`;
      span.textContent = p.text;
      activeEffectsBarEl.appendChild(span);
    });
  }

  function renderPowerUps() {
    powerupsSlotsEl.innerHTML = "";

    if (!state.powerUpsUnlocked) {
      const remainingToUnlock = Math.max(0, POWER_UP_UNLOCK_AFTER - state.answeredTotal);
      powerupsStatusEl.textContent = `ลุยอีก ${remainingToUnlock} ข้อเพื่อปลดล็อก!`;

      for (let i = 0; i < POWER_UP_MAX_SLOTS; i++) {
        const slot = document.createElement("div");
        slot.className = "powerup-slot-empty locked";
        slot.textContent = "🔒 รอปลดล็อก";
        powerupsSlotsEl.appendChild(slot);
      }
      return;
    }

    if (state.powerUps.length >= POWER_UP_MAX_SLOTS) {
      powerupsStatusEl.textContent = `กดใช้ได้เลย (${state.powerUps.length}/${POWER_UP_MAX_SLOTS})`;
    } else {
      const remainingToRefill = Math.max(1, POWER_UP_REFILL_STREAK - state.underMaxPowerUpStreak);
      powerupsStatusEl.textContent = `สุ่มเติมฟรีอีก ${remainingToRefill} ข้อ`;
    }

    const wrongLeft = getRemainingWrongChoiceIndices().length;

    for (let i = 0; i < POWER_UP_MAX_SLOTS; i++) {
      const puId = state.powerUps[i];
      if (!puId) {
        const emptySlot = document.createElement("div");
        emptySlot.className = "powerup-slot-empty";
        emptySlot.textContent = "ว่างอยู่";
        powerupsSlotsEl.appendChild(emptySlot);
        continue;
      }

      const pu = POWER_UPS[puId];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `powerup-btn pu-${pu.id}`;

      const cannotCut = (pu.id === "cut_3" || pu.id === "cut_1") && wrongLeft === 0;
      btn.disabled = state.isAnswered || cannotCut;

      const iconEl = document.createElement("span");
      iconEl.className = "powerup-icon";
      iconEl.textContent = pu.icon;

      const nameEl = document.createElement("span");
      nameEl.className = "powerup-name";
      nameEl.textContent = pu.name;

      const descEl = document.createElement("span");
      descEl.className = "powerup-desc";
      descEl.textContent = pu.shortDesc;

      btn.appendChild(iconEl);
      btn.appendChild(nameEl);
      btn.appendChild(descEl);

      btn.addEventListener("click", () => usePowerUp(i));
      powerupsSlotsEl.appendChild(btn);
    }
  }

  function usePowerUp(slotIndex) {
    if (state.isAnswered) return;
    const puId = state.powerUps[slotIndex];
    if (!puId) return;

    const wrongLeft = getRemainingWrongChoiceIndices().length;
    if ((puId === "cut_3" || puId === "cut_1") && wrongLeft === 0) {
      return;
    }

    state.powerUps.splice(slotIndex, 1);
    soundFX.powerup();

    if (puId === "mystery") {
      let pool = BASE_SIX_POWER_UP_IDS;
      if (wrongLeft === 0) {
        pool = BASE_SIX_POWER_UP_IDS.filter((id) => id !== "cut_3" && id !== "cut_1");
      }
      const rolledId = pool[Math.floor(Math.random() * pool.length)];
      const rolledPu = POWER_UPS[rolledId];
      const detailMsg = applyPowerUpEffect(rolledId);
      showToast(`🎲 “อะไร?” สุ่มได้ “${rolledPu.name}” — ${detailMsg}`, "powerup");
    } else {
      const pu = POWER_UPS[puId];
      const detailMsg = applyPowerUpEffect(puId);
      showToast(`${pu.icon} เปิดใช้ “${pu.name}” — ${detailMsg}`, "powerup");
    }

    renderActiveEffects();
    renderPowerUps();
  }

  function applyPowerUpEffect(effectId) {
    switch (effectId) {
      case "slow_time": {
        state.timeSpeedMultiplier *= 0.5;
        state.activeEffects.slowStacks += 1;
        updateTimerDisplay();
        const factor = Math.pow(2, state.activeEffects.slowStacks);
        return `เวลาเดินช้าลง ${factor} เท่า`;
      }

      case "extra_time": {
        state.timeRemainingMs += 10000;
        state.timerDisplayMaxMs = Math.max(state.timerDisplayMaxMs, state.timeRemainingMs);
        state.activeEffects.extraSecondsAdded += 10;
        updateTimerDisplay();
        return "ต่อเวลาให้เพิ่มอีก 10 วินาที!";
      }

      case "cut_3": {
        const cutCount = eliminateWrongChoices(3);
        return `ตัดช้อยส์ผิดทิ้ง ${cutCount} ข้อ`;
      }

      case "cut_1": {
        const cutCount = eliminateWrongChoices(1);
        return `ตัดช้อยส์ผิดทิ้ง ${cutCount} ข้อ`;
      }

      case "double_score": {
        state.activeEffects.scoreMultiplier *= 2;
        return `คะแนนข้อนี้คูณ ${state.activeEffects.scoreMultiplier} เท่า!`;
      }

      case "plus_1000": {
        state.activeEffects.bonusPoints += 1000;
        return `บวกเพิ่มทันที +${formatNumber(state.activeEffects.bonusPoints)} คะแนน`;
      }

      default:
        return "เปิดใช้งานสกิลแล้ว";
    }
  }

  function eliminateWrongChoices(maxToCut) {
    const wrongIndices = shuffleArray(getRemainingWrongChoiceIndices());
    const toEliminate = wrongIndices.slice(0, maxToCut);
    const buttons = choicesContainerEl.querySelectorAll(".choice-btn");

    toEliminate.forEach((idx) => {
      state.currentShuffledChoices[idx].eliminated = true;
      const btn = buttons[idx];
      if (btn) {
        btn.disabled = true;
        btn.classList.add("is-eliminated");
        const statusEl = btn.querySelector(".choice-status");
        if (statusEl) {
          statusEl.hidden = false;
          statusEl.textContent = "ตัดทิ้งแล้ว";
        }
      }
    });

    return toEliminate.length;
  }

  // ==================== แสดงคำถาม ====================
  function loadNextQuestion() {
    stopTimer();
    state.isAnswered = false;
    state.questionNumber += 1;
    resetActiveEffects();

    const selectedIdx = pickWeightedRandomQuestionIndex();
    const selected = config.questions[selectedIdx];
    state.currentQuestion = selected;
    state.lastQuestionIdx = selectedIdx;

    questionBadgeEl.textContent = `ข้อที่ ${state.questionNumber}`;
    renderActiveEffects();

    // โหลดรูปคำถาม
    questionImageEl.hidden = false;
    zoomQuestionBtn.hidden = false;
    questionImageFallbackEl.hidden = true;
    questionImageEl.src = selected.questionImage;

    // ซ่อนผลเฉลยของข้อก่อนหน้า
    feedbackBannerEl.hidden = true;
    feedbackBannerEl.className = "feedback-banner";
    feedbackDetailEl.hidden = true;
    explanationPanelEl.hidden = true;

    // เตรียมช้อยส์ 5 ข้อพร้อมสับเปลี่ยนลำดับใหม่ทุกครั้ง
    const rawChoices = Array.isArray(selected.choices) ? selected.choices.slice(0, 5) : [];
    const correctIdx = Number(selected.correctChoice) - 1;
    const mappedChoices = rawChoices.map((text, index) => ({
      text,
      isCorrect: index === correctIdx,
      eliminated: false
    }));

    state.currentShuffledChoices = shuffleArray(mappedChoices);
    renderChoices();
    renderPowerUps();

    window.scrollTo({ top: 0, behavior: "smooth" });

    const qStat = state.questionStats[selectedIdx];
    const questionTimeSec = qStat ? qStat.timeLimitSec : state.timeLimit;
    startTimer(questionTimeSec);
  }

  function renderChoices() {
    choicesContainerEl.innerHTML = "";

    state.currentShuffledChoices.forEach((choice, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.dataset.index = idx;

      const labelSpan = document.createElement("span");
      labelSpan.className = "choice-letter";
      labelSpan.textContent = CHOICE_LABELS[idx] || String(idx + 1);

      const textSpan = document.createElement("span");
      textSpan.className = "choice-text";
      textSpan.textContent = choice.text;

      const statusSpan = document.createElement("span");
      statusSpan.className = "choice-status";
      statusSpan.hidden = true;

      btn.appendChild(labelSpan);
      btn.appendChild(textSpan);
      btn.appendChild(statusSpan);

      btn.addEventListener("click", () => handleSelectChoice(idx));
      choicesContainerEl.appendChild(btn);
    });
  }

  // ==================== ระบบจับเวลาแบบเรียล์ไทม์ ====================
  function startTimer(timeLimitSec) {
    const activeSec = Math.max(1, Number(timeLimitSec) || state.timeLimit);
    state.baseTimeMs = activeSec * 1000;
    state.timerDisplayMaxMs = state.baseTimeMs;
    state.timeRemainingMs = state.baseTimeMs;
    state.questionElapsedMs = 0;
    state.lastTickTime = performance.now();

    updateTimerDisplay();

    state.timerInterval = setInterval(() => {
      const now = performance.now();
      const delta = Math.max(0, now - state.lastTickTime);
      state.lastTickTime = now;

      state.questionElapsedMs += delta;
      state.timeRemainingMs = Math.max(0, state.timeRemainingMs - delta * state.timeSpeedMultiplier);
      updateTimerDisplay();

      if (state.timeRemainingMs <= 0) {
        stopTimer();
        handleTimeOut();
      }
    }, 50);
  }

  function flushCurrentTimerTick() {
    if (state.timerInterval !== null) {
      const now = performance.now();
      const delta = Math.max(0, now - state.lastTickTime);
      state.lastTickTime = now;
      state.questionElapsedMs += delta;
      state.timeRemainingMs = Math.max(0, state.timeRemainingMs - delta * state.timeSpeedMultiplier);
    }
  }

  function stopTimer() {
    if (state.timerInterval !== null) {
      clearInterval(state.timerInterval);
      state.timerInterval = null;
    }
  }

  function updateTimerDisplay() {
    const secondsLeft = Math.ceil(state.timeRemainingMs / 1000);
    const pct = Math.max(0, Math.min(100, (state.timeRemainingMs / state.timerDisplayMaxMs) * 100));

    hudTimerEl.textContent = secondsLeft;
    timerBarFillEl.style.width = `${pct}%`;

    timerBoxEl.classList.remove("warning", "danger", "slowed");
    timerBarFillEl.classList.remove("warning", "danger", "slowed");

    if (pct <= 25 || secondsLeft <= 5) {
      timerBoxEl.classList.add("danger");
      timerBarFillEl.classList.add("danger");
    } else if (pct <= 50) {
      timerBoxEl.classList.add("warning");
      timerBarFillEl.classList.add("warning");
    } else if (state.activeEffects.slowStacks > 0) {
      timerBoxEl.classList.add("slowed");
      timerBarFillEl.classList.add("slowed");
    }
  }

  // ==================== ระบบคำนวณคะแนน ====================
  function calculateQuestionScore(isCorrect, prevCorrectCount) {
    let rawTimeScore = 0;
    let repeatPenalty = 0;
    let baseQuestionScore = 0;
    const remainingRatio = Math.max(0, Math.min(1, state.timeRemainingMs / state.baseTimeMs));

    if (isCorrect) {
      rawTimeScore = Math.round(1000 + 1000 * remainingRatio);
      repeatPenalty = prevCorrectCount * 100;
      baseQuestionScore = Math.max(1000, rawTimeScore - repeatPenalty);
    }

    const bonus = state.activeEffects.bonusPoints;
    const multiplier = state.activeEffects.scoreMultiplier;
    const finalScore = Math.round((baseQuestionScore + bonus) * multiplier);

    return {
      remainingRatio,
      rawTimeScore,
      repeatPenalty,
      baseQuestionScore,
      bonus,
      multiplier,
      finalScore
    };
  }

  /**
   * คำนวณโบนัสและคะแนนสุดท้ายหลังจบเกม:
   * คะแนนสุดท้าย = คะแนนรวมทั้งหมด
   *              + (10,000 × ความแม่นยำ) [โบนัสความแม่นยำ]
   *              + (5,000 × สัดส่วนเฉลี่ยแบบเลขคณิตของเวลาที่เหลือในแต่ละข้อที่ตอบถูก) [โบนัสความไว]
   */
  function calculateFinalBonuses() {
    const accuracyRatio =
      state.answeredTotal > 0 ? state.correctTotal / state.answeredTotal : 0;
    const accuracyBonus = Math.round(10000 * accuracyRatio);

    const correctItems = state.questionHistory.filter((item) => item.isCorrect);
    const avgCorrectRemainingRatio =
      correctItems.length > 0
        ? correctItems.reduce((sum, item) => sum + item.remainingRatio, 0) / correctItems.length
        : 0;
    const speedBonus = Math.round(5000 * avgCorrectRemainingRatio);

    const finalScore = state.totalScore + accuracyBonus + speedBonus;

    return {
      accuracyRatio,
      accuracyBonus,
      avgCorrectRemainingRatio,
      speedBonus,
      finalScore
    };
  }

  function buildScoreDetailText(isCorrect, scoreInfo) {
    const parts = [];

    if (isCorrect) {
      if (scoreInfo.repeatPenalty > 0) {
        parts.push(`คะแนนความไว ${formatNumber(scoreInfo.rawTimeScore)}`);
        parts.push(`เจอซ้ำ -${formatNumber(scoreInfo.repeatPenalty)}`);
        parts.push(`สุทธิ ${formatNumber(scoreInfo.baseQuestionScore)}`);
      } else {
        parts.push(`คะแนนความไว ${formatNumber(scoreInfo.baseQuestionScore)}`);
      }
    }

    if (scoreInfo.bonus > 0) {
      parts.push(`สกิล 1,000 (+${formatNumber(scoreInfo.bonus)})`);
    }

    if (scoreInfo.multiplier > 1) {
      parts.push(`สกิล เบิ้ลๆๆ (×${scoreInfo.multiplier})`);
    }

    return parts.join(" • ");
  }

  function updateScoreHUD(earnedPoints) {
    hudScoreEl.textContent = formatNumber(state.totalScore);
    if (earnedPoints > 0) {
      hudScoreDeltaEl.textContent = `+${formatNumber(earnedPoints)}`;
      hudScoreDeltaEl.hidden = false;
      hudScoreDeltaEl.style.animation = "none";
      void hudScoreDeltaEl.offsetWidth;
      hudScoreDeltaEl.style.animation = "";
    } else {
      hudScoreDeltaEl.hidden = true;
    }
  }

  // ==================== ตรวจคำตอบและแสดงเฉลย ====================
  function handleSelectChoice(selectedIdx) {
    if (state.isAnswered) return;
    const chosen = state.currentShuffledChoices[selectedIdx];
    if (!chosen || chosen.eliminated) return;

    flushCurrentTimerTick();
    state.isAnswered = true;
    stopTimer();

    const isCorrect = Boolean(chosen.isCorrect);
    const qIdx = state.lastQuestionIdx;
    const qStat = state.questionStats[qIdx];
    const prevCorrectCount = qStat.correctCount;

    const scoreInfo = calculateQuestionScore(isCorrect, prevCorrectCount);
    const timeSpentSec = Math.max(0.1, state.questionElapsedMs / 1000);

    state.totalScore += scoreInfo.finalScore;
    state.answeredTotal += 1;
    qStat.attemptCount += 1;

    // บันทึกประวัติข้อนี้ (ไม่เก็บเฉลยหรือช้อยส์ที่เลือกเพื่อใช้แสดงในหน้าสรุป)
    state.questionHistory.push({
      questionNumber: state.questionNumber,
      isCorrect,
      isTimeout: false,
      timeSpentSec,
      remainingRatio: scoreInfo.remainingRatio,
      netScore: scoreInfo.finalScore
    });

    if (isCorrect) {
      state.correctTotal += 1;
      qStat.wrongStreak = 0;
      qStat.correctCount += 1;
      // ตอบถูก: ลดเวลาข้อนี้ลง 3 วินาทีสำหรับรอบถัดไป (เพดานน้อยที่สุด 6 วินาที)
      qStat.timeLimitSec = Math.max(
        TIME_MIN_FLOOR_SEC,
        qStat.timeLimitSec - TIME_DECREASE_ON_CORRECT_SEC
      );

      soundFX.correct();
      if (scoreInfo.finalScore >= 1800) {
        launchConfetti(16);
      }

      const cheer = CORRECT_MESSAGES[state.correctTotal % CORRECT_MESSAGES.length];
      const mainMsg = `${cheer} รับไป +${formatNumber(scoreInfo.finalScore)} คะแนน`;
      const detailMsg = buildScoreDetailText(true, scoreInfo);
      showFeedback("correct", mainMsg, detailMsg);
    } else {
      state.wrongTotal += 1;
      qStat.wrongStreak += 1;
      // ตอบผิด: เพิ่มเวลาข้อนี้ขึ้น 1 วินาทีสำหรับรอบถัดไป (ไม่จำกัดเพดาน)
      qStat.timeLimitSec += TIME_INCREASE_ON_WRONG_SEC;

      soundFX.wrong();

      const mainMsg =
        scoreInfo.finalScore > 0
          ? `😅 พลาดไปนิด แต่สกิลช่วยไว้! ได้ +${formatNumber(scoreInfo.finalScore)} คะแนน`
          : "😅 พลาดไปนิดเดียว! ดูเฉลยด้านล่างแล้วลุยต่อเลย";
      const detailMsg = buildScoreDetailText(false, scoreInfo);
      showFeedback("wrong", mainMsg, detailMsg);
    }

    updateScoreHUD(scoreInfo.finalScore);
    highlightChoices(selectedIdx);
    updateProgressHUD();

    if (state.correctTotal < state.targetCorrect) {
      evaluatePowerUpProgression();
    }
    renderPowerUps();
    showExplanation();
  }

  function handleTimeOut() {
    if (state.isAnswered) return;
    state.isAnswered = true;

    const qIdx = state.lastQuestionIdx;
    const qStat = state.questionStats[qIdx];

    const scoreInfo = calculateQuestionScore(false, qStat.correctCount);
    const usedTimePowerUp =
      state.activeEffects.slowStacks > 0 || state.activeEffects.extraSecondsAdded > 0;
    const effectiveElapsedMs = usedTimePowerUp
      ? state.questionElapsedMs
      : Math.min(state.questionElapsedMs, state.baseTimeMs);
    const timeSpentSec = Math.max(0.1, effectiveElapsedMs / 1000);

    state.totalScore += scoreInfo.finalScore;
    state.answeredTotal += 1;
    state.timeoutTotal += 1;
    qStat.attemptCount += 1;
    qStat.wrongStreak += 1;
    // หมดเวลาถือว่าตอบผิด: เพิ่มเวลาข้อนี้ขึ้น 1 วินาทีสำหรับรอบถัดไป (ไม่จำกัดเพดาน)
    qStat.timeLimitSec += TIME_INCREASE_ON_WRONG_SEC;

    state.questionHistory.push({
      questionNumber: state.questionNumber,
      isCorrect: false,
      isTimeout: true,
      timeSpentSec,
      remainingRatio: 0,
      netScore: scoreInfo.finalScore
    });

    soundFX.wrong();

    const mainMsg =
      scoreInfo.finalScore > 0
        ? `⏰ หมดเวลาแล้ว แต่สกิลยังแจก +${formatNumber(scoreInfo.finalScore)} คะแนน!`
        : "⏰ หมดเวลาซะก่อน! มาดูเฉลยกันเถอะ";
    const detailMsg = buildScoreDetailText(false, scoreInfo);
    showFeedback("timeout", mainMsg, detailMsg);

    updateScoreHUD(scoreInfo.finalScore);
    highlightChoices(-1);
    updateProgressHUD();

    if (state.correctTotal < state.targetCorrect) {
      evaluatePowerUpProgression();
    }
    renderPowerUps();
    showExplanation();
  }

  function showFeedback(type, mainMessage, detailMessage) {
    feedbackBannerEl.hidden = false;
    feedbackBannerEl.className = `feedback-banner ${type}`;
    feedbackMainEl.textContent = mainMessage;

    if (detailMessage) {
      feedbackDetailEl.textContent = detailMessage;
      feedbackDetailEl.hidden = false;
    } else {
      feedbackDetailEl.hidden = true;
    }
  }

  function highlightChoices(selectedIdx) {
    const buttons = choicesContainerEl.querySelectorAll(".choice-btn");

    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      const choice = state.currentShuffledChoices[idx];
      const statusEl = btn.querySelector(".choice-status");

      if (choice.isCorrect) {
        btn.classList.add("is-correct");
        statusEl.hidden = false;
        statusEl.textContent = "✓ เฉลยที่ถูก";
      } else if (idx === selectedIdx) {
        btn.classList.add("is-wrong");
        statusEl.hidden = false;
        statusEl.textContent = "✗ ที่เลือกไว้";
      } else if (!choice.eliminated) {
        btn.classList.add("is-dimmed");
      }
    });
  }

  function showExplanation() {
    explanationImageEl.hidden = false;
    zoomExplanationBtn.hidden = false;
    explanationImageFallbackEl.hidden = true;
    explanationImageEl.src = state.currentQuestion.explanationImage;

    if (state.correctTotal >= state.targetCorrect) {
      nextQuestionBtn.textContent = "🏆 ไปดูสรุปคะแนนกัน!";
    } else {
      nextQuestionBtn.textContent = "ลุยข้อต่อไป ➜";
    }

    explanationPanelEl.hidden = false;
    explanationPanelEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function updateProgressHUD() {
    hudCorrectCountEl.textContent = state.correctTotal;
    hudAnsweredCountEl.textContent = state.answeredTotal;
    const progressPct = Math.min(100, (state.correctTotal / state.targetCorrect) * 100);
    goalProgressBarEl.style.width = `${progressPct}%`;
  }

  function handleNextStep() {
    if (state.correctTotal >= state.targetCorrect) {
      showResultScreen();
    } else {
      loadNextQuestion();
    }
  }

  // ==================== หน้าสรุปผล ====================
  function getRankInfo(accuracy) {
    if (accuracy >= 90) {
      return { icon: "🏆", badge: "ตัวตึงสามเหลี่ยม! แม่นระดับเทพ" };
    }
    if (accuracy >= 75) {
      return { icon: "🌟", badge: "เก่งมาก! เซียนความเท่ากันทุกประการ" };
    }
    if (accuracy >= 60) {
      return { icon: "👍", badge: "เยี่ยมเลย! เข้าใจเกือบเป๊ะแล้ว" };
    }
    return { icon: "💪", badge: "สู้ได้ดีมาก! ลองอีกรอบรับรองปังกว่าเดิม" };
  }

  function renderResultHistory() {
    resultHistoryListEl.innerHTML = "";
    historyCountBadgeEl.textContent = `${state.questionHistory.length} ข้อ`;

    state.questionHistory.forEach((item) => {
      const row = document.createElement("div");
      const rowType = item.isCorrect ? "item-correct" : item.isTimeout ? "item-timeout" : "item-wrong";
      row.className = `history-item ${rowType}`;

      const qNumEl = document.createElement("span");
      qNumEl.className = "history-qnum";
      qNumEl.textContent = `ข้อที่ ${item.questionNumber}`;

      const statusEl = document.createElement("span");
      statusEl.className = `history-status ${
        item.isCorrect ? "status-correct" : item.isTimeout ? "status-timeout" : "status-wrong"
      }`;
      statusEl.textContent = item.isCorrect
        ? "✓ ถูก"
        : item.isTimeout
        ? "✗ ผิด (หมดเวลา)"
        : "✗ ผิด";

      const timeEl = document.createElement("span");
      timeEl.className = "history-time";
      timeEl.textContent = `⏱️ ใช้เวลา ${formatSeconds(item.timeSpentSec)} วินาที`;

      const scoreEl = document.createElement("span");
      scoreEl.className = "history-score";
      if (!item.isCorrect && item.netScore > 0) {
        scoreEl.classList.add("has-bonus");
      }
      scoreEl.textContent =
        item.netScore > 0
          ? `+${formatNumber(item.netScore)} คะแนน`
          : "0 คะแนน";

      row.appendChild(qNumEl);
      row.appendChild(statusEl);
      row.appendChild(timeEl);
      row.appendChild(scoreEl);
      resultHistoryListEl.appendChild(row);
    });
  }

  function showResultScreen() {
    stopTimer();
    const bonusInfo = calculateFinalBonuses();
    const accuracyPct = bonusInfo.accuracyRatio * 100;
    const accuracyText = Number.isInteger(accuracyPct)
      ? `${accuracyPct}%`
      : `${accuracyPct.toFixed(2)}%`;

    // เวลาที่ใช้เฉลี่ยรวมของทุกข้อที่ทำ (วินาที)
    const totalTimeSpentSec = state.questionHistory.reduce(
      (sum, item) => sum + item.timeSpentSec,
      0
    );
    const avgTimeSec =
      state.questionHistory.length > 0
        ? totalTimeSpentSec / state.questionHistory.length
        : 0;

    const rank = getRankInfo(accuracyPct);
    resultIconEl.textContent = rank.icon;
    resultRankBadgeEl.textContent = rank.badge;

    resultPlayerNameEl.textContent = state.playerName;
    resultFinalScoreEl.textContent = formatNumber(bonusInfo.finalScore);

    // แสดงตารางโบนัสคะแนน
    resultBaseScoreEl.textContent = `${formatNumber(state.totalScore)} คะแนน`;
    resultAccuracyBonusFormulaEl.textContent = `10,000 × ${formatPercent(bonusInfo.accuracyRatio)}`;
    resultAccuracyBonusEl.textContent = `+${formatNumber(bonusInfo.accuracyBonus)} คะแนน`;
    resultSpeedBonusFormulaEl.textContent = `5,000 × เวลาเหลือเฉลี่ย ${formatPercent(bonusInfo.avgCorrectRemainingRatio)}`;
    resultSpeedBonusEl.textContent = `+${formatNumber(bonusInfo.speedBonus)} คะแนน`;
    resultFinalScoreRowEl.textContent = `${formatNumber(bonusInfo.finalScore)} คะแนน`;

    // แสดงสถิติหลัก
    resultCorrectEl.textContent = state.correctTotal;
    resultAnsweredEl.textContent = state.answeredTotal;
    resultAccuracyEl.textContent = accuracyText;
    resultAvgTimeEl.textContent = formatSeconds(avgTimeSec);

    resultExtraSummaryEl.textContent =
      `ตอบพลาด ${state.wrongTotal} ครั้ง • หมดเวลา ${state.timeoutTotal} ครั้ง`;

    renderResultHistory();

    // สร้างข้อมูลสรุปและส่งออกไปยัง Google Sheets อัตโนมัติ (หากผู้สร้างตั้งค่า URL ไว้แล้ว)
    const exportPayload = buildGoogleSheetsPayload(bonusInfo, avgTimeSec);
    state.lastExportPayload = exportPayload;
    sendResultToGoogleSheets(exportPayload);

    soundFX.victory();
    launchConfetti(48);
    showScreen("result");
  }

  // ==================== ระบบเชื่อมต่อและส่งออกข้อมูลไป Google Sheets ====================
  function getGoogleSheetsConfig() {
    const gs = config.googleSheets || {};
    const url = typeof gs.webAppUrl === "string" ? gs.webAppUrl.trim() : "";
    const enabled = gs.enabled !== false && /^https?:\/\//i.test(url);
    const sheetName =
      typeof gs.sheetName === "string" && gs.sheetName.trim()
        ? gs.sheetName.trim()
        : "ผลการเล่น";
    return { enabled, url, sheetName };
  }

  /**
   * สร้างข้อมูลส่งออกตามโครงสร้างที่กำหนด:
   * - เวลาที่เริ่มกดเล่น
   * - ชื่อที่ตั้ง
   * - คะแนนรวมสุทธิ (คะแนนสุดท้าย)
   * - จำนวนข้อที่เล่น
   * - เวลาที่ใช้เฉลี่ยทุกข้อที่เล่น (วินาที)
   * - ความแม่นยำในการตอบถูกของคำถามแต่ละข้อตั้งแต่ชุดคำถามแรกถึงชุดคำถามสุดท้าย
   *   (จำนวนครั้งที่ตอบถูกในข้อนั้นๆ / จำนวนครั้งที่ทำในข้อนั้นๆ; หากยังไม่ได้ทำ = 0%)
   */
  function buildGoogleSheetsPayload(bonusInfo, avgTimeSec) {
    const gsConfig = getGoogleSheetsConfig();

    const questionAccuracies = config.questions.map((q, idx) => {
      const stat = state.questionStats[idx] || { correctCount: 0, attemptCount: 0 };
      const accuracyRatio =
        stat.attemptCount > 0 ? stat.correctCount / stat.attemptCount : 0;
      return {
        index: idx + 1,
        id: q.id !== undefined ? q.id : idx + 1,
        label: `ความแม่นยำข้อที่ ${idx + 1}`,
        correctCount: stat.correctCount,
        attemptCount: stat.attemptCount,
        accuracyRatio: Number(accuracyRatio.toFixed(6)),
        accuracyPercentText: `${(accuracyRatio * 100).toFixed(2)}%`
      };
    });

    return {
      submissionId: generateSubmissionId(),
      sheetName: gsConfig.sheetName,
      startedAt: formatDateTime(state.gameStartedAt),
      playerName: state.playerName,
      finalScore: Math.round(bonusInfo.finalScore),
      answeredTotal: state.answeredTotal,
      avgTimeSec: Number(avgTimeSec.toFixed(2)),
      questionAccuracies
    };
  }

  function setSheetsSyncStatus(mode, icon, message, showRetry = false) {
    if (mode === "hidden") {
      sheetsSyncBoxEl.hidden = true;
      return;
    }
    sheetsSyncBoxEl.hidden = false;
    sheetsSyncBoxEl.className = `sheets-sync-box sync-${mode}`;
    sheetsSyncIconEl.textContent = icon;
    sheetsSyncTextEl.textContent = message;
    sheetsRetryBtn.hidden = !showRetry;
  }

  function getRankMedal(rank) {
    if (rank === 1) return "🥇";
    if (rank === 2) return "🥈";
    if (rank === 3) return "🥉";
    return "🏅";
  }

  function setLeaderboardLoadingState(isEnabled) {
    if (!isEnabled) {
      resultRankCardEl.hidden = true;
      leaderboardSectionEl.hidden = true;
      return;
    }

    resultRankCardEl.hidden = false;
    resultRankCardEl.className = "result-rank-card";
    resultRankMedalEl.textContent = "🏅";
    resultRankValueEl.textContent = "กำลังคำนวณอันดับ...";
    resultRankTotalEl.hidden = true;

    leaderboardSectionEl.hidden = false;
    leaderboardRefreshBtn.disabled = true;
    leaderboardBodyEl.innerHTML =
      '<div class="leaderboard-loading">กำลังโหลดตารางอันดับ 10 อันดับแรกจาก Google Sheets...</div>';
  }

  function renderLeaderboardUI(data) {
    leaderboardRefreshBtn.disabled = false;

    if (!data || !Array.isArray(data.top10)) {
      resultRankCardEl.hidden = false;
      resultRankCardEl.className = "result-rank-card";
      resultRankMedalEl.textContent = "ℹ️";
      resultRankValueEl.textContent = "ยังไม่มีข้อมูลอันดับ";
      resultRankTotalEl.hidden = true;

      leaderboardSectionEl.hidden = false;
      leaderboardBodyEl.innerHTML =
        '<div class="leaderboard-empty">ยังไม่ได้อัปเดตโค้ด Google Apps Script เวอร์ชันล่าสุด (อัปเดตไฟล์ google-apps-script.gs แล้วกด Deploy เวอร์ชันใหม่เพื่อเปิดใช้ตารางอันดับ)</div>';
      return;
    }

    // แสดงการ์ดอันดับของผู้เล่น
    const rankNum = Number(data.rank);
    const totalPlayers = Number(data.totalPlayers) || data.top10.length;

    resultRankCardEl.hidden = false;
    if (rankNum > 0) {
      resultRankCardEl.className =
        rankNum <= 3 ? "result-rank-card rank-top3" : "result-rank-card";
      resultRankMedalEl.textContent = getRankMedal(rankNum);
      resultRankValueEl.textContent = `อันดับที่ ${formatNumber(rankNum)}`;
      resultRankTotalEl.textContent = `จากทั้งหมด ${formatNumber(totalPlayers)} ครั้ง`;
      resultRankTotalEl.hidden = false;
    } else {
      resultRankCardEl.className = "result-rank-card";
      resultRankMedalEl.textContent = "🏅";
      resultRankValueEl.textContent = `บันทึกครบ ${formatNumber(totalPlayers)} ครั้งในระบบ`;
      resultRankTotalEl.hidden = true;
    }

    // แสดงตาราง 10 อันดับแรก
    leaderboardSectionEl.hidden = false;
    if (data.top10.length === 0) {
      leaderboardBodyEl.innerHTML =
        '<div class="leaderboard-empty">ยังไม่มีข้อมูลคะแนนใน Google Sheets</div>';
      return;
    }

    const wrap = document.createElement("div");
    wrap.className = "leaderboard-table-wrap";

    const table = document.createElement("table");
    table.className = "leaderboard-table";

    const thead = document.createElement("thead");
    thead.innerHTML =
      '<tr>' +
      '<th class="col-rank">อันดับ</th>' +
      '<th>ชื่อ</th>' +
      '<th class="col-score">คะแนน</th>' +
      '<th class="col-time">เวลาเฉลี่ย/ข้อ</th>' +
      '</tr>';

    const tbody = document.createElement("tbody");

    data.top10.forEach((entry) => {
      const tr = document.createElement("tr");
      const r = Number(entry.rank) || 0;
      if (r === 1) tr.classList.add("lb-rank-1");
      else if (r === 2) tr.classList.add("lb-rank-2");
      else if (r === 3) tr.classList.add("lb-rank-3");
      if (entry.isCurrent) tr.classList.add("lb-current");

      const tdRank = document.createElement("td");
      tdRank.className = "lb-col-rank";
      tdRank.textContent = r <= 3 && r >= 1 ? `${getRankMedal(r)} ${r}` : String(r);

      const tdName = document.createElement("td");
      tdName.className = "lb-col-name";
      tdName.textContent = entry.playerName || "ไม่ระบุชื่อ";
      if (entry.isCurrent) {
        const youTag = document.createElement("span");
        youTag.className = "lb-you-tag";
        youTag.textContent = "คุณ";
        tdName.appendChild(youTag);
      }

      const tdScore = document.createElement("td");
      tdScore.className = "lb-col-score";
      tdScore.textContent = formatNumber(entry.finalScore || 0);

      const tdTime = document.createElement("td");
      tdTime.className = "lb-col-time";
      tdTime.textContent = `${formatSeconds(entry.avgTimeSec || 0)} วิ`;

      tr.appendChild(tdRank);
      tr.appendChild(tdName);
      tr.appendChild(tdScore);
      tr.appendChild(tdTime);
      tbody.appendChild(tr);
    });

    table.appendChild(thead);
    table.appendChild(tbody);
    wrap.appendChild(table);
    leaderboardBodyEl.innerHTML = "";
    leaderboardBodyEl.appendChild(wrap);
  }

  function renderLeaderboardError(message) {
    leaderboardRefreshBtn.disabled = false;
    resultRankCardEl.hidden = false;
    resultRankCardEl.className = "result-rank-card";
    resultRankMedalEl.textContent = "⚠️";
    resultRankValueEl.textContent = "โหลดอันดับไม่สำเร็จ";
    resultRankTotalEl.hidden = true;

    leaderboardSectionEl.hidden = false;
    leaderboardBodyEl.innerHTML = `<div class="leaderboard-empty">${message}</div>`;
  }

  function buildLeaderboardUrl(baseUrl, sheetName, payload, savedRow) {
    const sep = baseUrl.includes("?") ? "&" : "?";
    const params = new URLSearchParams();
    params.set("action", "leaderboard");
    params.set("sheetName", sheetName);
    if (savedRow > 0) {
      params.set("row", String(savedRow));
    } else if (payload) {
      if (payload.startedAt) params.set("startedAt", payload.startedAt);
      if (payload.playerName) params.set("playerName", payload.playerName);
      if (payload.finalScore !== undefined) params.set("finalScore", String(payload.finalScore));
    }
    params.set("_t", String(Date.now()));
    return `${baseUrl}${sep}${params.toString()}`;
  }

  function fetchJsonp(url, timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      const cbName = `__quizLbCb_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
      const script = document.createElement("script");
      let settled = false;

      const cleanup = () => {
        if (script.parentNode) script.parentNode.removeChild(script);
        try {
          delete window[cbName];
        } catch (_) {
          window[cbName] = undefined;
        }
      };

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("JSONP timeout"));
      }, timeoutMs);

      window[cbName] = (data) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(data);
      };

      script.onerror = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        reject(new Error("JSONP load error"));
      };

      const sep = url.includes("?") ? "&" : "?";
      script.src = `${url}${sep}callback=${cbName}`;
      document.head.appendChild(script);
    });
  }

  async function fetchLeaderboardFromGoogleSheets(payload, savedRow = 0) {
    const gsConfig = getGoogleSheetsConfig();
    if (!gsConfig.enabled) {
      setLeaderboardLoadingState(false);
      return;
    }

    state.isLoadingLeaderboard = true;
    leaderboardRefreshBtn.disabled = true;

    const url = buildLeaderboardUrl(gsConfig.url, gsConfig.sheetName, payload, savedRow);

    try {
      const resp = await fetch(url, { method: "GET", redirect: "follow" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (data && data.status === "error") {
        throw new Error(data.message || "Apps Script error");
      }
      renderLeaderboardUI(data);
    } catch (err) {
      // Fallback เป็น JSONP กรณีเปิดไฟล์จากเครื่อง (file://) หรือเบราว์เซอร์จำกัด CORS
      try {
        const jsonpData = await fetchJsonp(url);
        if (jsonpData && jsonpData.status === "error") {
          throw new Error(jsonpData.message || "Apps Script error");
        }
        renderLeaderboardUI(jsonpData);
      } catch (jsonpErr) {
        renderLeaderboardError("ไม่สามารถโหลดตารางอันดับได้ ตรวจสอบอินเทอร์เน็ตแล้วกดปุ่มรีเฟรชอีกครั้ง");
      }
    } finally {
      state.isLoadingLeaderboard = false;
      leaderboardRefreshBtn.disabled = false;
    }
  }

  async function sendResultToGoogleSheets(payload) {
    const gsConfig = getGoogleSheetsConfig();
    if (!gsConfig.enabled) {
      setSheetsSyncStatus("hidden", "", "", false);
      setLeaderboardLoadingState(false);
      return;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setSheetsSyncStatus(
        "error",
        "⚠️",
        "ยังไม่ได้เชื่อมต่ออินเทอร์เน็ต กดส่งอีกครั้งเมื่อออนไลน์",
        true
      );
      renderLeaderboardError("ยังไม่ได้เชื่อมต่ออินเทอร์เน็ต จึงยังไม่สามารถดึงอันดับได้");
      return;
    }

    state.isSendingSheets = true;
    setSheetsSyncStatus("sending", "☁️", "กำลังบันทึกผลการเล่นลง Google Sheets...", false);
    setLeaderboardLoadingState(true);

    const bodyText = JSON.stringify(payload);

    try {
      // ใช้ text/plain เพื่อหลีกเลี่ยง CORS Preflight (OPTIONS) ที่ Apps Script ไม่รองรับ
      const response = await fetch(gsConfig.url, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8"
        },
        body: bodyText,
        redirect: "follow"
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const result = await response.json().catch(() => ({ status: "ok" }));
      if (result && result.status === "error") {
        throw new Error(result.message || "Apps Script error");
      }

      if (result && result.row) {
        state.lastSavedRow = Number(result.row) || 0;
      }

      setSheetsSyncStatus("success", "✅", "บันทึกผลการเล่นลง Google Sheets เรียบร้อยแล้ว!", false);

      if (result && Array.isArray(result.top10)) {
        renderLeaderboardUI(result);
      } else {
        await fetchLeaderboardFromGoogleSheets(payload, state.lastSavedRow);
      }
    } catch (err) {
      // กรณีเปิดจาก file:// หรือเบราว์เซอร์จำกัดการอ่านผลตอบกลับข้ามโดเมน ลองส่งซ้ำแบบ no-cors
      // (ใช้ submissionId เดิมเพื่อป้องกันแถวซ้ำบน Google Sheets)
      try {
        await fetch(gsConfig.url, {
          method: "POST",
          mode: "no-cors",
          headers: {
            "Content-Type": "text/plain;charset=utf-8"
          },
          body: bodyText
        });
        setSheetsSyncStatus("success", "✅", "ส่งข้อมูลผลการเล่นไปยัง Google Sheets เรียบร้อยแล้ว!", false);
        // รอให้ Apps Script เขียนลงชีตสักครู่แล้วดึงอันดับ + ตาราง Top 10
        await new Promise((r) => setTimeout(r, 1400));
        await fetchLeaderboardFromGoogleSheets(payload, state.lastSavedRow);
      } catch (fallbackErr) {
        setSheetsSyncStatus(
          "error",
          "⚠️",
          "ส่งข้อมูลไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตหรือ URL แล้วกดลองใหม่",
          true
        );
        renderLeaderboardError("ยังโหลดตารางอันดับไม่ได้ กดส่งข้อมูลอีกครั้งเมื่อพร้อม");
      }
    } finally {
      state.isSendingSheets = false;
    }
  }

  function resetToStartScreen() {
    stopTimer();
    playerNameInput.value = "";
    nameErrorEl.hidden = true;
    showScreen("start");
    playerNameInput.focus();
  }

  // ==================== Modal ขยายรูปภาพ ====================
  function openImageModal(src) {
    modalImageEl.src = src;
    imageModalEl.hidden = false;
  }

  function closeImageModal() {
    imageModalEl.hidden = true;
    modalImageEl.src = "";
  }

  initApp();
})();
