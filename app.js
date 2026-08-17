(() => {
  "use strict";

  const GROUPS = {
    teen: {
      label: "10대",
      matches: (age) => age === "10대",
    },
    young: {
      label: "20–30대",
      matches: (age) => age === "20대" || age === "30대",
    },
    middle: {
      label: "40대 이상",
      matches: (age) => ["40대", "50대", "60대", "70대"].includes(age),
    },
  };

  // problems.json을 열 수 없는 file:// 환경에서도 UI를 확인할 수 있는 예비 데이터입니다.
  const FALLBACK_PROBLEMS = [
    {
      id: "10대-샘플",
      ageGroup: "10대",
      situation: "거울을 볼 때마다 제 넓은 어깨랑 여드름만 보여요. 애들이 장난으로라도 외모 얘기를 꺼내면 가슴이 철렁해요…",
      emotions: ["자괴감", "열등감", "부끄러움", "우울함"],
      needs: [
        "있는 그대로의 내 모습을 사랑하고 싶은 마음",
        "외모가 아닌 나의 내면을 봐주길 바라는 마음",
        "타인의 시선에서 벗어나 자유롭고 싶은 마음",
        "나의 고민을 따뜻하게 공감받고 싶은 마음",
      ],
    },
    {
      id: "20대-샘플",
      ageGroup: "20대",
      situation: "이번에도 불합격 메일이 왔네요. 부모님은 자꾸 밥 먹으라고 부르시는데 도저히 못 나가겠어요. 제가 쓸모없는 사람처럼 느껴져요.",
      emotions: ["우울함", "자괴감", "불안함", "무기력함"],
      needs: [
        "존재 가치를 확인하고 싶은 마음",
        "충분한 휴식을 취하고 싶은 마음",
        "부모님께 지지받고 싶은 마음",
        "따뜻한 위로를 얻고 싶은 마음",
      ],
    },
    {
      id: "40대-샘플",
      ageGroup: "40대",
      situation: "일과 가족을 모두 잘 챙기고 싶은데 어느 쪽에서도 충분하지 못한 것 같아요. 다들 저만 바라보는 것 같아 숨이 막혀요.",
      emotions: ["부담감", "죄책감", "막막함", "피로감"],
      needs: [
        "온전히 쉬며 회복하고 싶은 마음",
        "노력을 인정받고 싶은 마음",
        "가족과 책임을 나누고 싶은 마음",
        "내 어려움도 이해받고 싶은 마음",
      ],
    },
  ];

  const state = {
    problems: [],
    filteredProblems: [],
    deck: [],
    deckIndex: 0,
    currentGroup: null,
    currentProblem: null,
    selectedEmotion: null,
    selectedNeed: null,
    round: 0,
    completedThisSession: 0,
    isRoundComplete: false,
    usingFallback: false,
    responseTimer: null,
    toastTimer: null,
    badgeTimer: null,
  };

  const els = {};

  document.addEventListener("DOMContentLoaded", init);

  async function init() {
    cacheElements();
    bindEvents();
    setupIframeResize();
    setAgeButtonsDisabled(true);
    await loadProblems();
    updateAgeCounts();
    setAgeButtonsDisabled(false);
  }

  function cacheElements() {
    const ids = [
      "startScreen", "trainingScreen", "endScreen", "brandButton", "dataStatus",
      "groupChip", "groupChipLabel", "roundNumber", "poolCount", "problemId",
      "situationText", "emotionChoices", "emotionResponse", "emotionSentence",
      "emotionConfirmWrap", "emotionConfirm", "needSection", "needChoices",
      "needResponse", "needSentence", "needConfirmWrap", "needConfirm",
      "turnComplete", "connectionSummary", "nextButton", "homeButton", "endButton",
      "sessionTotal", "continueButton", "restartButton", "toast", "toastMessage",
      "badgeCelebration", "trainingTitle", "emotionHeading", "needHeading", "endTitle",
    ];

    ids.forEach((id) => {
      els[id] = document.getElementById(id);
    });

    els.ageButtons = [...document.querySelectorAll(".age-card")];
    els.screens = [els.startScreen, els.trainingScreen, els.endScreen];
    els.progressItems = [...document.querySelectorAll(".progress-item")];
    els.progressLines = [...document.querySelectorAll(".progress-line")];
  }

  function bindEvents() {
    els.ageButtons.forEach((button) => {
      button.addEventListener("click", () => startGroup(button.dataset.group));
    });

    els.brandButton.addEventListener("click", requestReturnToStart);
    els.groupChip.addEventListener("click", requestReturnToStart);
    els.emotionConfirm.addEventListener("click", confirmEmotionReading);
    els.needConfirm.addEventListener("click", confirmNeedReading);
    els.nextButton.addEventListener("click", loadNextProblem);
    els.homeButton.addEventListener("click", returnToStart);
    els.endButton.addEventListener("click", finishSession);
    els.continueButton.addEventListener("click", loadNextProblem);
    els.restartButton.addEventListener("click", returnToStart);
  }

  async function loadProblems() {
    try {
      const response = await fetch("data/problems.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`데이터 요청 실패: ${response.status}`);
      const raw = await response.json();
      if (!Array.isArray(raw)) throw new Error("JSON 최상위 값이 배열이 아닙니다.");

      const normalized = raw.map(normalizeProblem).filter(isValidProblem);
      if (!normalized.length) throw new Error("사용 가능한 문제가 없습니다.");

      state.problems = normalized;
      els.dataStatus.classList.add("is-ready");
      els.dataStatus.innerHTML = `<span class="mini-loader" aria-hidden="true"></span> 총 <strong>${formatNumber(normalized.length)}</strong>개의 연습 상황을 준비했어요`;
    } catch (error) {
      console.warn("전체 문제 데이터를 불러오지 못해 예비 데이터를 사용합니다.", error);
      state.problems = FALLBACK_PROBLEMS.map(normalizeProblem);
      state.usingFallback = true;
      els.dataStatus.classList.add("is-ready");
      els.dataStatus.innerHTML = `<span class="mini-loader" aria-hidden="true"></span> 미리보기용 예시 3개로 시작할 수 있어요`;
    }
  }

  function normalizeProblem(item, index = 0) {
    return {
      id: String(item?.id ?? `문제-${index + 1}`),
      ageGroup: String(item?.ageGroup ?? item?.age_group ?? ""),
      situation: String(item?.situation ?? "").trim(),
      emotions: Array.isArray(item?.emotions)
        ? item.emotions.map((value) => String(value).trim()).filter(Boolean)
        : [],
      needs: Array.isArray(item?.needs)
        ? item.needs.map((value) => String(value).trim()).filter(Boolean)
        : [],
    };
  }

  function isValidProblem(problem) {
    return Boolean(
      problem.ageGroup &&
      problem.situation &&
      problem.emotions.length &&
      problem.needs.length
    );
  }

  function updateAgeCounts() {
    Object.entries(GROUPS).forEach(([key, group]) => {
      const count = state.problems.filter((problem) => group.matches(problem.ageGroup)).length;
      const countNode = document.querySelector(`[data-count-for="${key}"]`);
      if (countNode) countNode.textContent = formatNumber(count);

      const button = document.querySelector(`[data-group="${key}"]`);
      if (button && count === 0) {
        button.disabled = true;
        button.setAttribute("aria-label", `${group.label} 문제 없음`);
      }
    });
  }

  function setAgeButtonsDisabled(disabled) {
    els.ageButtons.forEach((button) => {
      button.disabled = disabled;
    });
  }

  function startGroup(groupKey) {
    const group = GROUPS[groupKey];
    if (!group) return;

    const filtered = state.problems.filter((problem) => group.matches(problem.ageGroup));
    if (!filtered.length) {
      showToast("이 연령대의 문제를 찾지 못했어요.", "!");
      return;
    }

    state.currentGroup = groupKey;
    state.filteredProblems = filtered;
    state.deck = shuffle([...filtered]);
    state.deckIndex = 0;
    state.round = 0;
    els.groupChipLabel.textContent = group.label;
    els.poolCount.textContent = formatNumber(filtered.length);

    showScreen(els.trainingScreen);
    loadNextProblem();
  }

  function loadNextProblem() {
    if (!state.currentGroup || !state.filteredProblems.length) {
      returnToStart();
      return;
    }

    clearRoundTimers();

    if (state.deckIndex >= state.deck.length) {
      const previousId = state.currentProblem?.id;
      state.deck = shuffle([...state.filteredProblems]);
      state.deckIndex = 0;

      // 한 바퀴를 돈 직후 같은 문제가 연속 노출되지 않도록 합니다.
      if (state.deck.length > 1 && state.deck[0].id === previousId) {
        [state.deck[0], state.deck[1]] = [state.deck[1], state.deck[0]];
      }
    }

    state.currentProblem = state.deck[state.deckIndex++];
    state.selectedEmotion = null;
    state.selectedNeed = null;
    state.isRoundComplete = false;
    state.round += 1;

    resetRoundUI();
    renderCurrentProblem();
    updateProgress("situation");
    showScreen(els.trainingScreen);

    requestAnimationFrame(() => {
      const card = document.querySelector(".situation-card");
      card?.setAttribute("tabindex", "-1");
      card?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    });
  }

  function resetRoundUI() {
    els.roundNumber.textContent = String(state.round);
    els.emotionResponse.hidden = true;
    els.emotionConfirmWrap.hidden = true;
    els.emotionConfirm.classList.remove("is-visible", "is-complete");
    els.emotionConfirm.disabled = false;
    els.emotionConfirm.querySelector("span").textContent = "따라 읽었습니다";

    els.needSection.hidden = true;
    els.needResponse.hidden = true;
    els.needConfirmWrap.hidden = true;
    els.needConfirm.classList.remove("is-visible", "is-complete");
    els.needConfirm.disabled = false;
    els.needConfirm.querySelector("span").textContent = "마음까지 연결 완료";

    els.turnComplete.hidden = true;
    els.connectionSummary.replaceChildren();
    hideBadge();
  }

  function renderCurrentProblem() {
    const problem = state.currentProblem;
    els.problemId.textContent = problem.id;
    els.situationText.textContent = problem.situation;
    renderChoices(els.emotionChoices, problem.emotions, chooseEmotion);
    renderChoices(els.needChoices, problem.needs, chooseNeed);
  }

  function renderChoices(container, choices, onChoose) {
    container.replaceChildren();

    choices.forEach((choice, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "choice-button";
      button.textContent = choice;
      button.dataset.value = choice;
      button.setAttribute("aria-pressed", "false");
      button.style.setProperty("--choice-index", index);
      button.addEventListener("click", () => onChoose(choice, button));
      container.append(button);
    });
  }

  function chooseEmotion(emotion, selectedButton) {
    if (els.emotionConfirm.disabled || state.isRoundComplete) return;

    window.clearTimeout(state.responseTimer);
    state.selectedEmotion = emotion;
    state.selectedNeed = null;

    setSelectedChoice(els.emotionChoices, selectedButton);
    els.emotionSentence.innerHTML = randomItem(emotionTemplates())(emotion);
    els.emotionResponse.hidden = false;
    els.emotionConfirmWrap.hidden = false;
    els.emotionConfirm.classList.remove("is-visible");
    updateProgress("emotion");

    state.responseTimer = window.setTimeout(() => {
      els.emotionConfirm.classList.add("is-visible");
    }, 1500);
  }

  function confirmEmotionReading() {
    if (!state.selectedEmotion || !els.emotionConfirm.classList.contains("is-visible")) return;

    window.clearTimeout(state.responseTimer);
    disableChoices(els.emotionChoices);
    els.emotionConfirm.disabled = true;
    els.emotionConfirm.classList.add("is-complete");
    els.emotionConfirm.querySelector("span").textContent = "감정과 연결했어요";
    showToast("공감의 첫 단추를 끼우셨네요! 👏", "✓");

    els.needSection.hidden = false;
    updateProgress("need");

    window.setTimeout(() => {
      els.needSection.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
      focusHeading(els.needHeading);
    }, 180);
  }

  function chooseNeed(need, selectedButton) {
    if (els.needConfirm.disabled || state.isRoundComplete) return;

    window.clearTimeout(state.responseTimer);
    state.selectedNeed = need;
    setSelectedChoice(els.needChoices, selectedButton);
    els.needSentence.innerHTML = randomItem(needTemplates())(need, state.selectedEmotion);
    els.needResponse.hidden = false;
    els.needConfirmWrap.hidden = false;
    els.needConfirm.classList.remove("is-visible");

    state.responseTimer = window.setTimeout(() => {
      els.needConfirm.classList.add("is-visible");
    }, 2000);
  }

  function confirmNeedReading() {
    if (!state.selectedNeed || !els.needConfirm.classList.contains("is-visible")) return;

    window.clearTimeout(state.responseTimer);
    state.isRoundComplete = true;
    state.completedThisSession += 1;
    saveLifetimeCompletion();

    disableChoices(els.needChoices);
    els.needConfirm.disabled = true;
    els.needConfirm.classList.add("is-complete");
    els.needConfirm.querySelector("span").textContent = "마음까지 연결했어요";
    updateProgress("complete");
    renderConnectionSummary();
    els.turnComplete.hidden = false;
    showBadge();

    window.setTimeout(() => {
      els.turnComplete.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start",
      });
      focusHeading(document.getElementById("completeHeading"));
    }, prefersReducedMotion() ? 50 : 2100);
  }

  function setSelectedChoice(container, selectedButton) {
    [...container.querySelectorAll(".choice-button")].forEach((button) => {
      const selected = button === selectedButton;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
  }

  function disableChoices(container) {
    [...container.querySelectorAll(".choice-button")].forEach((button) => {
      button.disabled = true;
    });
  }

  function updateProgress(stage) {
    els.progressItems.forEach((item) => {
      item.classList.remove("is-active", "is-complete");
      item.removeAttribute("aria-current");
    });
    els.progressLines.forEach((line) => line.classList.remove("is-complete"));

    const setActive = (index) => {
      els.progressItems[index].classList.add("is-active");
      els.progressItems[index].setAttribute("aria-current", "step");
    };
    const setComplete = (index) => els.progressItems[index].classList.add("is-complete");

    if (stage === "situation") {
      setActive(0);
    } else if (stage === "emotion") {
      setComplete(0);
      els.progressLines[0].classList.add("is-complete");
      setActive(1);
    } else if (stage === "need") {
      setComplete(0);
      setComplete(1);
      els.progressLines[0].classList.add("is-complete");
      els.progressLines[1].classList.add("is-complete");
      setActive(2);
    } else if (stage === "complete") {
      els.progressItems.forEach((_, index) => setComplete(index));
      els.progressLines.forEach((line) => line.classList.add("is-complete"));
    }
  }

  function renderConnectionSummary() {
    const emotionChip = document.createElement("span");
    emotionChip.className = "summary-chip";
    emotionChip.textContent = `감정 · ${state.selectedEmotion}`;

    const arrow = document.createElement("span");
    arrow.className = "summary-arrow";
    arrow.textContent = "→";
    arrow.setAttribute("aria-hidden", "true");

    const needChip = document.createElement("span");
    needChip.className = "summary-chip";
    needChip.textContent = `마음 · ${state.selectedNeed}`;

    els.connectionSummary.replaceChildren(emotionChip, arrow, needChip);
  }

  function finishSession() {
    clearRoundTimers();
    els.sessionTotal.textContent = String(state.completedThisSession);
    showScreen(els.endScreen);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    focusHeading(els.endTitle);
  }

  function requestReturnToStart() {
    const trainingVisible = !els.trainingScreen.hidden;
    if (trainingVisible && !state.isRoundComplete) {
      const shouldLeave = window.confirm("진행 중인 연습을 멈추고 연령대 선택으로 돌아갈까요?");
      if (!shouldLeave) return;
    }
    returnToStart();
  }

  function returnToStart() {
    clearRoundTimers();
    hideBadge();
    state.currentGroup = null;
    state.filteredProblems = [];
    state.deck = [];
    state.deckIndex = 0;
    state.currentProblem = null;
    state.round = 0;
    state.isRoundComplete = false;
    showScreen(els.startScreen);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    focusHeading(document.getElementById("startTitle"));
  }

  function showScreen(screenToShow) {
    els.screens.forEach((screen) => {
      const isTarget = screen === screenToShow;
      screen.hidden = !isTarget;
      screen.classList.toggle("is-active", isTarget);
    });
  }

  function showToast(message, icon = "✓") {
    window.clearTimeout(state.toastTimer);
    els.toastMessage.textContent = message;
    const iconNode = els.toast.querySelector(".toast-icon");
    if (iconNode) iconNode.textContent = icon;
    els.toast.classList.add("is-visible");

    state.toastTimer = window.setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 2200);
  }

  function showBadge() {
    window.clearTimeout(state.badgeTimer);
    els.badgeCelebration.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => els.badgeCelebration.classList.add("is-visible"));

    state.badgeTimer = window.setTimeout(hideBadge, prefersReducedMotion() ? 900 : 1900);
  }

  function hideBadge() {
    window.clearTimeout(state.badgeTimer);
    els.badgeCelebration.classList.remove("is-visible");
    window.setTimeout(() => {
      if (!els.badgeCelebration.classList.contains("is-visible")) {
        els.badgeCelebration.setAttribute("aria-hidden", "true");
      }
    }, 320);
  }

  function clearRoundTimers() {
    window.clearTimeout(state.responseTimer);
    window.clearTimeout(state.badgeTimer);
    state.responseTimer = null;
    state.badgeTimer = null;
  }

  function focusHeading(heading) {
    if (!heading) return;
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }

  function setupIframeResize() {
    if (window.parent === window) return;

    let resizeFrame = null;
    const notifyParent = () => {
      window.cancelAnimationFrame(resizeFrame);
      resizeFrame = window.requestAnimationFrame(() => {
        const height = Math.ceil(document.documentElement.scrollHeight);
        window.parent.postMessage({ type: "empathy-training:resize", height }, "*");
      });
    };

    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(notifyParent);
      observer.observe(document.body);
    }

    window.addEventListener("load", notifyParent, { once: true });
    window.addEventListener("resize", notifyParent);
    notifyParent();
  }

  function saveLifetimeCompletion() {
    try {
      const current = Number.parseInt(localStorage.getItem("empathy-training-completed") || "0", 10);
      localStorage.setItem("empathy-training-completed", String((Number.isFinite(current) ? current : 0) + 1));
    } catch (_) {
      // 개인정보 보호 모드 등 localStorage가 비활성화된 환경에서도 훈련은 정상 진행됩니다.
    }
  }

  function emotionTemplates() {
    return [
      (emotion) => `아~ 그러셨군요. 말씀을 들어보니 정말 ${highlight(emotion)}${josa(emotion, "이", "가")} 드셨겠어요.`,
      (emotion) => `음... 이야기를 듣고 보니 그 상황에서 ${highlight(emotion)}${josa(emotion, "을", "를")} 느끼신 건 너무나 당연한 것 같아요.`,
      (emotion) => `정말 힘드셨겠어요. 마음속에 ${highlight(emotion)}${josa(emotion, "이", "가")} 크게 자리 잡으셔서 힘드셨던 거군요.`,
      (emotion) => `그랬었군요. 당시 상황을 떠올려보니 얼마나 ${highlight(emotion)}${josa(emotion, "을", "를")} 느끼셨을지 짐작이 가요.`,
      (emotion) => `아... 그런 일이 있으셨다니, 듣는 저도 마음 한구석에 ${highlight(emotion)}${josa(emotion, "이", "가")} 느껴지는 것 같아요.`,
    ];
  }

  function needTemplates() {
    return [
      (need, emotion) => `아~ 그렇군요. ${highlight(need)}${josa(need, "이", "가")} 있었는데 그렇지 못해서 정말 ${highlight(emotion)}${josa(emotion, "이", "가")} 드셨겠어요.`,
      (need, emotion) => `음... ${highlight(need)}${josa(need, "을", "를")} 중요하게 생각하셨기 때문에 더 ${highlight(emotion)}${josa(emotion, "을", "를")} 느끼셨나 보네요.`,
      (need, emotion) => `사실 마음 한편에 ${highlight(need)}${josa(need, "이", "가")} 간절하셨던 거잖아요. 그게 채워지지 않아 ${highlight(emotion)}${josa(emotion, "이", "가")} 드셨던 거예요.`,
      (need, emotion) => `${highlight(need)}${josa(need, "을", "를")} 바라고 계셨던 본인의 소중한 마음을 알아주지 못해서, 그렇게 ${highlight(emotion)}${josa(emotion, "이", "가")} 드셨던 거군요.`,
      (need, emotion) => `이야기를 나누다 보니, 결국 ${highlight(need)}에 대한 갈망이 ${highlight(emotion)}${josa(emotion, "이라는", "라는")} 마음으로 표현되었던 것 같아요.`,
    ];
  }

  function highlight(value) {
    return `<span class="highlight">${escapeHTML(value)}</span>`;
  }

  // 마지막 한글 음절의 받침 유무에 따라 자연스러운 조사를 선택합니다.
  function josa(word, withBatchim, withoutBatchim) {
    const chars = [...String(word)].reverse();
    const lastHangul = chars.find((char) => {
      const code = char.charCodeAt(0);
      return code >= 0xac00 && code <= 0xd7a3;
    });

    if (!lastHangul) return withoutBatchim;
    const hasBatchim = (lastHangul.charCodeAt(0) - 0xac00) % 28 !== 0;
    return hasBatchim ? withBatchim : withoutBatchim;
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>'"]/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;",
    })[character]);
  }

  function randomItem(items) {
    return items[Math.floor(Math.random() * items.length)];
  }

  function shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const randomIndex = Math.floor(Math.random() * (index + 1));
      [items[index], items[randomIndex]] = [items[randomIndex], items[index]];
    }
    return items;
  }

  function formatNumber(value) {
    return new Intl.NumberFormat("ko-KR").format(value);
  }

  function prefersReducedMotion() {
    return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  }
})();
