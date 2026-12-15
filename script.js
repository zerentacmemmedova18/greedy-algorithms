(function (root) {
  "use strict";

  function parseCustomCoins(raw) {
    const trimmed = String(raw || "").trim();
    if (!trimmed) {
      return { coins: [], error: "Enter at least one positive coin value (e.g. 1, 3, 4)." };
    }
    const parts = trimmed.split(/[\s,]+/).filter(Boolean);
    const parsed = [];
    for (const part of parts) {
      if (!/^\d+$/.test(part)) {
        return {
          coins: [],
          error: `"${part}" is not a valid whole number. Use positive integers separated by commas.`,
        };
      }
      const n = Number(part);
      if (!Number.isSafeInteger(n) || n <= 0 || n > 500) {
        return { coins: [], error: `Coin values must be between 1 and 500 (received ${part}).` };
      }
      if (!parsed.includes(n)) parsed.push(n);
    }
    if (parsed.length > 8) {
      return { coins: [], error: "Please enter at most 8 distinct denominations." };
    }
    parsed.sort((a, b) => a - b);
    return { coins: parsed, error: null };
  }

  function solveGreedyCoinChange(denominations, amount) {
    const desc = [...new Set(denominations)].filter((c) => c > 0).sort((a, b) => b - a);
    let rem = Math.max(0, Math.floor(amount));
    const coinsUsed = [];
    const steps = [];

    if (rem === 0) {
      steps.push({
        stepIndex: 1,
        coin: desc[0] || 0,
        count: 0,
        action: "skip",
        remAfter: 0,
        note: "Target amount is 0, so no coins are needed.",
      });
      return { coinsUsed, totalCoins: 0, reachable: true, remaining: 0, steps };
    }

    let stepIndex = 1;
    for (const coin of desc) {
      if (coin <= rem) {
        const count = Math.floor(rem / coin);
        const before = rem;
        for (let i = 0; i < count; i++) coinsUsed.push(coin);
        rem -= count * coin;
        steps.push({
          stepIndex: stepIndex++,
          coin,
          count,
          action: "pick",
          remAfter: rem,
          note: `Take ${count} × ${coin} (largest coin <= ${before}). Remaining becomes ${rem}.`,
        });
      } else {
        steps.push({
          stepIndex: stepIndex++,
          coin,
          count: 0,
          action: "skip",
          remAfter: rem,
          note: `Skip ${coin} because ${coin} > remaining ${rem}.`,
        });
      }
    }

    return {
      coinsUsed,
      totalCoins: coinsUsed.length,
      reachable: rem === 0,
      remaining: rem,
      steps,
    };
  }

  function solveOptimalCoinChange(denominations, amount) {
    const asc = [...new Set(denominations)].filter((c) => c > 0).sort((a, b) => a - b);
    const target = Math.max(0, Math.floor(amount));
    if (target === 0) {
      return { coinsUsed: [], totalCoins: 0, reachable: true, dp: [0] };
    }

    const INF = target + 1;
    const dp = new Array(target + 1).fill(INF);
    const parent = new Array(target + 1).fill(-1);
    dp[0] = 0;

    for (let x = 1; x <= target; x++) {
      for (const coin of asc) {
        if (coin <= x && dp[x - coin] + 1 < dp[x]) {
          dp[x] = dp[x - coin] + 1;
          parent[x] = coin;
        }
      }
    }

    if (dp[target] === INF) {
      return { coinsUsed: [], totalCoins: 0, reachable: false, dp };
    }

    const coinsUsed = [];
    let cur = target;
    while (cur > 0) {
      coinsUsed.push(parent[cur]);
      cur -= parent[cur];
    }
    coinsUsed.sort((a, b) => b - a);
    return { coinsUsed, totalCoins: coinsUsed.length, reachable: true, dp };
  }

  function compareCoinChange(denominations, amount) {
    const clean = [...new Set(denominations)].filter((c) => c > 0).sort((a, b) => a - b);
    const greedy = solveGreedyCoinChange(clean, amount);
    const optimal = solveOptimalCoinChange(clean, amount);

    if (!optimal.reachable) {
      return {
        greedy,
        optimal,
        isGreedyOptimal: false,
        extraCoinsUsed: 0,
        status: "stuck",
        verdictTitle: "Amount cannot be formed exactly",
        verdictDetail: `No combination of [${clean.join(", ")}] sums to ${amount}. Add a 1-unit coin to reach every amount.`,
      };
    }

    if (!greedy.reachable) {
      return {
        greedy,
        optimal,
        isGreedyOptimal: false,
        extraCoinsUsed: 0,
        status: "stuck",
        verdictTitle: "Greedy got stuck before reaching target",
        verdictDetail: `Greedy committed to larger coins early and got stuck with ${greedy.remaining} left over, while Optimal found an exact ${optimal.totalCoins}-coin solution.`,
      };
    }

    const extra = greedy.totalCoins - optimal.totalCoins;
    if (extra === 0) {
      return {
        greedy,
        optimal,
        isGreedyOptimal: true,
        extraCoinsUsed: 0,
        status: "optimal",
        verdictTitle: "Greedy matches the optimal answer",
        verdictDetail: `Both Greedy and Dynamic Programming use ${optimal.totalCoins} coin${optimal.totalCoins === 1 ? "" : "s"} for amount ${amount}.`,
      };
    }

    return {
      greedy,
      optimal,
      isGreedyOptimal: false,
      extraCoinsUsed: extra,
      status: "suboptimal",
      verdictTitle: `Greedy fails optimality (+${extra} extra coin${extra === 1 ? "" : "s"})`,
      verdictDetail: `Greedy locked into ${greedy.coinsUsed.join(" + ")} (${greedy.totalCoins} coins), missing the optimal combination ${optimal.coinsUsed.join(" + ")} (${optimal.totalCoins} coins).`,
    };
  }

  function generateActivitySelectionSteps(activities) {
    const sorted = [...activities].sort((a, b) => a.end - b.end || a.start - b.start);
    const steps = [];
    const selected = [];
    let lastEnd = -Infinity;

    sorted.forEach((act, idx) => {
      if (act.start >= lastEnd) {
        selected.push(act);
        const prevTxt = lastEnd === -Infinity ? "none (first event)" : `${lastEnd}:00`;
        steps.push({
          step: idx + 1,
          act,
          decision: "select",
          reason:
            lastEnd === -Infinity
              ? `Earliest finishing event overall (ends ${act.end}:00). Always safe to pick first.`
              : `Starts at ${act.start}:00 >= previous finish ${prevTxt}. No overlap — select it!`,
          selectedIds: selected.map((a) => a.id),
        });
        lastEnd = act.end;
      } else {
        steps.push({
          step: idx + 1,
          act,
          decision: "reject",
          reason: `Starts at ${act.start}:00 < current finish ${lastEnd}:00. Overlaps with schedule — skip.`,
          selectedIds: selected.map((a) => a.id),
        });
      }
    });

    return { sortedActivities: sorted, steps, selectedActivities: selected };
  }

  const exportedApi = {
    parseCustomCoins,
    solveGreedyCoinChange,
    solveOptimalCoinChange,
    compareCoinChange,
    generateActivitySelectionSteps,
  };

  root.GreedyApp = exportedApi;

  // Export for CommonJS / Node environments
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportedApi;
  }

  // Stop here if running outside a browser DOM
  if (typeof document === "undefined") return;

  const SLIDE_ORDER = [
    { id: "overview", label: "00 Overview" },
    { id: "problem", label: "01 Problem" },
    { id: "how-it-works", label: "02 How It Works" },
    { id: "example", label: "03 Example" },
    { id: "interactive", label: "04 Coin Demo" },
    { id: "code", label: "05 Code" },
    { id: "complexity", label: "06 Complexity" },
    { id: "comparison", label: "07 Comparison" },
    { id: "quiz", label: "08 Quiz" },
  ];

  let isSlideMode = false;
  let slideIdx = 0;

  const slideToggleBtn = document.getElementById("slide-mode-btn");
  const startWalkthroughBtn = document.getElementById("start-walkthrough-btn");
  const slideBar = document.getElementById("slide-bar");
  const slideTabsEl = document.getElementById("slide-tabs");
  const prevSlideBtn = document.getElementById("prev-slide-btn");
  const nextSlideBtn = document.getElementById("next-slide-btn");
  const slideCounterEl = document.getElementById("slide-counter");

  function renderSlideState() {
    document.body.classList.toggle("slide-mode", isSlideMode);
    slideBar.classList.toggle("visible", isSlideMode);
    slideToggleBtn.textContent = isSlideMode ? "Scroll View" : "Slide Mode";

    const current = SLIDE_ORDER[slideIdx];
    document.querySelectorAll("[data-slide-id]").forEach((el) => {
      el.classList.toggle("active-slide", el.getAttribute("data-slide-id") === current.id);
    });

    slideTabsEl.innerHTML = "";
    SLIDE_ORDER.forEach((s, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "slide-tab" + (i === slideIdx ? " active" : "");
      btn.textContent = s.label;
      btn.addEventListener("click", () => {
        slideIdx = i;
        renderSlideState();
      });
      slideTabsEl.appendChild(btn);
    });

    slideCounterEl.textContent = `${slideIdx + 1} / ${SLIDE_ORDER.length}`;
    prevSlideBtn.disabled = slideIdx === 0;
    nextSlideBtn.disabled = slideIdx === SLIDE_ORDER.length - 1;
  }

  function jumpToSection(id) {
    const idx = SLIDE_ORDER.findIndex((s) => s.id === id);
    if (isSlideMode && idx >= 0) {
      slideIdx = idx;
      renderSlideState();
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  slideToggleBtn.addEventListener("click", () => {
    isSlideMode = !isSlideMode;
    renderSlideState();
    window.scrollTo({ top: 0, behavior: "instant" });
  });

  startWalkthroughBtn.addEventListener("click", () => {
    isSlideMode = true;
    slideIdx = 1;
    renderSlideState();
    window.scrollTo({ top: 0, behavior: "instant" });
  });

  prevSlideBtn.addEventListener("click", () => {
    if (slideIdx > 0) {
      slideIdx--;
      renderSlideState();
    }
  });

  nextSlideBtn.addEventListener("click", () => {
    if (slideIdx < SLIDE_ORDER.length - 1) {
      slideIdx++;
      renderSlideState();
    }
  });

  document.querySelectorAll("[data-jump]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      jumpToSection(el.getAttribute("data-jump"));
    });
  });

  document.addEventListener("keydown", (e) => {
    if (!isSlideMode) return;
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.key === "ArrowRight" && slideIdx < SLIDE_ORDER.length - 1) {
      slideIdx++;
      renderSlideState();
    } else if (e.key === "ArrowLeft" && slideIdx > 0) {
      slideIdx--;
      renderSlideState();
    }
  });

  /* Part 3: Activity Selection Stepper */
  const ACTIVITIES = [
    { id: "A", name: "Algorithms Lab", start: 9, end: 11 },
    { id: "B", name: "Calculus Review", start: 10, end: 12 },
    { id: "C", name: "Coffee Break", start: 11, end: 12 },
    { id: "D", name: "Python Workshop", start: 12, end: 15 },
    { id: "E", name: "Study Group", start: 13, end: 14 },
    { id: "F", name: "Physics Seminar", start: 14, end: 16 },
    { id: "G", name: "DSA Presentation", start: 15, end: 17 },
  ];

  const actTrace = generateActivitySelectionSteps(ACTIVITIES);
  let actCursor = 0;

  const actRowsEl = document.getElementById("activity-rows");
  const actStepCounterEl = document.getElementById("act-step-counter");
  const actPrevBtn = document.getElementById("act-prev-btn");
  const actNextBtn = document.getElementById("act-next-btn");
  const actResetBtn = document.getElementById("act-reset-btn");
  const actHighlightEl = document.getElementById("act-highlight");
  const actStepListEl = document.getElementById("act-step-list");
  const actTotalSelectedEl = document.getElementById("act-total-selected");
  const actSelectedCountEl = document.getElementById("act-selected-count");
  const actRejectedCountEl = document.getElementById("act-rejected-count");

  function renderActivitySection() {
    const visible = actTrace.steps.slice(0, actCursor);
    const current = actCursor > 0 ? actTrace.steps[actCursor - 1] : null;
    const selectedNow = new Set(current ? current.selectedIds : []);
    const rejectedNow = new Set(visible.filter((s) => s.decision === "reject").map((s) => s.act.id));

    actStepCounterEl.textContent = `Step ${actCursor} / ${actTrace.steps.length}`;
    actPrevBtn.disabled = actCursor === 0;
    actNextBtn.disabled = actCursor === actTrace.steps.length;
    actTotalSelectedEl.textContent = `${selectedNow.size} of ${actTrace.sortedActivities.length}`;
    actSelectedCountEl.textContent = `Selected (${selectedNow.size})`;
    actRejectedCountEl.textContent = `Overlap Skipped (${rejectedNow.size})`;

    actRowsEl.innerHTML = "";
    actTrace.sortedActivities.forEach((act, idx) => {
      const isSel = selectedNow.has(act.id);
      const isRej = rejectedNow.has(act.id);
      const isCur = current && current.act.id === act.id;
      const status = isSel ? "Selected" : isRej ? "Conflict" : "Pending";
      const left = ((act.start - 9) / 8) * 100;
      const width = ((act.end - act.start) / 8) * 100;

      const row = document.createElement("div");
      row.className = "activity-row" + (isCur ? " current" : "");
      row.innerHTML = `
        <div class="activity-meta">
          <div class="activity-name">${idx + 1}. ${act.name}</div>
          <div class="activity-time">${act.start}:00–${act.end}:00 · ${status}</div>
        </div>
        <div class="track">
          <div class="bar ${isSel ? "selected" : isRej ? "rejected" : ""}" style="left:${left}%;width:${width}%">${act.id}</div>
        </div>
      `;
      actRowsEl.appendChild(row);
    });

    if (current) {
      actHighlightEl.className = "step-highlight " + (current.decision === "select" ? "accept" : "reject");
      actHighlightEl.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-weight:600;margin-bottom:4px;">
          <span>Step ${current.step}: ${current.act.name} (${current.act.start}:00–${current.act.end}:00)</span>
          <span>${current.decision === "select" ? "ACCEPTED" : "SKIPPED"}</span>
        </div>
        <div>${current.reason}</div>
      `;
    } else {
      actHighlightEl.className = "step-highlight";
      actHighlightEl.textContent = "Press Next to step through all 7 sorted events one by one.";
    }

    actStepListEl.innerHTML = "";
    actTrace.steps.forEach((st) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      const reached = st.step <= actCursor;
      btn.className = "step-item-btn" + (st.step === actCursor ? " active" : "");
      btn.innerHTML = `<span>${st.step}. ${st.act.name} (${st.act.start}:00–${st.act.end}:00)</span>
        <span class="font-mono" style="color:${!reached ? "#94a3b8" : st.decision === "select" ? "#047857" : "#be123c"}">
          ${reached ? (st.decision === "select" ? "Pick" : "Skip") : "—"}
        </span>`;
      btn.addEventListener("click", () => {
        actCursor = st.step;
        renderActivitySection();
      });
      li.appendChild(btn);
      actStepListEl.appendChild(li);
    });
  }

  actPrevBtn.addEventListener("click", () => {
    if (actCursor > 0) {
      actCursor--;
      renderActivitySection();
    }
  });
  actNextBtn.addEventListener("click", () => {
    if (actCursor < actTrace.steps.length) {
      actCursor++;
      renderActivitySection();
    }
  });
  actResetBtn.addEventListener("click", () => {
    actCursor = 0;
    renderActivitySection();
  });

  /* Part 4: Interactive Coin-Change Lab */
  const PRESETS = [
    {
      id: "counter",
      label: "Counterexample [1, 3, 4]",
      coins: [1, 3, 4],
      amount: 6,
      note: "Classic greedy failure case: for amount 6, greedy picks 4 + 1 + 1 (3 coins) instead of 3 + 3 (2 coins).",
    },
    {
      id: "us",
      label: "US Coins [1, 5, 10, 25]",
      coins: [1, 5, 10, 25],
      amount: 41,
      note: "Canonical US coins: taking the largest coin at each step always gives the minimum coins.",
    },
    {
      id: "euro",
      label: "Euro Subset [1, 2, 5, 10, 20]",
      coins: [1, 2, 5, 10, 20],
      amount: 38,
      note: "Canonical European denominations designed so cashiers always reach optimal change greedily.",
    },
    {
      id: "trap",
      label: "Missing-1 Trap [3, 4, 5]",
      coins: [3, 4, 5],
      amount: 7,
      note: "Without a 1-unit coin, greedy picks 5 and gets stuck with 2 left over, while DP finds 4 + 3.",
    },
  ];

  let activePreset = "counter";
  let activeCoins = [1, 3, 4];
  let targetAmount = 6;
  let coinStepCursor = 0;
  let coinTimer = null;
  let latestComparison = null;

  const presetGroupEl = document.getElementById("coin-presets");
  const presetNoteEl = document.getElementById("preset-note");
  const customFormEl = document.getElementById("custom-coins-form");
  const customInputEl = document.getElementById("custom-coins-input");
  const customErrorEl = document.getElementById("custom-coins-error");
  const activeCoinsLabelEl = document.getElementById("active-coins-label");
  const amountLabelEl = document.getElementById("amount-label");
  const amountSliderEl = document.getElementById("amount-slider");
  const amountNumberEl = document.getElementById("amount-number");
  const amountErrorEl = document.getElementById("amount-error");
  const quickAmountsEl = document.getElementById("quick-amounts");
  const verdictEl = document.getElementById("coin-verdict");
  const greedyCountEl = document.getElementById("greedy-count");
  const greedyStatusEl = document.getElementById("greedy-status");
  const optimalCountEl = document.getElementById("optimal-count");
  const optimalStatusEl = document.getElementById("optimal-status");
  const greedyCoinsEl = document.getElementById("greedy-coins-well");
  const optimalCoinsEl = document.getElementById("optimal-coins-well");
  const greedyTraceEl = document.getElementById("greedy-trace-list");
  const greedyStepMetaEl = document.getElementById("greedy-step-meta");
  const optimalExprEl = document.getElementById("optimal-expression");
  const dpPreviewEl = document.getElementById("dp-preview");

  const coinPrevBtn = document.getElementById("coin-prev-btn");
  const coinPlayBtn = document.getElementById("coin-play-btn");
  const coinNextBtn = document.getElementById("coin-next-btn");
  const coinResetBtn = document.getElementById("coin-reset-btn");

  function stopCoinTimer() {
    if (coinTimer) {
      clearTimeout(coinTimer);
      coinTimer = null;
    }
    coinPlayBtn.textContent = "Animate";
  }

  function renderCoinTraceView() {
    const steps = latestComparison.greedy.steps;
    const vis = steps.slice(0, coinStepCursor);
    const cur = coinStepCursor > 0 ? steps[coinStepCursor - 1] : null;
    const remShown = cur ? cur.remAfter : targetAmount;

    greedyStepMetaEl.innerHTML = `Trace Step ${coinStepCursor} of ${steps.length} · Remaining: <strong class="font-mono">${remShown}</strong>`;
    coinPrevBtn.disabled = coinStepCursor === 0;
    coinNextBtn.disabled = coinStepCursor === steps.length;

    greedyCoinsEl.innerHTML = "";
    const coinsSoFar = vis.flatMap((s) => Array.from({ length: s.count }, () => s.coin));
    if (coinsSoFar.length === 0) {
      greedyCoinsEl.innerHTML = `<span style="font-size:12px;color:#64748b;">${
        targetAmount === 0 ? "0 coins needed for target 0." : "Press Next or Animate to see coins picked step by step."
      }</span>`;
    } else {
      coinsSoFar.forEach((c) => {
        const tok = document.createElement("span");
        tok.className = "coin-token greedy";
        tok.textContent = String(c);
        greedyCoinsEl.appendChild(tok);
      });
    }

    greedyTraceEl.innerHTML = "";
    steps.forEach((s, idx) => {
      const stepNum = idx + 1;
      const reached = stepNum <= coinStepCursor;
      const active = stepNum === coinStepCursor;
      const li = document.createElement("li");
      li.style.cssText = `padding:8px 10px;border-radius:6px;font-size:12px;display:flex;justify-content:space-between;gap:8px;${
        active ? "background:#eff6ff;outline:1px solid #93c5fd;color:#0f172a;" : reached ? "background:#f8fafc;color:#334155;" : "color:#94a3b8;"
      }`;
      li.innerHTML = `<span>${s.note}</span><strong class="font-mono">${s.action === "pick" ? `+${s.count}×${s.coin}` : "Skip"}</strong>`;
      greedyTraceEl.appendChild(li);
    });
  }

  function renderCoinLab(resetCursor = true) {
    latestComparison = compareCoinChange(activeCoins, targetAmount);
    const { greedy, optimal } = latestComparison;
    if (resetCursor) {
      stopCoinTimer();
      coinStepCursor = greedy.steps.length;
    }

    activeCoinsLabelEl.textContent = `[${activeCoins.join(", ")}]`;
    amountLabelEl.textContent = `${targetAmount} units`;
    amountSliderEl.value = String(targetAmount);
    amountNumberEl.value = String(targetAmount);

    presetGroupEl.innerHTML = "";
    PRESETS.forEach((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn-sm " + (activePreset === p.id ? "btn-primary" : "btn-secondary");
      b.textContent = p.label;
      b.addEventListener("click", () => {
        activePreset = p.id;
        activeCoins = [...p.coins];
        targetAmount = p.amount;
        customInputEl.value = p.coins.join(", ");
        customErrorEl.textContent = "";
        amountErrorEl.textContent = "";
        renderCoinLab(true);
      });
      presetGroupEl.appendChild(b);
    });

    const customBtn = document.createElement("button");
    customBtn.type = "button";
    customBtn.className = "btn btn-sm " + (activePreset === "custom" ? "btn-primary" : "btn-secondary");
    customBtn.textContent = "Custom Coins";
    customBtn.addEventListener("click", () => {
      activePreset = "custom";
      renderCoinLab(false);
    });
    presetGroupEl.appendChild(customBtn);

    const foundPreset = PRESETS.find((p) => p.id === activePreset);
    presetNoteEl.textContent = foundPreset ? foundPreset.note : "Custom coin denominations active.";

    quickAmountsEl.innerHTML = "";
    [6, 12, 18, 41, 63].forEach((val) => {
      const qb = document.createElement("button");
      qb.type = "button";
      qb.className = "chip-btn" + (targetAmount === val ? " active" : "");
      qb.textContent = String(val);
      qb.addEventListener("click", () => {
        targetAmount = val;
        amountErrorEl.textContent = "";
        renderCoinLab(true);
      });
      quickAmountsEl.appendChild(qb);
    });

    verdictEl.className =
      "verdict-banner" +
      (latestComparison.status === "optimal"
        ? " optimal"
        : latestComparison.status === "stuck"
          ? " stuck"
          : "");
    verdictEl.innerHTML = `<div class="verdict-title">${latestComparison.verdictTitle}</div>
      <div class="verdict-detail">${latestComparison.verdictDetail}</div>`;

    greedyCountEl.textContent = greedy.reachable ? `${greedy.totalCoins} coins` : "Stuck";
    greedyStatusEl.textContent =
      latestComparison.isGreedyOptimal
        ? "OPTIMAL"
        : greedy.reachable
          ? `SUBOPTIMAL (+${latestComparison.extraCoinsUsed})`
          : `REMAINDER: ${greedy.remaining}`;
    greedyStatusEl.style.color =
      latestComparison.isGreedyOptimal ? "#047857" : greedy.reachable ? "#b45309" : "#be123c";

    optimalCountEl.textContent = optimal.reachable ? `${optimal.totalCoins} coins` : "Impossible";
    optimalStatusEl.textContent = optimal.reachable ? "GLOBAL MINIMUM" : "UNREACHABLE";
    optimalStatusEl.style.color = optimal.reachable ? "#047857" : "#be123c";

    renderCoinTraceView();

    optimalCoinsEl.innerHTML = "";
    if (!optimal.reachable) {
      optimalCoinsEl.innerHTML = `<span style="font-size:12px;color:#be123c;">Target ${targetAmount} cannot be formed from [${activeCoins.join(", ")}].</span>`;
      optimalExprEl.textContent = "";
    } else if (optimal.coinsUsed.length === 0) {
      optimalCoinsEl.innerHTML = `<span style="font-size:12px;color:#64748b;">0 coins needed for target 0.</span>`;
      optimalExprEl.textContent = "";
    } else {
      optimal.coinsUsed.forEach((c) => {
        const tok = document.createElement("span");
        tok.className = "coin-token optimal";
        tok.textContent = String(c);
        optimalCoinsEl.appendChild(tok);
      });
      optimalExprEl.innerHTML = `Expression: <code class="inline-code">${optimal.coinsUsed.join(" + ")} = ${targetAmount}</code>`;
    }

    if (targetAmount <= 24) {
      let html = `<div style="font-size:12px;font-weight:600;color:#334155;">How Dynamic Programming Finds It (dp[x] = min coins for x)</div><div class="dp-grid">`;
      for (let x = 0; x <= targetAmount; x++) {
        const v = optimal.dp[x] > targetAmount ? "∞" : optimal.dp[x];
        html += `<div class="dp-cell ${x === targetAmount ? "target" : ""}"><div class="dp-x">x=${x}</div><div class="dp-val">${v}</div></div>`;
      }
      html += `</div>`;
      dpPreviewEl.innerHTML = html;
    } else {
      dpPreviewEl.innerHTML = `<div class="rule-box" style="font-size:12px;">Greedy checked ${activeCoins.length} coin denominations in one pass; Dynamic Programming computed all ${targetAmount + 1} sub-amounts from 0 to ${targetAmount}.</div>`;
    }
  }

  function stepAnimation() {
    if (coinStepCursor >= latestComparison.greedy.steps.length) {
      stopCoinTimer();
      return;
    }
    coinStepCursor++;
    renderCoinTraceView();
    coinTimer = setTimeout(stepAnimation, 800);
  }

  coinPrevBtn.addEventListener("click", () => {
    stopCoinTimer();
    if (coinStepCursor > 0) {
      coinStepCursor--;
      renderCoinTraceView();
    }
  });
  coinNextBtn.addEventListener("click", () => {
    stopCoinTimer();
    if (coinStepCursor < latestComparison.greedy.steps.length) {
      coinStepCursor++;
      renderCoinTraceView();
    }
  });
  coinResetBtn.addEventListener("click", () => {
    stopCoinTimer();
    coinStepCursor = 0;
    renderCoinTraceView();
  });
  coinPlayBtn.addEventListener("click", () => {
    if (coinTimer) {
      stopCoinTimer();
    } else {
      if (coinStepCursor >= latestComparison.greedy.steps.length) {
        coinStepCursor = 0;
        renderCoinTraceView();
      }
      coinPlayBtn.textContent = "Pause";
      coinTimer = setTimeout(stepAnimation, 600);
    }
  });

  customFormEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const { coins, error } = parseCustomCoins(customInputEl.value);
    if (error) {
      customErrorEl.textContent = error;
      return;
    }
    customErrorEl.textContent = "";
    activePreset = "custom";
    activeCoins = coins;
    renderCoinLab(true);
  });

  amountSliderEl.addEventListener("input", () => {
    targetAmount = Number(amountSliderEl.value);
    amountErrorEl.textContent = "";
    renderCoinLab(true);
  });

  amountNumberEl.addEventListener("input", () => {
    const raw = amountNumberEl.value.trim();
    if (!raw || !/^\d+$/.test(raw)) {
      amountErrorEl.textContent = "Enter a whole number between 0 and 100.";
      return;
    }
    const val = Number(raw);
    if (val < 0 || val > 100) {
      amountErrorEl.textContent = "Amount must be between 0 and 100.";
      return;
    }
    amountErrorEl.textContent = "";
    targetAmount = val;
    renderCoinLab(true);
  });

  /* Part 5: Code Tabs & Copy */
  const tabCodeBtn = document.getElementById("tab-code-btn");
  const tabOutBtn = document.getElementById("tab-output-btn");
  const codePanel = document.getElementById("code-panel");
  const outputPanel = document.getElementById("output-panel");
  const copyCodeBtn = document.getElementById("copy-code-btn");

  function highlightPython(src) {
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const re = /("""[\s\S]*?"""|'''[\s\S]*?''')|(#[^\n]*)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|\b(def|return|if|elif|else|for|while|in|not|and|or|import|from|as|None|True|False|continue|break|raise|class|lambda|is)\b|\b(print|sorted|set|range|float|list|tuple|int|str|len|ValueError)\b|\b(\d+(?:\.\d+)?)\b|((?<=def\s)[A-Za-z_]\w*)/g;
    let out = "";
    let last = 0;
    let m;
    while ((m = re.exec(src)) !== null) {
      out += esc(src.slice(last, m.index));
      const cls = m[1] ? "tok-str" : m[2] ? "tok-com" : m[3] ? "tok-str" : m[4] ? "tok-kw" : m[5] ? "tok-bi" : m[6] ? "tok-num" : "tok-fn";
      out += '<span class="' + cls + '">' + esc(m[0]) + "</span>";
      last = m.index + m[0].length;
    }
    return out + esc(src.slice(last));
  }

  const codeEl = codePanel.querySelector("code");
  if (codeEl) {
    codeEl.innerHTML = highlightPython(codeEl.textContent);
  }

  tabCodeBtn.addEventListener("click", () => {
    tabCodeBtn.classList.add("active");
    tabOutBtn.classList.remove("active");
    codePanel.style.display = "block";
    outputPanel.style.display = "none";
  });

  tabOutBtn.addEventListener("click", () => {
    tabOutBtn.classList.add("active");
    tabCodeBtn.classList.remove("active");
    outputPanel.style.display = "block";
    codePanel.style.display = "none";
  });

  copyCodeBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(codePanel.textContent || "");
      copyCodeBtn.textContent = "Copied";
      setTimeout(() => {
        copyCodeBtn.textContent = "Copy Code";
      }, 1800);
    } catch {
      copyCodeBtn.textContent = "Copy failed";
    }
  });

  /* Part 8: Self-Check Quiz */
  const QUIZ = [
    {
      q: "1. What defines a greedy algorithm at each decision step?",
      opts: [
        "It evaluates every possible future combination before deciding.",
        "It makes the locally optimal choice right now without undoing past choices.",
        "It stores all subproblem results in a table to look them up later.",
        "It picks a random element and backtracks if it fails.",
      ],
      correct: 1,
      exp: "A greedy algorithm commits to whatever looks best at the current step (e.g., largest coin or earliest finish time) and never backtracks.",
    },
    {
      q: "2. Given coins [1, 3, 4] and target amount 6, what do Greedy and Optimal DP return?",
      opts: [
        "Both return 2 coins (3 + 3).",
        "Greedy returns 2 coins (4 + 2); Optimal returns 3 coins.",
        "Greedy returns 3 coins (4 + 1 + 1); Optimal returns 2 coins (3 + 3).",
        "Greedy gets stuck and returns no solution.",
      ],
      correct: 2,
      exp: "Greedy takes 4 first, leaving 2, which forces two 1-coins (3 coins). Optimal DP uses 3 + 3 (2 coins).",
    },
    {
      q: "3. In Activity Selection, which sorting rule guarantees the maximum number of non-overlapping activities?",
      opts: [
        "Sort by earliest start time.",
        "Sort by shortest duration (end - start).",
        "Sort by earliest finish time.",
        "Sort by alphabetical activity name.",
      ],
      correct: 2,
      exp: "Picking the activity that finishes earliest leaves the maximum remaining time for future activities.",
    },
    {
      q: "4. What is the worst-case time complexity of Activity Selection when n activities are unsorted?",
      opts: ["O(n)", "O(n log n)", "O(n^2)", "O(2^n)"],
      correct: 1,
      exp: "Sorting n intervals by finish time takes O(n log n), and the single greedy pass afterward takes O(n).",
    },
    {
      q: "5. Which two properties must hold for a greedy algorithm to guarantee a globally optimal solution?",
      opts: [
        "Recursion and a hash table.",
        "Greedy Choice Property and Optimal Substructure.",
        "Sorted input and O(1) space complexity.",
        "Overlapping subproblems and backtracking.",
      ],
      correct: 1,
      exp: "The Greedy Choice Property ensures a local optimum leads to a global optimum, and Optimal Substructure ensures the remaining subproblem can be solved the same way.",
    },
  ];

  const answers = {};
  const quizContainerEl = document.getElementById("quiz-container");
  const quizScoreEl = document.getElementById("quiz-score");
  const quizResetBtn = document.getElementById("quiz-reset-btn");

  function renderQuiz() {
    const answered = Object.keys(answers).length;
    let correctCount = 0;
    QUIZ.forEach((item, idx) => {
      if (answers[idx] === item.correct) correctCount++;
    });
    quizScoreEl.textContent = `Score: ${correctCount} / ${QUIZ.length} (${answered} answered)`;

    quizContainerEl.innerHTML = "";
    QUIZ.forEach((item, qIdx) => {
      const chosen = answers[qIdx];
      const isAnswered = chosen !== undefined;
      const isCorrect = chosen === item.correct;

      const card = document.createElement("div");
      card.className = "card";
      card.setAttribute("role", "group");
      card.setAttribute("aria-labelledby", `quiz-q-${qIdx}`);
      card.innerHTML = `<h3 id="quiz-q-${qIdx}" class="quiz-question">${item.q}</h3>`;

      const grid = document.createElement("div");
      grid.className = "quiz-options";
      item.opts.forEach((opt, oIdx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quiz-option";
        if (isAnswered) {
          if (oIdx === item.correct) btn.classList.add("correct");
          else if (oIdx === chosen) btn.classList.add("wrong");
        }
        btn.innerHTML = `<span class="font-mono" style="font-size:12px;color:#64748b;font-weight:600;">${String.fromCharCode(65 + oIdx)}.</span><span>${opt}</span>`;
        btn.addEventListener("click", () => {
          if (answers[qIdx] !== undefined) return;
          answers[qIdx] = oIdx;
          renderQuiz();
        });
        grid.appendChild(btn);
      });
      card.appendChild(grid);

      if (isAnswered) {
        const fb = document.createElement("div");
        fb.className = "quiz-feedback " + (isCorrect ? "correct" : "wrong");
        fb.innerHTML = `<strong>${isCorrect ? "Correct: " : "Not quite: "}</strong>${item.exp}`;
        card.appendChild(fb);
      }
      quizContainerEl.appendChild(card);
    });
  }

  quizResetBtn.addEventListener("click", () => {
    Object.keys(answers).forEach((k) => delete answers[k]);
    renderQuiz();
  });

  renderActivitySection();
  renderCoinLab(true);
  renderQuiz();
})(typeof window !== "undefined" ? window : globalThis);
